// Demonstrativo de prêmio por desempenho produtivo — Regional 2 (coordenação do Fábio).
// Reprodução em jsPDF do layout que era gerado em Python/reportlab (demonstrativo-pdf.py).
// A4 retrato; uma pessoa por página (a letra da tabela diminui até caber; só quebra página se não couber nem na menor).
import { jsPDF } from 'jspdf';
import * as moduloAutoTable from 'jspdf-autotable';

// o pacote é UMD/CJS: conforme o empacotador a função vem em default, default.default ou autoTable
const autoTable = [moduloAutoTable.default, moduloAutoTable.default && moduloAutoTable.default.default, moduloAutoTable.autoTable].find(
  (f) => typeof f === 'function'
);

const PT = 25.4 / 72; // 1 pt em mm

const COR = {
  PRIM: '#1F3B5B',
  ACC: '#2F6FA8',
  CLARO: '#EEF3F8',
  ZEBRA: '#F7F9FC',
  BORDA: '#D5DEE8',
  TXT2: '#5B6B7C',
  TXT: '#1D2733',
  VERDE: '#1E7B4F',
  VERM: '#B42318',
  AMARELO: '#E0A800',
  PRETO: '#000000',
  BRANCO: '#FFFFFF',
  CAB_CLARO: '#CFE0F2',
  CALC_BG: '#F0F2F5',
  CALC_TXT: '#8A96A3',
  CALC_CAB: '#4A5D72',
  NOTA: '#333F4D',
  SUB: '#6B7A8C',
  APOIO_BG: '#F2F5F9'
};

const PW = 210;
const PH = 297;
const M = 5; // 27/11/2026: margem 8→5 mm para a atividade caber numa linha só
const W = PW - 2 * M;
const TOPO = 18; // início do conteúdo (abaixo da faixa de título)
const LIMITE = PH - 14; // fim da área útil (acima do rodapé)
const TAMANHOS_FONTE = [6.4, 6.2, 6.0, 5.8, 5.6, 5.2, 4.8, 4.4, 4.0];
const FONTE_MIN_ATIVIDADE = 5.8; // diminui a letra até aqui para a ATIVIDADE não quebrar linha
const HORAS_DIA_APOIO = 8; // apoio de operador/motorista gravado por hora (8 × tarifa) → mostrado como 1 unidade × valor do dia

const TEXTO_APOIO_TITULO = 'Linhas de APOIO:';
const TEXTO_APOIO =
  'a produção e a meta mostradas são da equipe apoiada e servem apenas para verificar a meta-gatilho, condição para o ' +
  'pagamento do prêmio de apoio. A QTDE PG corresponde à unidade de apoio considerada para o cálculo do prêmio (1 unidade por dia de apoio), ' +
  'conforme a Política, e não se destina ao controle de jornada, que é feito exclusivamente pelo registro de ponto.';
const RODAPE_LEGAL =
  'Este extrato demonstra o prêmio por desempenho produtivo apurado no período, conforme a Política de Premiação por Desempenho ' +
  'Produtivo vigente. O prêmio é concedido por liberalidade da empresa, somente quando atingida a meta-gatilho da atividade, que ' +
  'corresponde ao rendimento ordinariamente esperado, e não possui natureza salarial, nos termos do art. 457, §§ 2º e 4º, da CLT. ' +
  'Eventual discordância deverá ser manifestada no prazo de 10 (dez) dias do recebimento, pelo sistema de assinatura digital, ao ' +
  'superior imediato, ao setor de Recursos Humanos ou pelo canal de comunicação da empresa com o RH.';

const LEGENDA = [
  ['OK', 'Atividade realizada pelo colaborador'],
  ['AGRUP', 'Prêmio recebido por integrar o agrupamento (atividade executada por outra equipe do mesmo Supervisor e Projeto)'],
  ['META_OK', 'Meta batida'],
  ['META_NAO', 'Meta não batida'],
  ['FORA', 'Fora do programa de prêmio']
];
// 27/11/2026: sem "horas"; **texto** = negrito
const SIGLAS = [
  ['MOD.', 'Man = manual · Mec = mecanizado'],
  ['CLASSE', 'Produtivo · Apoio'],
  ['UN', 'ha = hectare · un = unidade · **Participação** (atividade não paga prêmio; só vincula o colaborador ao agrupamento)'],
  ['DIVIDIDO POR', 'nº de colaboradores do agrupamento que dividem o prêmio'],
  ['QTDE PG', 'Quantidade de Pagamento'],
  ['VL. UNIT.', 'Valor unitário']
];

const COLUNAS = [
  'DATA', 'PROJ.', 'EQUIPE', 'ATIVIDADE', 'MOD.', 'CLASSE', 'REALIZADO', 'UN', 'PROD.\nEQUIPE', 'Nº\nCOLAB.',
  'PROD.\nP/ COLAB.', 'META\nGATILHO', 'META\nBATIDA', 'DIVIDIDO\nPOR', 'QTDE\nPG', 'VL.\nUNIT.', 'TOTAL'
];
const I_ATIV = 3;
const I_REAL = 6;
const I_CALC_INI = 8;
const I_META_B = 12;
const I_CALC_FIM = 13;
const I_QTD = 14;
const I_UNIT = 15;
const I_TOT = 16;
const NC = COLUNAS.length;

