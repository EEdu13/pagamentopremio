// Números e datas no padrão brasileiro.

// DD/MM/AAAA tirado direto da string ISO (sem passar por fuso). Igual ao dos PDFs, que só carregam sob demanda.
export const formatDateBR = (dateValue) => {
  if (!dateValue) return '';
  if (typeof dateValue === 'string') {
    if (dateValue.includes('/')) return dateValue;
    const parts = dateValue.split('T')[0].split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return String(dateValue);
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
};

export const parseNumber = (value) => {
  if (typeof value === 'number') return value;
  if (!value) return 0;
  const str = String(value).trim().replace(/R\$|RS/g, '').replace(/\s/g, '').replace(/\./g, '').replace(/,/g, '.');
  return parseFloat(str) || 0;
};

export const texto = (v) => (v === null || v === undefined ? '' : String(v).trim());

const fmtBrl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtNum = (casas) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const NUM = { 2: fmtNum(2), 3: fmtNum(3) };

export const brl = (v) => fmtBrl.format(Number(v) || 0);
// tarifa: 4 casas quando tem mais de 2 (supervisor = total ÷ produção)
export const brlTarifa = (v) => {
  const n = Number(v) || 0;
  return Math.abs(n * 100 - Math.round(n * 100)) > 1e-6 ? `R$ ${num(n, 4)}` : brl(n);
};
export const num = (v, casas = 2) => (NUM[casas] || fmtNum(casas)).format(Number(v) || 0);
export const inteiro = (v) => new Intl.NumberFormat('pt-BR').format(Number(v) || 0);

// Busca sem acento e sem diferença de maiúscula ("joao" acha "JOÃO")
export const semAcento = (s) => texto(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

export const nomeArquivo = (s) => texto(s).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_');
