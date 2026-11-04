// Opções dos filtros a partir das combinações que existem no banco (/api/filtros):
// cada escolha só oferece o que tem dado para as escolhas anteriores.

// Regional = coordenação; define o filtro de COORDENADOR na busca e o modelo do PDF.
// O nome do coordenador NÃO aparece no PDF (só o rótulo da regional).
export const REGIONAIS = {
  '1': { rotulo: 'Regional 1', textoPdf: '01', coordenador: 'TONIEL RODRIGUES', modelo: 'Extrato de prêmio (modelo completo)' },
  '2': { rotulo: 'Regional 2', textoPdf: '02', coordenador: 'FABIO BRUM CAMPELO', modelo: 'Demonstrativo de prêmio por desempenho produtivo' },
};

export const FILTROS_VAZIOS = { empresa: '', cnpj: '', rct: '', competencias: [], pagar: '', coordenador: '' };

const unicos = (lista, campo) => [...new Set(lista.map((x) => x[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b));

// coordenador: nome fixo (aba do prêmio, pela regional) ou o escolhido (contabilidade, opcional)
export function opcoes(combos, f, coordenador) {
  const competencias = [...new Set(combos.map((c) => c.competencia))].sort().reverse();
  const base = combos.filter((c) =>
    (f.competencias.length === 0 || f.competencias.includes(c.competencia)) && (!coordenador || c.coordenador === coordenador));
  const daEmpresa = base.filter((c) => !f.empresa || c.empresa === f.empresa);
  const doCnpj = daEmpresa.filter((c) => !f.cnpj || c.cnpj === f.cnpj);
  const doRct = doCnpj.filter((c) => !f.rct || c.rct === f.rct);
  const selecionado = doRct.filter((c) => !f.pagar || c.pagar === f.pagar);
  return {
    competencias,
    coordenadores: unicos(combos.filter((c) => f.competencias.length === 0 || f.competencias.includes(c.competencia)), 'coordenador'),
    empresas: unicos(base, 'empresa'),
    cnpjs: unicos(daEmpresa, 'cnpj'),
    rcts: unicos(doCnpj, 'rct'),
    pagars: unicos(doRct, 'pagar'),
    base,
    selecionado,
  };
}

// Resumo da(s) competência(s): uma linha por empresa/CNPJ/RCT/pagar, somando as competências.
// Pessoas: soma as coordenações da mesma competência (Toniel 55 + Fábio 53 = 108); entre competências fica a maior.
export function resumo(base) {
  const m = new Map();
  for (const c of base) {
    const k = [c.empresa, c.cnpj, c.rct, c.pagar].join('|');
    const o = m.get(k) || { empresa: c.empresa, cnpj: c.cnpj, rct: c.rct, pagar: c.pagar, linhas: 0, total: 0, porComp: new Map() };
    o.linhas += c.linhas;
    o.total += c.total;
    o.porComp.set(c.competencia, (o.porComp.get(c.competencia) || 0) + c.pessoas);
    m.set(k, o);
  }
  return [...m.values()]
    .map(({ porComp, ...o }) => ({ ...o, pessoas: Math.max(0, ...porComp.values()) }))
    .sort((a, b) => a.empresa.localeCompare(b.empresa) || a.rct.localeCompare(b.rct) || a.pagar.localeCompare(b.pagar));
}

// Escolher empresa: se ela tem um CNPJ só, já preenche
export function comEmpresa(f, combos, empresa, coordenador) {
  const o = opcoes(combos, { ...f, empresa, cnpj: '' }, coordenador);
  return { ...f, empresa, cnpj: o.cnpjs.length === 1 ? o.cnpjs[0] : o.cnpjs.includes(f.cnpj) ? f.cnpj : '' };
}

export const filtrosCompletos = (f) => !!(f.empresa && f.cnpj && f.rct && f.pagar && f.competencias.length);