// ── formatação ───────────────────────────────────────────────────────────────

const vazio = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

const numero = (v) => {
  if (vazio(v)) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/R\$/g, '').replace(/\s/g, '');
  const n = s.includes(',') ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : parseFloat(s);
  return Number.isFinite(n) ? n : null;
};

const br = (v, casas = 2) => {
  const n = numero(v);
  if (n === null) return '—';
  const [inteiro, dec] = Math.abs(n).toFixed(casas).split('.');
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sinal = n < 0 && Number(n.toFixed(casas)) !== 0 ? '-' : '';
  return sinal + milhar + (dec ? ',' + dec : '');
};

const rs = (v) => (numero(v) === null ? '—' : 'R$ ' + br(v, 2));
// tarifa com mais de 2 casas (supervisor: total ÷ produção) mostra 4, senão quantidade × tarifa não fecha com o total
const rsTarifa = (v) => (numero(v) === null ? '—' : 'R$ ' + br(v, Math.abs(numero(v) * 100 - Math.round(numero(v) * 100)) > 1e-6 ? 4 : 2));

const inteiroOuDecimal = (v) => {
  const n = numero(v);
  if (n === null) return '—';
  return Math.abs(n - Math.round(n)) < 0.005 ? String(Math.round(n)) : br(n, 2);
};

const texto = (v) => (vazio(v) ? '—' : String(v).trim());

// DATA vem como ISO (2026-10-07T00:00:00.000Z) ou YYYY-MM-DD; extrai da string para não sofrer com fuso
const dataISO = (v) => {
  if (vazio(v)) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v);
  if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
    const [d, m, a] = s.slice(0, 10).split('/');
    return `${a}-${m}-${d}`;
  }
  return s.slice(0, 10);
};
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');

export const formatarCompetencias = (competencias) => {
  const lista = [...(competencias || [])].sort();
  if (lista.length <= 1) return lista.join('');
  return lista.slice(0, -1).join(', ') + ' e ' + lista[lista.length - 1];
};

const agora = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const maiusculo = (v) => (vazio(v) ? '' : String(v).trim().toUpperCase());

// ── montagem das linhas (uma linha do banco = uma linha da tabela) ──────────

const ehApoio = (r) => maiusculo(r.CLASSE_PREMIO) === 'APOIO' || !vazio(r.ATIVIDADE_APOIADA);

function montarLinhas(linhasBanco) {
  const linhas = linhasBanco.map((r, ordem) => ({ r, ordem, data: dataISO(r.DATA) }));
  linhas.sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    const ta = maiusculo(a.r.TIPO_LINHA) === 'AGRUPAMENTO' ? 1 : 0;
    const tb = maiusculo(b.r.TIPO_LINHA) === 'AGRUPAMENTO' ? 1 : 0;
    if (ta !== tb) return ta - tb;
    const aa = ehApoio(a.r) ? 1 : 0;
    const ab = ehApoio(b.r) ? 1 : 0;
    if (aa !== ab) return aa - ab;
    const sa = maiusculo(a.r.SERVICO);
    const sb = maiusculo(b.r.SERVICO);
    if (sa !== sb) return sa < sb ? -1 : 1;
    return a.ordem - b.ordem;
  });

  return linhas.map(({ r, data }) => {
    const glosa = !vazio(r.GLOSA);
    const prodEquipe = numero(r.PRODUCAO_EQUIPE) !== null ? r.PRODUCAO_EQUIPE : r.PRODUCAO;
    const meta = numero(r.META_GATILHO);
    const total = glosa ? 0 : numero(r.TOTAL) || 0;
    const classe = maiusculo(r.CLASSE_PREMIO);
    const un = String(r.UN_PRODUCAO || '').trim();
    // 27/11/2026 (pedido do Eduardo): igual à tabela de valores unitários da Regional 2
    //  · "HORAS" (viveiro / atividades gerais, tarifa 0) = Participação: classe Produtivo, sem número nenhum
    //  · apoio de operador/motorista gravado em hora (8 × tarifa) = 1 unidade × valor do dia (60 / 70)
    const participacao = classe === 'HORAS' && !total; // com valor, mostra normal (as linhas sempre somam o total)
    const apoioUn = classe === 'APOIO' && un.toLowerCase() === 'h';
    const celulas = [
      dataBR(data),
      texto(r.PROJETO),
      texto(r.EQUIPE),
      texto(r.SERVICO),
      texto(r.MOD),
      participacao ? 'Produtivo' : nomeClasse(classe),
      '',
      participacao ? 'Participação' : apoioUn ? 'un' : texto(r.UN_PRODUCAO),
      br(prodEquipe, 3),
      inteiroOuDecimal(r.N_COLAB),
      br(r.PROD_POR_COLAB, 3),
      meta === null || meta === 999 ? '—' : br(meta, 2),
      '',
      inteiroOuDecimal(r.DIVIDIDO_POR),
      br(r.QTDE_PGTO, 2),
      rsTarifa(r.TARIFA),
      rs(total)
    ];
    if (participacao) {
      for (let c = I_CALC_INI; c < NC; c++) celulas[c] = c === I_META_B ? '' : '—';
    } else if (apoioUn) {
      const qtd = numero(r.QTDE_PGTO);
      const tarifa = numero(r.TARIFA);
      celulas[I_QTD] = total && qtd ? inteiroOuDecimal(qtd / HORAS_DIA_APOIO) : '—';
      celulas[I_UNIT] = total && tarifa ? rsTarifa(tarifa * HORAS_DIA_APOIO) : rs(0);
    }
    return {
      data,
      sub: vazio(r.ATIVIDADE_APOIADA) ? '' : String(r.ATIVIDADE_APOIADA).trim(),
      tipo: maiusculo(r.TIPO_LINHA),
      metaBatida: participacao ? '' : maiusculo(r.META_BATIDA),
      apoio: ehApoio(r),
      total,
      celulas
    };
  });
}

