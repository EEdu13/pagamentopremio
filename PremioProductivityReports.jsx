import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Filter, FileDown, Download, Loader2, Eye } from 'lucide-react';

export default function PremioProductivityReports() {
  const [file, setFile] = useState(null);
  const [data, setData] = useState([]);
  const [filters, setFilters] = useState({
    empresa: '',
    cnpj: '',
    rct: '',
    competencia: '',
    pagar: ''
  });
  const [processing, setProcessing] = useState(false);
  const [reports, setReports] = useState([]);
  const [previewReport, setPreviewReport] = useState(null);

  const handleFileUpload = (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target.result, { type: 'binary' });
        
        const premioSheet = workbook.Sheets['PREMIO'];
        
        if (!premioSheet) {
          alert('Aba "PREMIO" não encontrada! Abas disponíveis: ' + workbook.SheetNames.join(', '));
          setFile(null);
          return;
        }

        const jsonData = XLSX.utils.sheet_to_json(premioSheet, { header: 1 });
        
        const headers = jsonData[0];
        const rows = jsonData.slice(1).map(row => {
          const obj = {};
          headers.forEach((header, index) => {
            obj[header] = row[index];
          });
          return obj;
        });

        setData(rows);
        alert(`Planilha carregada com sucesso! ${rows.length} registros encontrados.`);
      } catch (error) {
        console.error('Erro completo:', error);
        alert('Erro ao processar planilha: ' + error.message);
        setFile(null);
      }
    };

    reader.readAsBinaryString(uploadedFile);
  };

  const normalizeValue = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  };

  const parseNumber = (value) => {
    if (typeof value === 'number') return value;
    if (!value) return 0;
    
    let str = String(value).trim();
    str = str.replace(/R\$|RS/g, '');
    str = str.replace(/\s/g, '');
    str = str.replace(/\./g, '');
    str = str.replace(/,/g, '.');
    
    return parseFloat(str) || 0;
  };

  const generateReports = () => {
    if (!file || data.length === 0) {
      alert('Por favor, faça o upload da planilha primeiro!');
      return;
    }
    
    if (!filters.empresa || !filters.cnpj || !filters.rct || !filters.competencia || !filters.pagar) {
      alert('Todos os 5 filtros são obrigatórios!');
      return;
    }

    setProcessing(true);

    setTimeout(() => {
      try {
        const filteredData = data.filter(row => {
          return (
            normalizeValue(row['EMPRESA']) === filters.empresa &&
            normalizeValue(row['CNPJ']) === filters.cnpj &&
            normalizeValue(row['RCT']) === filters.rct &&
            (normalizeValue(row['COMPETENCIA']) === filters.competencia || 
             normalizeValue(row['COMPETÊNCIA']) === filters.competencia) &&
            normalizeValue(row['PAGAR']) === filters.pagar
          );
        });

        if (filteredData.length === 0) {
          alert('Nenhum registro encontrado com esses filtros!');
          setProcessing(false);
          return;
        }

        const colaboradores = {};
        
        filteredData.forEach(row => {
          const cpf = normalizeValue(row['CPF']);
          if (!cpf) return;

          if (!colaboradores[cpf]) {
            colaboradores[cpf] = {
              cpf: cpf,
              nome: normalizeValue(row['COLABORADOR']),
              matricula: normalizeValue(row['MATRICULA']),
              cargo: normalizeValue(row['CARGO']),
              registros: []
            };
          }

          const chave = [
            row['DATA'],
            row['PROJETO'],
            row['ATIVIDADE'],
            row['MOD.'],
            row['CLASSE_CALCULO'] || row['CLASSE CALCULO'] || row['CLASSE CÁLCULO'],
            row['TARIFA'],
            row['META_GATILHO'],
            row['ARREMATE']
          ].join('|');

          const existente = colaboradores[cpf].registros.find(r => r.chave === chave);
          
          if (existente) {
            existente.qtde += parseNumber(row['QTDE'] || row['QTD'] || row['PRODUÇÃO'] || row['PRODUCAO']);
            existente.total += parseNumber(row['TOTAL'] || row['TOTAL R$'] || row['TOTAL RS']);
          } else {
            colaboradores[cpf].registros.push({
              chave: chave,
              data: row['DATA'],
              projeto: normalizeValue(row['PROJETO']),
              atividade: normalizeValue(row['ATIVIDADE']),
              mod: normalizeValue(row['MOD.']),
              classe: normalizeValue(row['CLASSE_CALCULO'] || row['CLASSE CALCULO'] || row['CLASSE CÁLCULO']),
              tarifa: parseNumber(row['TARIFA']),
              metaGatilho: normalizeValue(row['META_GATILHO']),
              arremate: normalizeValue(row['ARREMATE']),
              qtde: parseNumber(row['QTDE'] || row['QTD'] || row['PRODUÇÃO'] || row['PRODUCAO']),
              total: parseNumber(row['TOTAL'] || row['TOTAL R$'] || row['TOTAL RS'])
            });
          }
        });

        const sortedColabs = Object.values(colaboradores).sort((a, b) => 
          a.nome.localeCompare(b.nome)
        );

        const generatedReports = sortedColabs.map(colab => {
          colab.registros.sort((a, b) => {
            const dateA = new Date(a.data);
            const dateB = new Date(b.data);
            return dateA - dateB;
          });

          const totalQtde = colab.registros.reduce((sum, r) => sum + r.qtde, 0);
          const totalGeral = colab.registros.reduce((sum, r) => sum + r.total, 0);

          return {
            nome: colab.nome,
            cpf: colab.cpf,
            matricula: colab.matricula,
            cargo: colab.cargo,
            registros: colab.registros,
            totalQtde: totalQtde,
            totalGeral: totalGeral
          };
        });

        setReports(generatedReports);
        setProcessing(false);
      } catch (error) {
        alert('Erro ao gerar relatórios: ' + error.message);
        setProcessing(false);
      }
    }, 500);
  };

  const downloadExcel = (report) => {
    const wb = XLSX.utils.book_new();
    
    const wsData = [
      [`EMPRESA: ${filters.empresa}`],
      [`CNPJ: ${filters.cnpj}`],
      [`COMPETÊNCIA: ${filters.competencia}`],
      [`MATRICULA: ${report.matricula}`],
      [`NOME: ${report.nome.toUpperCase()}`],
      [`CARGO: ${report.cargo}`],
      [`CPF: ${report.cpf}`],
      [],
      ['DATA', 'PROJETO', 'ATIVIDADE', 'MOD.', 'CLASSE_CALCULO', 'TARIFA', 'Meta_Gatilho', 'ARREMATE', 'QTDE.', 'TOTAL R$']
    ];

    report.registros.forEach(reg => {
      wsData.push([
        reg.data,
        reg.projeto,
        reg.atividade,
        reg.mod,
        reg.classe,
        reg.tarifa,
        reg.metaGatilho,
        reg.arremate,
        reg.qtde,
        reg.total
      ]);
    });

    wsData.push([
      'Total Geral', '', '', '', '', '', '', '',
      report.totalQtde,
      report.totalGeral
    ]);

    wsData.push([]);
    wsData.push(['O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF;']);
    wsData.push(['para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente']);
    wsData.push(['ao desempenho dos colaboradores sob sua gestão.']);

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'Relatório');
    XLSX.writeFile(wb, `Premio_${report.nome.replace(/\s/g, '_')}_${filters.competencia}.xlsx`);
  };

  const downloadAllExcels = () => {
    reports.forEach((report, index) => {
      setTimeout(() => {
        downloadExcel(report);
      }, index * 300);
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="flex items-center gap-3 mb-8">
            <FileDown className="w-10 h-10 text-indigo-600" />
            <h1 className="text-3xl font-bold text-gray-800">Gerador de Relatórios de Prêmio</h1>
          </div>

          <div className="mb-8">
            <label className="block mb-4">
              <div className="flex items-center justify-center w-full h-32 px-4 transition bg-white border-2 border-gray-300 border-dashed rounded-lg appearance-none cursor-pointer hover:border-indigo-400 focus:outline-none">
                <div className="flex flex-col items-center space-y-2">
                  <Upload className="w-8 h-8 text-gray-400" />
                  <span className="font-medium text-gray-600">
                    {file ? `✓ ${file.name}` : 'Clique para fazer upload da planilha PREMIO'}
                  </span>
                  <span className="text-sm text-gray-500">Formato: .xlsx</span>
                  {data.length > 0 && (
                    <span className="text-xs text-green-600 font-semibold">
                      {data.length} registros carregados
                    </span>
                  )}
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                />
              </div>
            </label>
          </div>

          <div className="mb-8 p-6 bg-indigo-50 rounded-xl">
            <div className="flex items-center gap-2 mb-4">
              <Filter className="w-5 h-5 text-indigo-600" />
              <h2 className="text-xl font-semibold text-gray-800">Filtros Obrigatórios</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">EMPRESA</label>
                <input
                  type="text"
                  value={filters.empresa}
                  onChange={(e) => setFilters({...filters, empresa: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: LARSIL FLORESTAL LTDA"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">CNPJ</label>
                <input
                  type="text"
                  value={filters.cnpj}
                  onChange={(e) => setFilters({...filters, cnpj: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: 08.420.245/0001-80"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">RCT</label>
                <input
                  type="text"
                  value={filters.rct}
                  onChange={(e) => setFilters({...filters, rct: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: Não"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">COMPETÊNCIA</label>
                <input
                  type="text"
                  value={filters.competencia}
                  onChange={(e) => setFilters({...filters, competencia: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: 2025/12"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">PAGAR</label>
                <input
                  type="text"
                  value={filters.pagar}
                  onChange={(e) => setFilters({...filters, pagar: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ex: FOLHA"
                />
              </div>
            </div>

            <button
              onClick={generateReports}
              disabled={processing}
              className="mt-6 w-full bg-indigo-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-indigo-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {processing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Gerando Relatórios...
                </>
              ) : (
                <>
                  <FileDown className="w-5 h-5" />
                  Gerar Relatórios
                </>
              )}
            </button>
          </div>

          {reports.length > 0 && (
            <div className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-800">
                  {reports.length} Relatório{reports.length > 1 ? 's' : ''} Gerado{reports.length > 1 ? 's' : ''}
                </h2>
                <button
                  onClick={downloadAllExcels}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition flex items-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Baixar Todos (Excel)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {reports.map((report, index) => (
                  <div key={index} className="bg-gradient-to-br from-white to-gray-50 p-4 rounded-lg border border-gray-200 hover:shadow-lg transition">
                    <div className="mb-3">
                      <p className="font-semibold text-gray-800">{report.nome}</p>
                      <p className="text-sm text-gray-600">CPF: {report.cpf}</p>
                      <p className="text-sm text-indigo-600 font-semibold mt-1">
                        Total: R$ {report.totalGeral.toFixed(2)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPreviewReport(report)}
                        className="flex-1 bg-gray-600 text-white px-3 py-2 rounded-lg font-medium hover:bg-gray-700 transition flex items-center justify-center gap-2"
                      >
                        <Eye className="w-4 h-4" />
                        Ver
                      </button>
                      <button
                        onClick={() => downloadExcel(report)}
                        className="flex-1 bg-indigo-600 text-white px-3 py-2 rounded-lg font-medium hover:bg-indigo-700 transition flex items-center justify-center gap-2"
                      >
                        <FileDown className="w-4 h-4" />
                        Excel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {previewReport && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" onClick={() => setPreviewReport(null)}>
              <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-auto p-6" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-2xl font-bold text-gray-800">{previewReport.nome.toUpperCase()}</h3>
                    <p className="text-sm text-gray-600 mt-1">CPF: {previewReport.cpf} | Matrícula: {previewReport.matricula}</p>
                    <p className="text-sm text-gray-600">{previewReport.cargo}</p>
                  </div>
                  <button onClick={() => setPreviewReport(null)} className="text-gray-500 hover:text-gray-700">
                    ✕
                  </button>
                </div>
                
                <div className="bg-gray-100 p-4 rounded-lg mb-4 text-sm">
                  <p><strong>Empresa:</strong> {filters.empresa}</p>
                  <p><strong>CNPJ:</strong> {filters.cnpj}</p>
                  <p><strong>Competência:</strong> {filters.competencia}</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-200">
                      <tr>
                        <th className="p-2 text-left">DATA</th>
                        <th className="p-2 text-left">PROJETO</th>
                        <th className="p-2 text-left">ATIVIDADE</th>
                        <th className="p-2 text-left">MOD.</th>
                        <th className="p-2 text-left">CLASSE</th>
                        <th className="p-2 text-right">TARIFA</th>
                        <th className="p-2 text-left">META</th>
                        <th className="p-2 text-left">ARREMATE</th>
                        <th className="p-2 text-right">QTDE</th>
                        <th className="p-2 text-right">TOTAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewReport.registros.map((reg, i) => (
                        <tr key={i} className="border-b hover:bg-gray-50">
                          <td className="p-2">{reg.data}</td>
                          <td className="p-2">{reg.projeto}</td>
                          <td className="p-2">{reg.atividade}</td>
                          <td className="p-2">{reg.mod}</td>
                          <td className="p-2">{reg.classe}</td>
                          <td className="p-2 text-right">R$ {reg.tarifa.toFixed(2)}</td>
                          <td className="p-2">{reg.metaGatilho}</td>
                          <td className="p-2">{reg.arremate}</td>
                          <td className="p-2 text-right">{reg.qtde.toFixed(3)}</td>
                          <td className="p-2 text-right">R$ {reg.total.toFixed(2)}</td>
                        </tr>
                      ))}
                      <tr className="bg-indigo-100 font-bold">
                        <td colSpan="8" className="p-2">Total Geral</td>
                        <td className="p-2 text-right">{previewReport.totalQtde.toFixed(3)}</td>
                        <td className="p-2 text-right">R$ {previewReport.totalGeral.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 p-4 bg-yellow-50 rounded-lg text-xs text-gray-700 italic">
                  O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF; 
                  para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente 
                  ao desempenho dos colaboradores sob sua gestão.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
