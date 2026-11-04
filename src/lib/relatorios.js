// Monta os relatórios por colaborador e gera os arquivos (PDF/Excel).
// jsPDF e xlsx só carregam na hora de baixar — a tela abre bem mais leve.
import { formatDateBR, nomeArquivo, parseNumber, texto } from './formato';

const DISCLAIMER = [
  'O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF;',
  'para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente',
  'ao desempenho dos colaboradores sob sua gestão.',
];

// Linhas do banco → um relatório por CPF, com os registros agrupados como no extrato.
export function montarRelatorios(linhas) {
  const porCpf = new Map();
  for (const row of linhas) {
    const cpf = texto(row.CPF);
    if (!cpf) continue;
    let c = porCpf.get(cpf);
    if (!c) {
      c = { cpf, nome: texto(row.COLABORADOR), matricula: texto(row.MATRICULA), cargo: texto(row.CARGO), registros: [], linhas: [], indice: new Map() };
      porCpf.set(cpf, c);
    }
    // linhas cruas: o demonstrativo da Regional 2 mostra cada linha do banco (sem agrupar)
    c.linhas.push(row);

    const chave = [row.DATA, row.PROJETO, row.SERVICO, row.MOD, row.CLASSE_CALCULO || row.CLASSE_PREMIO, row.TARIFA, row.META_GATILHO, row.ARREMATE].join('|');
    const existente = c.indice.get(chave);
    if (existente) {
      existente.qtde += parseNumber(row.QTDE_PGTO);
      existente.producao += parseNumber(row.PRODUCAO);
      existente.total += parseNumber(row.TOTAL);
    } else {
      const reg = {
        chave,
        data: row.DATA,
        projeto: texto(row.PROJETO),
        servico: texto(row.SERVICO),
        mod: texto(row.MOD),
        classe: texto(row.CLASSE_PREMIO),
        classeCalculo: texto(row.CLASSE_CALCULO),
        producao: parseNumber(row.PRODUCAO),
        unProducao: texto(row.UN_PRODUCAO),
        metaGatilho: parseNumber(row.META_GATILHO),
        arremate: texto(row.ARREMATE),
        metaBatida: texto(row.META_BATIDA),
        qtde: parseNumber(row.QTDE_PGTO),
        unPgto: texto(row.UN_PGTO),
        tarifa: parseNumber(row.TARIFA),
        total: parseNumber(row.TOTAL),
      };
      c.indice.set(chave, reg);
      c.registros.push(reg);
    }
  }

  return [...porCpf.values()]
    .sort((a, b) => a.nome.localeCompare(b.nome))
    .map(({ indice, ...c }) => {
      c.registros.sort((a, b) => new Date(a.data) - new Date(b.data));
      const classes = [...new Set(c.registros.map((r) => r.classeCalculo).filter(Boolean))].sort();
      return {
        ...c,
        classes,
        totalQtde: c.registros.reduce((s, r) => s + r.qtde, 0),
        totalProducao: c.registros.reduce((s, r) => s + r.producao, 0),
        totalGeral: c.registros.reduce((s, r) => s + r.total, 0),
      };
    });
}

// ── PDF ──────────────────────────────────────────────────────────────────────
// ctx: { empresa, cnpj, competencias, regional: '01' | '02' }
export async function baixarPdf(relatorios, ctx, nome) {
  const { jsPDF } = await import('jspdf');
  if (ctx.regional === '02') {
    const { gerarDemonstrativoRegional2 } = await import('../pdf/demonstrativoRegional2');
    gerarDemonstrativoRegional2(relatorios, ctx).save(nome);
    return;
  }
  const { desenharPremioRegional1 } = await import('../pdf/premioRegional1');
  const doc = new jsPDF('portrait', 'mm', 'a4');
  relatorios.forEach((r, i) => {
    if (i > 0) doc.addPage();
    desenharPremioRegional1(doc, r, ctx);
  });
  doc.save(nome);
}

export const nomePdf = (r, filtros) =>
  `Premio_${r.matricula ? r.matricula + '_' : ''}${nomeArquivo(r.nome)}_${filtros.competencias.join('_').replace(/\//g, '-')}.pdf`;