// classe com só a primeira letra maiúscula (PRODUTIVO → Produtivo)
const nomeClasse = (c) => {
  if (!c) return '—';
  const m = { LIDER: 'Líder', 'LÍDER': 'Líder' };
  return m[c] || c.charAt(0) + c.slice(1).toLowerCase();
};

// ── primitivas ───────────────────────────────────────────────────────────────

function medir(doc, txt, estilo, tamanho) {
  doc.setFont('helvetica', estilo);
  doc.setFontSize(tamanho);
  return doc.getTextWidth(txt);
}

// Símbolos desenhados (a fonte padrão do jsPDF não tem ✔ ▲ ▼ ⊘ ●)
function desenharIcone(doc, tipo, cx, cy, escala = 1) {
  const s = escala;
  doc.saveGraphicsState();
  if (tipo === 'OK') {
    doc.setDrawColor(COR.VERDE);
    doc.setLineWidth(0.32 * s);
    doc.setLineCap('round');
    doc.setLineJoin('round');
    doc.lines([[0.6 * s, 0.75 * s], [1.15 * s, -1.75 * s]], cx - 0.85 * s, cy + 0.05 * s, [1, 1], 'S', false);
  } else if (tipo === 'AGRUP') {
    doc.setFillColor(COR.AMARELO);
    doc.circle(cx, cy, 0.95 * s, 'F');
  } else if (tipo === 'META_OK') {
    doc.setFillColor(COR.VERDE);
    doc.triangle(cx - 0.95 * s, cy + 0.8 * s, cx + 0.95 * s, cy + 0.8 * s, cx, cy - 0.85 * s, 'F');
  } else if (tipo === 'META_NAO') {
    doc.setFillColor(COR.VERM);
    doc.triangle(cx - 0.95 * s, cy - 0.8 * s, cx + 0.95 * s, cy - 0.8 * s, cx, cy + 0.85 * s, 'F');
  } else if (tipo === 'FORA') {
    doc.setDrawColor(COR.PRETO);
    doc.setLineWidth(0.22 * s);
    doc.circle(cx, cy, 0.8 * s, 'S');
    doc.line(cx - 0.58 * s, cy + 0.58 * s, cx + 0.58 * s, cy - 0.58 * s);
  }
  doc.restoreGraphicsState();
  doc.setLineCap('butt');
  doc.setLineJoin('miter');
}

const iconeRealizado = (tipo) => (tipo === 'REALIZADO' ? 'OK' : tipo === 'AGRUPAMENTO' ? 'AGRUP' : null);
const iconeMeta = (mb) =>
  mb === 'SIM' ? 'META_OK' : mb === 'NÃO' || mb === 'NAO' ? 'META_NAO' : mb === 'FORA' ? 'FORA' : null;

// Quebra de texto com o primeiro trecho em negrito (ex.: "Linhas de APOIO: ...")
function quebrarComNegrito(doc, negrito, resto, tamanho, largura) {
  const larguraNegrito = medir(doc, negrito + ' ', 'bold', tamanho);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(tamanho);
  const palavras = resto.split(/\s+/);
  const linhas = [];
  let atual = '';
  let disponivel = largura - larguraNegrito;
  for (const p of palavras) {
    const teste = atual ? atual + ' ' + p : p;
    if (doc.getTextWidth(teste) > disponivel && atual) {
      linhas.push(atual);
      atual = p;
      disponivel = largura;
    } else {
      atual = teste;
    }
  }
  if (atual) linhas.push(atual);
  return { linhas, larguraNegrito };
}

// ── cabeçalho / rodapé ───────────────────────────────────────────────────────

