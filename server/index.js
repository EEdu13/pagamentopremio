// ════════════════════════════════════════════════════════════════════════════
// SITEPREMIO — servidor
// ════════════════════════════════════════════════════════════════════════════
//   /api/health   → público (só diz se está no ar)
//   /api/auth/*   → IAM (login, resolve, onboarding) — por lista branca
//   /api/*        → dbo.PREMIO_PAGAMENTO, sempre com token do IAM
//   resto         → dist/ (o site)
//
// Acesso: o token é validado no /api/auth/resolve do IAM (cache de 60 s):
//   premio.acesso        → gerar demonstrativos (PDF/Excel) por colaborador
//   premio.contabilidade → planilha da contabilidade (soma por colaborador)
// Admin/global do IAM entra em tudo.
// ════════════════════════════════════════════════════════════════════════════
const express = require('express');
const sql = require('mssql');
const path = require('path');
const { createHash } = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3001;
const IAM_URL = (process.env.IAM_URL || 'https://painelgestor.up.railway.app').replace(/\/$/, '');
const DIST = path.join(__dirname, '../dist');

const dbConfig = {
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  options: { encrypt: true, trustServerCertificate: false },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
  requestTimeout: 60000,
};

// Pool único; se cair, a próxima chamada reconecta em vez de ficar presa num pool morto.
let poolPromise = null;
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(dbConfig).connect()
      .then((p) => {
        p.on('error', (err) => { console.error('[db] pool caiu:', err.message); poolPromise = null; });
        console.log('✅ Conectado ao Azure SQL');
        return p;
      })
      .catch((err) => { poolPromise = null; throw err; });
  }
  return poolPromise;
}

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
  });
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'SITEPREMIO' }));

// ── repasse ao IAM (só login) ────────────────────────────────────────────────
const IAM_PERMITIDAS = /^\/api\/auth\/(login|resolve|onboarding)$/;
app.use('/api/auth', async (req, res) => {
  const caminho = req.originalUrl.split('?')[0];
  if (!IAM_PERMITIDAS.test(caminho)) return res.status(404).json({ erro: 'Rota não disponível.' });
  try {
    const partes = [];
    for await (const c of req) partes.push(c);
    const temCorpo = req.method !== 'GET' && req.method !== 'HEAD';
    const cab = {};
    for (const k of ['content-type', 'authorization', 'accept']) if (req.headers[k]) cab[k] = req.headers[k];
    const r = await fetch(IAM_URL + req.originalUrl, {
      method: req.method, headers: cab, body: temCorpo ? Buffer.concat(partes) : undefined,
    });
    res.status(r.status).type(r.headers.get('content-type') || 'application/json');
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (err) {
    console.error('[iam]', err.message);
    res.status(502).json({ erro: 'O servidor de login não respondeu. Tente de novo.' });
  }
});

// ── autenticação ─────────────────────────────────────────────────────────────
const sessoes = new Map(); // sha256(token) → { usuario, expira }

async function resolverToken(token) {
  const chave = createHash('sha256').update(token).digest('hex');
  const s = sessoes.get(chave);
  if (s && s.expira > Date.now()) return s.usuario;
  const r = await fetch(`${IAM_URL}/api/auth/resolve`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return { status: r.status };
  const j = await r.json();
  const perms = Array.isArray(j.permissoes) ? j.permissoes : [];
  const total = !!(j.global || j.admin);
  const usuario = {
    nome: String(j.nome || j.login || 'USUÁRIO').toUpperCase(),
    login: j.login || null,
    premio: total || perms.includes('premio.acesso'),
    contabilidade: total || perms.includes('premio.contabilidade'),
  };
  sessoes.set(chave, { usuario, expira: Date.now() + 60_000 });
  if (sessoes.size > 500) for (const [k, v] of sessoes) if (v.expira < Date.now()) sessoes.delete(k);
  return usuario;
}

app.use('/api', async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ erro: 'Faça login.' });
  try {
    const u = await resolverToken(token);
    if (u.status === 401) return res.status(401).json({ erro: 'Sessão expirada. Entre de novo.' });
    if (u.status === 403) return res.status(403).json({ erro: 'Sua conta está desativada. Procure a TI.' });
    if (u.status) return res.status(503).json({ erro: 'Não foi possível validar o acesso no IAM.' });
    if (!u.premio && !u.contabilidade) {
      return res.status(403).json({ erro: 'Você não tem acesso ao Sistema de Prêmios. Peça à TI (permissão premio.acesso).' });
    }
    req.usuario = u;
    next();
  } catch (err) {
    console.error('[auth]', err.message);
    res.status(503).json({ erro: 'IAM fora do ar. Tente em instantes.' });
  }
});

