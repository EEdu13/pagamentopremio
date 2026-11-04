/**
 * Registra o SITEPREMIO no IAM central pelo caminho oficial (/api/registry/sync),
 * igual ao Facilities e ao SGL - Qualidade. Depois a TI libera as pessoas no console do IAM.
 *
 * ATENÇÃO: `modo: "sync"` é DESTRUTIVO — o IAM remove do sistema toda permissão que não
 * vier no payload. Este arquivo é a lista COMPLETA: o que está aqui é a verdade.
 *
 *   npm run registrar-iam              → simulação (não envia)
 *   npm run registrar-iam -- --aplicar → envia ao IAM
 */
const path = require('path');
const fs = require('fs');

const APLICAR = process.argv.includes('--aplicar');

// REGISTRY_KEY: ambiente, server/.env do SITEPREMIO ou o do App de Campo (mesmo lugar que o Facilities procura)
function env(chave, padrao) {
  if (process.env[chave]) return process.env[chave];
  const locais = [
    path.join(__dirname, '.env'),
    path.join(__dirname, '..', '..', 'PRODUCAO', 'forest-buddy-app', 'server', '.env'),
  ];
  for (const p of locais) {
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, 'utf8').match(new RegExp(`^${chave}=(.+)$`, 'm'));
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return padrao;
}

const IAM_URL = env('IAM_URL', 'https://painelgestor.up.railway.app').replace(/\/$/, '');
const CHAVE = env('REGISTRY_KEY');
const APP_URL = env('APP_URL', '');

const PERMISSOES = [
  { codigo: 'premio.acesso', descricao: 'Entrar no Sistema de Prêmios e gerar os demonstrativos (PDF/Excel) por colaborador' },
  { codigo: 'premio.contabilidade', descricao: 'Gerar a planilha da contabilidade (total por colaborador)', grupo: 'Contabilidade' },
];

const corpo = { sistema: 'PREMIO', nome: 'Sistema de Prêmios', url_base: APP_URL, modo: 'sync', permissoes: PERMISSOES };

(async () => {
  console.log(`\n${APLICAR ? 'APLICANDO' : 'SIMULAÇÃO (nada será enviado)'}`);
  console.log(`IAM: ${IAM_URL}`);
  console.log(`Sistema: ${corpo.sistema} — "${corpo.nome}"`);
  PERMISSOES.forEach((p) => console.log(`   • ${p.codigo}  — ${p.descricao}`));

  if (!APLICAR) {
    console.log('\nRode com --aplicar para enviar ao IAM.');
    return;
  }
  if (!CHAVE) {
    console.error('REGISTRY_KEY não encontrada (nem no server/.env do SITEPREMIO nem no do App de Campo).');
    process.exitCode = 1;
    return;
  }
  const r = await fetch(`${IAM_URL}/api/registry/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Registry-Key': CHAVE },
    body: JSON.stringify(corpo),
  });
  const resposta = await r.json().catch(() => ({}));
  console.log(`\nResposta do IAM (HTTP ${r.status}):`, JSON.stringify(resposta));
  if (!r.ok) {
    console.error('\nNão registrou. Se a chave não cobrir este sistema, peça ao dono do IAM para incluir "PREMIO" em REGISTRY_KEYS.');
    process.exitCode = 1;
    return;
  }
  console.log('\n✅ Registrado. Agora a TI libera as pessoas no console do IAM.');
})().catch((e) => { console.error('Falhou:', e.message); process.exitCode = 1; });