function cabecalho(doc, ctx) {
  doc.setFillColor(COR.PRIM);
  doc.rect(0, 0, PW, 14, 'F');
  doc.setFillColor(COR.ACC);
  doc.rect(0, 14, PW, 0.8, 'F');
  doc.setTextColor(COR.BRANCO);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('DEMONSTRATIVO DE PRÊMIO POR DESEMPENHO PRODUTIVO', M, 9);
  doc.setTextColor(COR.CAB_CLARO);
  doc.setFontSize(8.5);
  const varias = (ctx.competencias || []).length > 1;
  doc.text((varias ? 'Competências ' : 'Competência ') + ctx.competenciaTexto, PW - M, 7.4, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(`(período de apuração: ${ctx.periodo})`, PW - M, 11, { align: 'right' });
}

function rodape(doc, pagina, total, gerado) {
  doc.setDrawColor(COR.BORDA);
  doc.setLineWidth(0.5 * PT);
  doc.line(M, PH - 13, PW - M, PH - 13);
  doc.setTextColor(COR.TXT2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text(`Página ${pagina} de ${total}`, PW - M, PH - 9.5, { align: 'right' });
  doc.text(`Gerado em ${gerado}`, PW - M, PH - 6.8, { align: 'right' });
}

// ── ficha de identificação ───────────────────────────────────────────────────

function ficha(doc, pessoa, ctx, y0) {
  const larg = [22, 66, 18, 30, 22, W - 158];
  const alt = 4.4;
  const linhas = [
    [['COLABORADOR', pessoa.nome], ['MATRÍCULA', pessoa.matricula], ['CPF', pessoa.cpf]],
    [['EMPRESA', ctx.empresa], ['CNPJ', ctx.cnpj], ['COMPETÊNCIA', ctx.competenciaTexto]],
    [['FUNÇÃO', pessoa.cargo], ['REGIONAL', ctx.regional], null]
  ];
  doc.setFillColor(COR.CLARO);
  doc.rect(M, y0, W, alt * 3, 'F');
  doc.setDrawColor(COR.BORDA);
  doc.setLineWidth(0.4 * PT);
  doc.line(M, y0 + alt, M + W, y0 + alt);
  doc.line(M, y0 + 2 * alt, M + W, y0 + 2 * alt);
  doc.setLineWidth(0.6 * PT);
  doc.rect(M, y0, W, alt * 3, 'S');

  linhas.forEach((linha, i) => {
    const cy = y0 + alt * i + alt / 2;
    let x = M;
    linha.forEach((campo, j) => {
      const wl = larg[2 * j];
      const wv = larg[2 * j + 1];
      if (campo) {
        const [rotulo, valor] = campo;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.6);
        doc.setTextColor(COR.TXT2);
        doc.text(rotulo, x + 6 * PT, cy, { baseline: 'middle' });
        doc.setFontSize(7.6);
        doc.setTextColor(COR.PRIM);
        const v = vazio(valor) ? '—' : String(valor).trim();
        const cabe = doc.splitTextToSize(v, wv - 8 * PT)[0];
        doc.text(cabe, x + wl + 6 * PT, cy, { baseline: 'middle' });
      }
      x += wl + wv;
    });
  });
  return y0 + alt * 3;
}

// ── tabela principal ─────────────────────────────────────────────────────────

const PAD_CEL = 1.5; // pt (27/11/2026: era 1.8)

// Larguras pelo conteúdo. 27/11/2026: a ATIVIDADE fica com a sobra (quebra linha só se não couber); nenhuma coluna fica
// mais estreita que o título e as de texto (até UN) não encolhem. Devolve também se a atividade coube numa linha só.
function larguras(doc, linhas, FS, totalTexto) {
  const piso = [];
  const larg = COLUNAS.map((cab, c) => {
    const wCab = Math.max(...cab.split('\n').map((t) => medir(doc, t, 'bold', FS - 1)));
    const estilo = c === I_TOT || c === I_QTD ? 'bold' : 'normal';
    let wCont = Math.max(0, ...linhas.map((L) => medir(doc, L.celulas[c], estilo, c === I_QTD ? FS + 0.3 : FS)));
    if (c === I_REAL || c === I_META_B) wCont = 9 * PT;
    if (c === I_TOT) wCont = Math.max(wCont, medir(doc, totalTexto, 'bold', 8)) + 1 * PT;
    const w = Math.max(wCab, wCont) + (2 * PAD_CEL + 0.6) * PT;
    piso.push(c < I_CALC_INI ? w : wCab + (2 * PAD_CEL + 0.6) * PT);
    return w;
  });
  const ideal = larg[I_ATIV];
  const sobra = W - (larg.reduce((a, b) => a + b, 0) - ideal);
  larg[I_ATIV] = Math.max(sobra, 22);
  const soma = larg.reduce((a, b) => a + b, 0);
  if (soma > W) {
    // último recurso: encolhe só o que passa do título nas colunas de números
    const folga = larg.map((x, c) => (c === 0 || c === I_ATIV ? 0 : Math.max(x - piso[c], 0)));
    const totalFolga = folga.reduce((a, b) => a + b, 0);
    const corte = Math.min(soma - W, totalFolga);
    if (totalFolga) larg.forEach((x, c) => (larg[c] = x - (corte * folga[c]) / totalFolga));
    // ainda não coube (atividade no mínimo e textos longos): encolhe tudo proporcionalmente, menos DATA e ATIVIDADE
    const soma2 = larg.reduce((a, b) => a + b, 0);
    if (soma2 > W + 0.01) {
      const fixo = larg[0] + larg[I_ATIV];
      const k = (W - fixo) / (soma2 - fixo);
      larg.forEach((x, c) => (larg[c] = c === 0 || c === I_ATIV ? x : x * k));
    }
  }
  larg.atividadeCabe = sobra >= ideal;
  return larg;
}

function tabela(doc, linhas, FS, y0, total, aoNovaPagina) {
  const totalTexto = rs(total);
  const larg = larguras(doc, linhas, FS, totalTexto);
  doc.__atividadeCabe = larg.atividadeCabe;
  const columnStyles = {};
  larg.forEach((w, c) => {
    columnStyles[c] = { cellWidth: w };
  });

  const body = linhas.map((L) => {
    const cel = [...L.celulas];
    if (L.sub) cel[I_ATIV] = cel[I_ATIV] + '\n  › ' + L.sub;
    return cel;
  });
  const vazia = linhas.length === 0;
  if (vazia) {
    body.push(['', '', '', { content: 'Nenhuma atividade geradora de prêmio no período.', colSpan: NC - 3 }]);
  }
  body.push([{ content: 'TOTAL A PAGAR', colSpan: NC - 1 }, { content: totalTexto }]);
  const iTotal = body.length - 1;

  const pad = { top: 1.4 * PT, bottom: 1.6 * PT, left: PAD_CEL * PT, right: PAD_CEL * PT };
  const lh = (fs) => fs * 1.15 * PT;

  autoTable(doc, {
    startY: y0,
    head: [COLUNAS],
    body,
    theme: 'plain',
    margin: { left: M, right: M, top: TOPO, bottom: PH - LIMITE },
    tableWidth: W,
    rowPageBreak: 'avoid',
    styles: {
      font: 'helvetica',
      fontSize: FS,
      textColor: COR.TXT,
      cellPadding: pad,
      valign: 'middle',
      halign: 'center',
      overflow: 'linebreak',
      lineWidth: 0
    },
    headStyles: {
      fillColor: COR.PRIM,
      textColor: COR.BRANCO,
      fontStyle: 'bold',
      fontSize: FS - 1,
      halign: 'center',
      valign: 'middle'
    },
    columnStyles,
    didParseCell: (data) => {
      const c = data.column.index;
      const st = data.cell.styles;
      if (data.section === 'head') {
        if (c >= I_CALC_INI && c <= I_CALC_FIM) st.fillColor = COR.CALC_CAB;
        return;
      }
      if (data.section !== 'body') return;
      if (data.row.index === iTotal) {
        st.fillColor = COR.ACC;
        st.textColor = COR.BRANCO;
        st.fontStyle = 'bold';
        st.fontSize = data.cell.colSpan > 1 ? 7.5 : 8;
        st.halign = data.cell.colSpan > 1 ? 'left' : 'right';
        return;
      }
      st.fillColor = data.row.index % 2 === 1 ? COR.ZEBRA : COR.BRANCO;
      if (vazia) {
        st.halign = 'left';
        return;
      }
      // 27/11/2026: textos à esquerda, valores à direita (ícones são desenhados centralizados)
      st.halign = c < I_CALC_INI ? (c === I_REAL ? 'center' : 'left') : c === I_META_B ? 'center' : 'right';
      if (c === I_ATIV) {
        st.halign = 'left';
        // a célula é desenhada à mão (didDrawCell): a altura da linha sai da mesma quebra, senão o texto encavala
        const L = linhas[data.row.index];
        const w = larg[I_ATIV] - pad.left - pad.right;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(FS);
        const nServ = doc.splitTextToSize(L.celulas[I_ATIV], w).length;
        doc.setFontSize(FS - 1.3);
        const nSub = L.sub ? doc.splitTextToSize('  › ' + L.sub, w).length : 0;
        st.minCellHeight = nServ * lh(FS) + nSub * lh(FS - 1.3) + pad.top + pad.bottom;
      }
      if (c >= I_CALC_INI && c <= I_CALC_FIM) {
        st.fillColor = COR.CALC_BG;
        st.textColor = COR.CALC_TXT;
      }
      if (c === I_QTD) {
        st.fontStyle = 'bold';
        st.fontSize = FS + 0.3;
      }
      if (c === I_UNIT) st.halign = 'right';
      if (c === I_TOT) {
        st.halign = 'right';
        st.fontStyle = 'bold';
      }
    },
    willDrawCell: (data) => {
      if (data.section === 'body' && data.row.index !== iTotal && !vazia && data.column.index === I_ATIV) {
        data.cell.text = []; // desenhada à mão: nome da atividade + atividade apoiada em cinza menor
      }
    },
    didDrawCell: (data) => {
      const cell = data.cell;
      const c = data.column.index;
      const ultimaCol = c + (cell.colSpan || 1) - 1 === NC - 1;
      // bordas: linha embaixo de cada linha, contorno nas laterais/topo/base
      doc.setDrawColor(COR.BORDA);
      const totalRow = data.section === 'body' && data.row.index === iTotal;
      doc.setLineWidth((totalRow ? 0.6 : 0.35) * PT);
      doc.line(cell.x, cell.y + cell.height, cell.x + cell.width, cell.y + cell.height);
      doc.setLineWidth(0.6 * PT);
      if (data.section === 'head') doc.line(cell.x, cell.y, cell.x + cell.width, cell.y);
      if (c === 0) doc.line(cell.x, cell.y, cell.x, cell.y + cell.height);
      if (ultimaCol) doc.line(cell.x + cell.width, cell.y, cell.x + cell.width, cell.y + cell.height);

      if (data.section !== 'body' || totalRow || vazia) return;
      const L = linhas[data.row.index];
      const cx = cell.x + cell.width / 2;
      const cy = cell.y + cell.height / 2;
      const escala = FS / 6.4;
      if (c === I_ATIV) {
        const x = cell.x + pad.left;
        const w = cell.width - pad.left - pad.right;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(FS);
        const servLinhas = doc.splitTextToSize(L.celulas[I_ATIV], w);
        const subFs = FS - 1.3;
        doc.setFontSize(subFs);
        const subLinhas = L.sub ? doc.splitTextToSize('  › ' + L.sub, w) : [];
        const altura = servLinhas.length * lh(FS) + subLinhas.length * lh(subFs);
        // -0,1 linha: acompanha a posição vertical do texto que o autoTable desenha nas outras colunas
        let y = cell.y + (cell.height - altura) / 2 - lh(FS) * 0.1;
        doc.setFontSize(FS);
        doc.setTextColor(COR.TXT);
        servLinhas.forEach((t) => {
          doc.text(t, x, y + lh(FS) / 2, { baseline: 'middle' });
          y += lh(FS);
        });
        doc.setFontSize(subFs);
        doc.setTextColor(COR.SUB);
        subLinhas.forEach((t) => {
          doc.text(t, x, y + lh(subFs) / 2, { baseline: 'middle' });
          y += lh(subFs);
        });
      } else if (c === I_REAL) {
        const ic = iconeRealizado(L.tipo);
        if (ic) desenharIcone(doc, ic, cx, cy, escala);
        else textoCentral(doc, '—', cx, cy, FS, COR.TXT);
      } else if (c === I_META_B) {
        const ic = iconeMeta(L.metaBatida);
        if (ic) desenharIcone(doc, ic, cx, cy, escala);
        else textoCentral(doc, '—', cx, cy, FS, COR.CALC_TXT);
      }
    },
    didDrawPage: () => aoNovaPagina()
  });
  return doc.lastAutoTable.finalY;
}

function textoCentral(doc, t, cx, cy, fs, cor) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fs);
  doc.setTextColor(cor);
  doc.text(t, cx, cy, { align: 'center', baseline: 'middle' });
}