const exigir = (perm, msg) => (req, res, next) =>
  req.usuario[perm] ? next() : res.status(403).json({ erro: msg });

// Erros de rota assíncrona viram resposta com mensagem, nunca somem.
const rota = (fn) => (req, res) => fn(req, res).catch((err) => {
  console.error(`[${req.method} ${req.path}]`, err);
  res.status(err.status || 500).json({ erro: err.status ? err.message : 'Erro no servidor. Tente de novo.' });
});
const falha = (status, msg) => Object.assign(new Error(msg), { status });

// ── validação dos filtros (entrada do navegador) ─────────────────────────────
const texto = (v, nome, max = 120) => {
  if (Array.isArray(v)) throw falha(400, `Filtro ${nome} inválido.`);
  const s = String(v ?? '').trim();
  if (s.length > max) throw falha(400, `Filtro ${nome} muito longo.`);
  return s;
};
function lerFiltros(q, { coordenadorObrigatorio = false } = {}) {
  const f = {
    empresa: texto(q.empresa, 'empresa'),
    cnpj: texto(q.cnpj, 'CNPJ', 30),
    rct: texto(q.rct, 'RCT', 10),
    pagar: texto(q.pagar, 'pagar', 50),
    coordenador: texto(q.coordenador, 'coordenador'),
    competencias: [].concat(q.competencia || []).map((c) => String(c).trim()),
  };
  if (!f.empresa || !f.cnpj || !f.rct || !f.pagar || f.competencias.length === 0) {
    throw falha(400, 'Preencha empresa, CNPJ, RCT, competência e pagar.');
  }
  if (f.competencias.length > 36 || f.competencias.some((c) => !/^\d{4}\/\d{2}$/.test(c))) {
    throw falha(400, 'Competência inválida (formato AAAA/MM).');
  }
  if (coordenadorObrigatorio && !f.coordenador) throw falha(400, 'Escolha a regional.');
  return f;
}
function whereFiltros(request, f) {
  request.input('empresa', sql.VarChar(255), f.empresa)
    .input('cnpj', sql.VarChar(30), f.cnpj)
    .input('rct', sql.VarChar(10), f.rct)
    .input('pagar', sql.VarChar(50), f.pagar);
  f.competencias.forEach((c, i) => request.input(`c${i}`, sql.VarChar(7), c));
  let w = `EMPRESA = @empresa AND CNPJ = @cnpj AND RCT = @rct AND PAGAR = @pagar
           AND COMPETENCIA IN (${f.competencias.map((_, i) => `@c${i}`).join(', ')})`;
  if (f.coordenador) { request.input('coord', sql.VarChar(255), f.coordenador); w += ' AND COORDENADOR = @coord'; }
  return w;
}

// ── rotas ────────────────────────────────────────────────────────────────────
app.get('/api/me', (req, res) => res.json(req.usuario));