// ── Excel ────────────────────────────────────────────────────────────────────
function folhaDoColaborador(XLSX, r, filtros) {
  const dados = [
    [`EMPRESA: ${filtros.empresa}`],
    [`CNPJ: ${filtros.cnpj}`],
    [`RCT: ${filtros.rct}`],
    [`COMPETÊNCIA: ${filtros.competencias.join(' ')}`],
    [`MATRICULA: ${r.matricula}`],
    [`NOME: ${r.nome.toUpperCase()}`],
    [`CARGO: ${r.cargo}`],
    [`CPF: ${r.cpf}`],
    [],
    ['DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CLASSE_CALCULO', 'PRODUÇÃO', 'UN_PROD', 'META_GATILHO', 'ARREMATE', 'META_BATIDA', 'QTDE_PGTO', 'UN_PGTO', 'TARIFA', 'TOTAL'],
  ];
  for (const g of r.registros) {
    dados.push([formatDateBR(g.data), g.projeto, g.servico, g.mod, g.classe, g.classeCalculo, g.producao, g.unProducao, g.metaGatilho,
      g.arremate, g.metaBatida, g.qtde, g.unPgto, g.tarifa, g.total]);
  }
  dados.push(['Total Geral', '', '', '', '', '', r.totalProducao, '', '', '', '', r.totalQtde, '', '', r.totalGeral]);
  dados.push([], ...DISCLAIMER.map((l) => [l]));
  const ws = XLSX.utils.aoa_to_sheet(dados);
  ws['!cols'] = [{ wch: 11 }, { wch: 6 }, { wch: 40 }, { wch: 7 }, { wch: 12 }, { wch: 9 }, { wch: 11 }, { wch: 8 }, { wch: 12 },
    { wch: 9 }, { wch: 11 }, { wch: 10 }, { wch: 8 }, { wch: 9 }, { wch: 11 }];
  return ws;
}

export async function baixarExcelColaborador(r, filtros) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, folhaDoColaborador(XLSX, r, filtros), 'Relatório');
  XLSX.writeFile(wb, `Premio_${nomeArquivo(r.nome)}_${filtros.competencias.join('_').replace(/\//g, '-')}.xlsx`);
}

// Todos num arquivo só: uma aba de resumo + uma aba por colaborador.
export async function baixarExcelTodos(relatorios, filtros, rotuloRegional) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const resumo = [['MATRÍCULA', 'COLABORADOR', 'CPF', 'CARGO', 'CLASSES', 'TOTAL']];
  relatorios.forEach((r) => resumo.push([r.matricula, r.nome, r.cpf, r.cargo, r.classes.join(' '), r.totalGeral]));
  resumo.push(['', 'TOTAL GERAL', '', '', '', relatorios.reduce((s, r) => s + r.totalGeral, 0)]);
  const wsR = XLSX.utils.aoa_to_sheet(resumo);
  wsR['!cols'] = [{ wch: 11 }, { wch: 40 }, { wch: 15 }, { wch: 30 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsR, 'RESUMO');

  const usados = new Set(['RESUMO']);
  for (const r of relatorios) {
    // nome de aba: até 31 caracteres, sem []:*?/\ e sem repetir
    let base = `${r.matricula ? r.matricula + ' ' : ''}${r.nome}`.replace(/[[\]:*?/\\]/g, '').slice(0, 31);
    let aba = base, n = 2;
    while (usados.has(aba.toUpperCase())) aba = `${base.slice(0, 28)} ${n++}`;
    usados.add(aba.toUpperCase());
    XLSX.utils.book_append_sheet(wb, folhaDoColaborador(XLSX, r, filtros), aba);
  }
  XLSX.writeFile(wb, `Premios_${nomeArquivo(rotuloRegional)}_${nomeArquivo(filtros.empresa)}_${filtros.competencias.join('_').replace(/\//g, '-')}.xlsx`);
}

// Planilha da contabilidade (layout que a contabilidade importa: CNPJ, matrícula e CPF como texto)
export async function baixarExcelContabilidade(linhas, filtros) {
  const XLSX = await import('xlsx');
  const ws = {};
  ['CNPJ', 'MATRICULA', 'CPF_PRIME', 'CARGO', 'COLABORADOR', 'VERBA', 'Soma de TOTAL'].forEach((t, i) => {
    ws[XLSX.utils.encode_cell({ r: 0, c: i })] = { t: 's', v: t };
  });
  linhas.forEach((row, i) => {
    const n = i + 2;
    ws[`A${n}`] = { t: 's', v: String(row.CNPJ || ''), z: '@' };
    ws[`B${n}`] = { t: 's', v: String(row.MATRICULA || ''), z: '@' };
    ws[`C${n}`] = { t: 's', v: String(row.CPF_PRIME || ''), z: '@' };
    ws[`D${n}`] = { t: 's', v: row.CARGO || '' };
    ws[`E${n}`] = { t: 's', v: row.COLABORADOR || '' };
    ws[`F${n}`] = { t: 'n', v: Number(row.VERBA) || 325 };
    ws[`G${n}`] = { t: 'n', v: Number(row.TOTAL) || 0, z: '"R$" #,##0.00' };
  });
  const fim = linhas.length + 2;
  ws[`E${fim}`] = { t: 's', v: 'TOTAL GERAL' };
  ws[`G${fim}`] = { t: 'n', v: linhas.reduce((s, r) => s + (Number(r.TOTAL) || 0), 0), z: '"R$" #,##0.00' };
  ws['!ref'] = `A1:G${fim}`;
  ws['!cols'] = [{ wch: 20 }, { wch: 12 }, { wch: 14 }, { wch: 28 }, { wch: 38 }, { wch: 8 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Contabilidade');
  const empresa = filtros.empresa.replace(/[^a-zA-Z0-9]/g, '_');
  XLSX.writeFile(wb, `${empresa}_${filtros.competencias.join('_').replace(/\//g, '-')}_${filtros.cnpj.replace(/[/.-]/g, '')}.xlsx`);
}