// ── legenda e siglas ─────────────────────────────────────────────────────────

function quadro(doc, titulo, itens, x, y0, larguraTotal, w1, FS, icones) {
  const fs = FS - 0.2;
  const pad = { top: 1.6 * PT, bottom: 1.8 * PT, left: 4 * PT, right: 2 * PT };
  // **texto** = negrito: o autoTable mede o texto sem as marcas e a célula é desenhada à mão (desenharRico)
  const body = [[{ content: titulo, colSpan: 2 }], ...itens.map(([a, b]) => [icones ? '' : a, b.replace(/\*\*/g, '')])];
  const rico = (data) => data.section === 'body' && data.row.index > 0 && data.column.index === 1 && itens[data.row.index - 1][1].includes('**');
  autoTable(doc, {
    startY: y0,
    body,
    theme: 'plain',
    margin: { left: x, right: PW - x - larguraTotal, top: TOPO, bottom: PH - LIMITE },
    tableWidth: larguraTotal,
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    styles: {
      font: 'helvetica',
      fontSize: fs,
      textColor: COR.NOTA,
      cellPadding: pad,
      valign: 'middle',
      overflow: 'linebreak',
      lineWidth: 0,
      fillColor: COR.BRANCO
    },
    columnStyles: { 0: { cellWidth: w1 }, 1: { cellWidth: larguraTotal - w1 } },
    didParseCell: (data) => {
      const st = data.cell.styles;
      if (rico(data)) {
        // altura pela quebra com o negrito (mais largo que o texto que o autoTable mediu)
        const n = quebrarRico(doc, itens[data.row.index - 1][1], larguraTotal - w1 - pad.left - pad.right, fs).length;
        st.minCellHeight = n * fs * 1.15 * PT + pad.top + pad.bottom;
      }
      if (data.row.index === 0) {
        st.fillColor = COR.PRIM;
        st.textColor = COR.BRANCO;
        st.fontStyle = 'bold';
      } else if (data.column.index === 0 && !icones) {
        st.fontStyle = 'bold';
        st.textColor = COR.PRIM;
      }
    },
    willDrawCell: (data) => {
      if (rico(data)) data.cell.text = [];
    },
    didDrawCell: (data) => {
      const cell = data.cell;
      if (rico(data)) desenharRico(doc, itens[data.row.index - 1][1], cell, pad, fs);
      doc.setDrawColor(COR.BORDA);
      doc.setLineWidth(0.3 * PT);
      if (data.row.index > 0) doc.line(cell.x, cell.y + cell.height, cell.x + cell.width, cell.y + cell.height);
      if (icones && data.row.index > 0 && data.column.index === 0) {
        desenharIcone(doc, itens[data.row.index - 1][0], cell.x + cell.width / 2, cell.y + cell.height / 2, FS / 6.4);
      }
    }
  });
  const yf = doc.lastAutoTable.finalY;
  doc.setDrawColor(COR.BORDA);
  doc.setLineWidth(0.5 * PT);
  doc.rect(x, y0, larguraTotal, yf - y0, 'S');
  return yf;
}

