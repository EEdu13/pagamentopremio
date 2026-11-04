// Chamadas à API do próprio SITEPREMIO, sempre com o token do IAM.
// Em desenvolvimento o Vite repassa /api ao servidor (vite.config.js).
const API_URL = import.meta.env.VITE_API_URL || '';
const CHAVE_TOKEN = 'sitepremio_token';

export const lerToken = () => {
  try { return localStorage.getItem(CHAVE_TOKEN); } catch { return null; }
};
export const salvarToken = (t) => {
  try { t ? localStorage.setItem(CHAVE_TOKEN, t) : localStorage.removeItem(CHAVE_TOKEN); } catch { /* só memória */ }
};

// Sessão vencida em qualquer chamada derruba o login (o AuthProvider escuta).
export const EVENTO_SAIR = 'sitepremio:sair';

export class ErroApi extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

export async function api(caminho, { params, token = lerToken(), ...opcoes } = {}) {
  const qs = params ? `?${params}` : '';
  let r;
  try {
    r = await fetch(`${API_URL}${caminho}${qs}`, {
      ...opcoes,
      headers: { ...(opcoes.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor. Confira a internet e tente de novo.');
  }
  const dados = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && !caminho.startsWith('/api/auth/')) window.dispatchEvent(new Event(EVENTO_SAIR));
    throw new ErroApi(r.status, dados?.erro || `Erro no servidor (${r.status}).`);
  }
  return dados;
}

// Filtros obrigatórios → query string (competência pode ser várias)
export function paramsDosFiltros(f, extra = {}) {
  const p = new URLSearchParams({ empresa: f.empresa, cnpj: f.cnpj, rct: f.rct, pagar: f.pagar });
  f.competencias.forEach((c) => p.append('competencia', c));
  for (const [k, v] of Object.entries(extra)) if (v) p.append(k, v);
  return p;
}