// Uma consulta só: cada combinação de filtros com linhas, pessoas e total.
// A tela monta as listas (empresa → CNPJ, etc.) e o painel de totais a partir daqui.
app.get('/api/filtros', rota(async (_req, res) => {
  const pool = await getPool();
  const r = await pool.request().query(`
    SELECT EMPRESA, CNPJ, RCT, COMPETENCIA, PAGAR, COORDENADOR,
           COUNT(*) LINHAS, COUNT(DISTINCT CPF_PRIME) PESSOAS, CAST(SUM(ISNULL(TOTAL, 0)) AS decimal(18, 2)) TOTAL
    FROM PREMIO_PAGAMENTO
    WHERE EMPRESA IS NOT NULL AND CNPJ IS NOT NULL AND RCT IS NOT NULL AND COMPETENCIA IS NOT NULL AND PAGAR IS NOT NULL
    GROUP BY EMPRESA, CNPJ, RCT, COMPETENCIA, PAGAR, COORDENADOR`);
  res.set('Cache-Control', 'no-store');
  res.json(r.recordset.map((x) => ({
    empresa: x.EMPRESA, cnpj: x.CNPJ, rct: x.RCT, competencia: x.COMPETENCIA, pagar: x.PAGAR,
    coordenador: x.COORDENADOR, linhas: x.LINHAS, pessoas: x.PESSOAS, total: Number(x.TOTAL),
  })));
}));

// Linhas do demonstrativo (só as colunas que o PDF/Excel usam).
const COLUNAS = `ID, COMPETENCIA, PROJETO, DATA, SERVICO, MOD, CLASSE_PREMIO, CLASSE_CALCULO, META_GATILHO, PRODUCAO,
  UN_PRODUCAO, ARREMATE, META_BATIDA, UN_PGTO, TARIFA, CPF_PRIME, QTDE_PGTO, TOTAL, COLABORADOR, CARGO, COORDENADOR, CPF,
  EMPRESA, MATRICULA, CNPJ, RCT, PAGAR, VERBA, OBSERVACAO, EQUIPE, REGIONAL, PRODUCAO_EQUIPE, N_COLAB, PROD_POR_COLAB,
  DIVIDIDO_POR, TIPO_LINHA, ATIVIDADE_APOIADA, GLOSA`;
app.get('/api/premio', exigir('premio', 'Seu acesso é só da contabilidade (falta premio.acesso).'), rota(async (req, res) => {
  const f = lerFiltros(req.query, { coordenadorObrigatorio: true });
  const pool = await getPool();
  const request = pool.request();
  const r = await request.query(`SELECT ${COLUNAS} FROM PREMIO_PAGAMENTO WHERE ${whereFiltros(request, f)} ORDER BY COLABORADOR, DATA, ID`);
  console.log(`[premio] ${req.usuario.login} · ${f.empresa} · ${f.competencias.join(',')} · ${f.coordenador} · ${r.recordset.length} linhas`);
  res.json(r.recordset);
}));

// Planilha da contabilidade: soma por colaborador já no banco.
app.get('/api/contabilidade', exigir('contabilidade', 'Você não tem acesso à contabilidade (falta premio.contabilidade).'), rota(async (req, res) => {
  const f = lerFiltros(req.query);
  const pool = await getPool();
  const request = pool.request();
  const r = await request.query(`
    SELECT MAX(CNPJ) CNPJ, MAX(MATRICULA) MATRICULA, CPF_PRIME, MAX(CARGO) CARGO, MAX(COLABORADOR) COLABORADOR,
           MAX(COORDENADOR) COORDENADOR, ISNULL(MAX(VERBA), 325) VERBA, COUNT(*) LINHAS, CAST(SUM(ISNULL(TOTAL, 0)) AS decimal(18, 2)) TOTAL
    FROM PREMIO_PAGAMENTO WHERE ${whereFiltros(request, f)}
    GROUP BY CPF_PRIME ORDER BY MAX(COLABORADOR)`);
  console.log(`[contabilidade] ${req.usuario.login} · ${f.empresa} · ${f.competencias.join(',')} · ${r.recordset.length} pessoas`);
  res.json(r.recordset.map((x) => ({ ...x, TOTAL: Number(x.TOTAL) })));
}));

app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// ── site ─────────────────────────────────────────────────────────────────────
// Arquivos com hash no nome (assets/) podem ficar em cache; o index.html nunca.
app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y' }));
app.use(express.static(DIST, { index: false, maxAge: 0 }));
app.get('*', (_req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(DIST, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 SITEPREMIO na porta ${PORT}`);
  console.log(`   IAM ..: ${IAM_URL}`);
});