// Texto com trechos em negrito (**assim**), quebrado na largura da célula e centralizado na vertical
function quebrarRico(doc, bruto, largura, fs) {
  const palavras = [];
  bruto.split('**').forEach((trecho, i) => {
    trecho.split(/\s+/).filter(Boolean).forEach((t) => palavras.push({ t, negrito: i % 2 === 1 }));
  });
  const espaco = medir(doc, ' ', 'normal', fs);
  const linhas = [[]];
  let usado = 0;
  for (const p of palavras) {
    const w = medir(doc, p.t, p.negrito ? 'bold' : 'normal', fs);
    if (usado && usado + espaco + w > largura) {
      linhas.push([]);
      usado = 0;
    }
    usado += (usado ? espaco : 0) + w;
    linhas[linhas.length - 1].push({ ...p, w });
  }
  return linhas;
}

function desenharRico(doc, bruto, cell, pad, fs) {
  const linhas = quebrarRico(doc, bruto, cell.width - pad.left - pad.right, fs);
  const espaco = medir(doc, ' ', 'normal', fs);
  const lh = fs * 1.15 * PT;
  let y = cell.y + (cell.height - linhas.length * lh) / 2 + lh / 2;
  doc.setTextColor(COR.NOTA);
  doc.setFontSize(fs);
  for (const linha of linhas) {
    let x = cell.x + pad.left;
    for (const p of linha) {
      doc.setFont('helvetica', p.negrito ? 'bold' : 'normal');
      doc.text(p.t, x, y, { baseline: 'middle' });
      x += p.w + espaco;
    }
    y += lh;
  }
}

