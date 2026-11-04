// Extrato de prêmio — Regional 1 (coordenação do Toniel).
// É o antigo "Modelo Novo (completo)" do App.jsx, sem mudança de layout; só ganhou o campo REGIONAL no cabeçalho.
import * as moduloAutoTable from 'jspdf-autotable';

// o pacote é UMD/CJS: conforme o empacotador a função vem em default, default.default ou autoTable
const autoTable = [moduloAutoTable.default, moduloAutoTable.default && moduloAutoTable.default.default, moduloAutoTable.autoTable].find(
  (f) => typeof f === 'function'
);

const DISCLAIMER =
  'O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF; para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente ao desempenho dos colaboradores sob sua gestão.';

// Formatar data para padrão brasileiro DD/MM/YYYY (extrai da string ISO para evitar fuso)
export const formatDateBR = (dateValue) => {
  if (!dateValue) return '';
  try {
    if (typeof dateValue === 'string') {
      if (dateValue.includes('/')) return dateValue;
      if (dateValue.includes('-')) {
        const parts = dateValue.split('T')[0].split('-');
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return String(dateValue);
    const day = String(date.getUTCDate()).padStart(2, '0');
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${date.getUTCFullYear()}`;
  } catch {
    return String(dateValue);
  }
};

// SP e LD mostram CONDICIONADA no lugar da meta gatilho
const getMetaGatilho = (reg) => {
  const classe = (reg.classeCalculo || '').toUpperCase();
  if (classe === 'SP' || classe === 'LD') return 'CONDICIONADA';
  return typeof reg.metaGatilho === 'number' ? reg.metaGatilho.toFixed(2).replace('.', ',') : '';
};

const dec = (v, casas) => (typeof v === 'number' ? v : 0).toFixed(casas).replace('.', ',');

/**
 * Desenha o extrato de uma pessoa na página atual do documento.
 * @param {import('jspdf').jsPDF} doc
 * @param {object} report relatório agrupado por colaborador (montado no App.jsx)
 * @param {{empresa:string, cnpj:string, competencias:string[], regional:string}} ctx
 */
export function desenharPremioRegional1(doc, report, ctx) {
  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;

  // Fundo azul claro para o header
  doc.setFillColor(230, 242, 255);
  doc.rect(0, 0, pageWidth, 38, 'F');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(50, 50, 50);

  const labelX = 5;
  const valueX = 35;

  let y = 8;
  doc.text('EMPRESA:', labelX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(ctx.empresa, valueX, y);
  doc.setFont('helvetica', 'bold');
  doc.text('REGIONAL:', 160, y);
  doc.setFont('helvetica', 'normal');
  doc.text(ctx.regional, 177, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.text('CNPJ:', labelX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(ctx.cnpj, valueX, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.text('COMPETÊNCIA:', labelX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(ctx.competencias.join(' '), valueX, y);
  y += 7;

  // Info do colaborador
  doc.setFont('helvetica', 'bold');
  doc.text('MATRICULA:', labelX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(report.matricula, valueX, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(report.nome.toUpperCase(), 55, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CPF:', 160, y);
  doc.setFont('helvetica', 'normal');
  doc.text(report.cpf, 170, y);
  y += 4;
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.text(report.cargo || '', 55, y);
  y += 5;

  const tableData = report.registros.map((reg) => [
    formatDateBR(reg.data),
    reg.projeto || '',
    reg.servico || '',
    reg.mod || '',
    reg.classe || '',
    reg.classeCalculo || '',
    typeof reg.producao === 'number' ? reg.producao.toFixed(3).replace('.', ',') : '0,000',
    reg.unProducao || '',
    getMetaGatilho(reg),
    reg.arremate || '',
    reg.metaBatida || '',
    typeof reg.qtde === 'number' ? reg.qtde.toFixed(2).replace('.', ',') : '0,00',
    reg.unPgto || '',
    // tarifa com mais de 2 casas (supervisor: total ÷ produção) mostra 4
    `R$ ${dec(reg.tarifa, Math.abs(reg.tarifa * 100 - Math.round(reg.tarifa * 100)) > 1e-6 ? 4 : 2)}`,
    `R$ ${dec(reg.total, 2)}`
  ]);

  const totalStyle = { fontStyle: 'bold' };
  const vazio = () => ({ content: '', styles: totalStyle });
  tableData.push([
    { content: 'Total Geral', styles: totalStyle },
    vazio(), vazio(), vazio(), vazio(), vazio(),
    { content: report.totalProducao.toFixed(3).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
    vazio(), vazio(), vazio(), vazio(),
    { content: report.totalQtde.toFixed(2).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
    vazio(), vazio(),
    { content: `R$ ${report.totalGeral.toFixed(2).replace('.', ',')}`, styles: { ...totalStyle, halign: 'right' } }
  ]);

  const tableHead = [[
    'DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CL\nCALC', 'PROD.', 'UN\nPD',
    'META\nGATILHO', 'ARREMATE', 'META\nBATIDA', 'QTDE\nPG', 'UN\nPG', 'TARIFA', 'TOTAL'
  ]];

  const columnStyles = {
    0: { cellWidth: 14 }, // DATA
    1: { cellWidth: 7 }, // PROJ
    2: { cellWidth: 56, halign: 'left', overflow: 'linebreak' }, // SERVIÇO — quebra a linha em vez de cortar com "..."
    3: { cellWidth: 7 }, // MOD
    4: { cellWidth: 15 }, // CLASSE
    5: { cellWidth: 8 }, // CL CALC
    6: { cellWidth: 12, halign: 'right' }, // PROD
    7: { cellWidth: 6 }, // UN PD
    8: { cellWidth: 20 }, // META_GATILHO - CONDICIONADA
    9: { cellWidth: 11 }, // ARREMATE
    10: { cellWidth: 9 }, // META_BATIDA
    11: { cellWidth: 10, halign: 'right' }, // QTDE PG
    12: { cellWidth: 6 }, // UN PG
    13: { cellWidth: 11, halign: 'right' }, // TARIFA
    14: { cellWidth: 14, halign: 'right' } // TOTAL
  };

  autoTable(doc, {
    startY: y,
    head: tableHead,
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 5,
      cellPadding: 0.3,
      textColor: [0, 0, 0],
      lineColor: [100, 100, 100],
      lineWidth: 0.1,
      overflow: 'ellipsize',
      halign: 'center',
      valign: 'middle'
    },
    headStyles: {
      fillColor: [70, 130, 180],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 4,
      cellPadding: 0.5,
      overflow: 'linebreak'
    },
    bodyStyles: { fillColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 250, 255] },
    columnStyles,
    margin: { left: 2, right: 2 },
    tableWidth: pageWidth - 4
  });

  // Campo de Data e Assinatura
  const finalY = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(50, 50, 50);
  doc.text('Data: ____/____/________', 15, finalY);
  doc.text('Assinatura: _____________________________________________', pageWidth / 2 - 20, finalY);

  // Rodapé
  doc.setFontSize(6);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(80, 80, 80);
  const splitText = doc.splitTextToSize(DISCLAIMER, 195);
  doc.text(splitText, pageWidth / 2, pageHeight - 10, { align: 'center' });
}