// altura aproximada do bloco de legenda (para decidir se precisa de página nova antes de desenhar)
function alturaLegenda(FS) {
  const linha = (FS - 0.2) * 1.15 * PT + 3.4 * PT;
  // 27/11/2026: SIGLAS ficou maior que a LEGENDA (UN quebra em 2 linhas) → conta o maior quadro
  return linha * (Math.max(LEGENDA.length, SIGLAS.length + 1) + 2) + 2;
}

// ── uma pessoa ───────────────────────────────────────────────────────────────

function desenharPessoa(doc, pessoa, ctx, FS) {
  const paginasComCabecalho = new Set();
  const garantirCabecalho = () => {
    const p = doc.getCurrentPageInfo().pageNumber;
    if (!paginasComCabecalho.has(p)) {
      paginasComCabecalho.add(p);
      cabecalho(doc, ctx);
    }
  };
  const novaPagina = () => {
    doc.addPage();
    garantirCabecalho();
    return TOPO;
  };
  garantirCabecalho();

  const linhas = montarLinhas(pessoa.linhas || []);
  const total = Math.round(linhas.reduce((s, L) => s + L.total, 0) * 100) / 100;

  let y = ficha(doc, pessoa, ctx, TOPO);
  y = tabela(doc, linhas, FS, y + 2, total, garantirCabecalho);
  y += 2.5;

  // legenda | siglas lado a lado
  if (y + alturaLegenda(FS) > LIMITE) y = novaPagina();
  const meia = (W - 6) / 2;
  const yL = quadro(doc, 'LEGENDA', LEGENDA, M, y, meia, 6, FS, true);
  doc.setPage(doc.getNumberOfPages());
  const yS = quadro(doc, 'SIGLAS', SIGLAS, M + meia + 6, y, meia, 22, FS, false);
  y = Math.max(yL, yS);

  // observação das linhas de apoio
  if (linhas.some((L) => L.apoio)) {
    const fs = FS - 0.2;
    const larguraTexto = W - 12 * PT;
    const { linhas: tl, larguraNegrito } = quebrarComNegrito(doc, TEXTO_APOIO_TITULO, TEXTO_APOIO, fs, larguraTexto);
    const passo = (fs + 1.8) * PT;
    const alt = tl.length * passo + 7 * PT;
    y += 5 * PT;
    if (y + alt > LIMITE) y = novaPagina();
    doc.setFillColor(COR.APOIO_BG);
    doc.rect(M, y, W, alt, 'F');
    doc.setFillColor(COR.ACC);
    doc.rect(M, y, 2 * PT, alt, 'F');
    let ty = y + 3.5 * PT + passo / 2;
    doc.setTextColor(COR.NOTA);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fs);
    doc.text(TEXTO_APOIO_TITULO, M + 6 * PT, ty, { baseline: 'middle' });
    doc.setFont('helvetica', 'normal');
    tl.forEach((t, i) => {
      doc.text(t, M + 6 * PT + (i === 0 ? larguraNegrito : 0), ty, { baseline: 'middle' });
      ty += passo;
    });
    y += alt;
  }

  // assinatura + texto legal
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.2);
  const legal = doc.splitTextToSize(RODAPE_LEGAL, W);
  const passoLegal = 7.8 * PT;
  const altFinal = 1 + 7 + 4 + 2 + legal.length * passoLegal;
  if (y + altFinal > LIMITE) y = novaPagina();
  y += 1 + 7;
  doc.setDrawColor(COR.TXT2);
  doc.setLineWidth(0.6 * PT);
  doc.line(M, y, M + W * 0.45, y);
  const ya = y + 3;
  const nomeTxt = ' — ' + (pessoa.nome || '');
  const w1 = medir(doc, 'Colaborador', 'bold', 7);
  const w2 = medir(doc, nomeTxt, 'normal', 7);
  let xa = M + (W * 0.45) / 2 - (w1 + w2) / 2;
  doc.setTextColor(COR.TXT2);
  doc.setFont('helvetica', 'bold');
  doc.text('Colaborador', xa, ya, { baseline: 'middle' });
  doc.setFont('helvetica', 'normal');
  doc.text(nomeTxt, xa + w1, ya, { baseline: 'middle' });
  const d1 = medir(doc, 'Data: ', 'bold', 7);
  const d2 = medir(doc, '____/____/________', 'normal', 7);
  xa = M + W * 0.7 + (W * 0.3) / 2 - (d1 + d2) / 2;
  doc.setFont('helvetica', 'bold');
  doc.text('Data: ', xa, ya, { baseline: 'middle' });
  doc.setFont('helvetica', 'normal');
  doc.text('____/____/________', xa + d1, ya, { baseline: 'middle' });
  y = ya + 2 + 2;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.2);
  doc.setTextColor(COR.TXT2);
  doc.text(legal, M, y + passoLegal / 2, { align: 'justify', maxWidth: W, lineHeightFactor: 7.8 / 6.2, baseline: 'middle' });

  return { total, linhas: linhas.length };
}

function contexto(pessoa, ctx) {
  // período de apuração = o das competências escolhidas (dia 16 do mês anterior ao dia 15 do mês da competência)
  const comps = [...(ctx.competencias || [])].filter((c) => /^\d{4}\/\d{2}$/.test(c)).sort();
  const dd = (n) => String(n).padStart(2, '0');
  let periodo = '—';
  if (comps.length) {
    const [ai, mi] = comps[0].split('/').map(Number);
    const [af, mf] = comps[comps.length - 1].split('/').map(Number);
    const ini = mi === 1 ? { a: ai - 1, m: 12 } : { a: ai, m: mi - 1 };
    periodo = `16/${dd(ini.m)}/${ini.a} a 15/${dd(mf)}/${af}`;
  } else {
    const datas = (pessoa.linhas || []).map((r) => dataISO(r.DATA)).filter(Boolean).sort();
    if (datas.length) periodo = `${dataBR(datas[0])} a ${dataBR(datas[datas.length - 1])}`;
  }
  return {
    ...ctx,
    competenciaTexto: formatarCompetencias(ctx.competencias),
    periodo,
    regional: ctx.regional || '02',
    gerado: ctx.gerado || agora()
  };
}

// Escolhe a maior letra em que a pessoa cabe numa página só (testa num documento rascunho).
// 27/11/2026: também diminui (até FONTE_MIN_ATIVIDADE) para a ATIVIDADE caber numa linha só.
function escolherFonte(pessoa, c) {
  for (const FS of TAMANHOS_FONTE) {
    const rascunho = new jsPDF('portrait', 'mm', 'a4');
    desenharPessoa(rascunho, pessoa, c, FS);
    if (rascunho.getNumberOfPages() === 1 && (rascunho.__atividadeCabe || FS <= FONTE_MIN_ATIVIDADE)) return FS;
  }
  return TAMANHOS_FONTE[TAMANHOS_FONTE.length - 1];
}

/**
 * Acrescenta o demonstrativo de uma pessoa ao documento.
 * @param {jsPDF} doc
 * @param {{nome:string, matricula:string, cpf:string, cargo:string, linhas:object[]}} pessoa linhas cruas da PREMIO_PAGAMENTO
 * @param {{empresa:string, cnpj:string, competencias:string[], regional?:string, gerado?:string}} ctx
 * @param {{novaPagina?:boolean}} opcoes novaPagina=true quando o documento já tem outra pessoa
 */
export function adicionarDemonstrativoRegional2(doc, pessoa, ctx, opcoes = {}) {
  const c = contexto(pessoa, ctx);
  const FS = escolherFonte(pessoa, c);
  if (opcoes.novaPagina) doc.addPage();
  const inicio = doc.getNumberOfPages();
  const resumo = desenharPessoa(doc, pessoa, c, FS);
  const fim = doc.getNumberOfPages();
  for (let p = inicio; p <= fim; p++) {
    doc.setPage(p);
    rodape(doc, p - inicio + 1, fim - inicio + 1, c.gerado);
  }
  doc.setPage(fim);
  return { ...resumo, fonte: FS, paginas: fim - inicio + 1 };
}

/** Gera um PDF com uma ou várias pessoas (lote). */
export function gerarDemonstrativoRegional2(pessoas, ctx) {
  const doc = new jsPDF('portrait', 'mm', 'a4');
  const gerado = ctx.gerado || agora();
  pessoas.forEach((p, i) => adicionarDemonstrativoRegional2(doc, p, { ...ctx, gerado }, { novaPagina: i > 0 }));
  return doc;
}
