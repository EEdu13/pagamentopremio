import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Database, Filter, FileDown, Download, Loader2, Eye, FileText, RefreshCw, LogIn, LogOut, User, Lock } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

// Importar o logo
import logoLarsil from '/logo_larsil.png?url';

// URL da API (mesma origem em produção)
const API_URL = import.meta.env.VITE_API_URL || '';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  
  const [logoBase64, setLogoBase64] = useState(null);
  const [activeTab, setActiveTab] = useState('premio'); // 'premio' ou 'contabilidade'
  const [modeloAntigo, setModeloAntigo] = useState(false);
  const [contabilidadeData, setContabilidadeData] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    empresas: [],
    cnpjs: [],
    rcts: [],
    competencias: [],
    pagars: [],
    coordenadores: []
  });
  const [filters, setFilters] = useState({
    empresa: '',
    cnpj: '',
    rct: '',
    competencias: [],
    pagar: '',
    coordenador: ''
  });
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [reports, setReports] = useState([]);
  const [previewReport, setPreviewReport] = useState(null);
  const [apiStatus, setApiStatus] = useState('checking');
  const [competenciaDropdownOpen, setCompetenciaDropdownOpen] = useState(false);

  // Componente de Dropdown com Checkboxes
  const CompetenciaDropdown = ({ focusColor = 'indigo' }) => {
    const toggleCompetencia = (comp) => {
      const newSelected = filters.competencias.includes(comp)
        ? filters.competencias.filter(c => c !== comp)
        : [...filters.competencias, comp];
      setFilters({...filters, competencias: newSelected});
    };

    const selectAll = () => {
      setFilters({...filters, competencias: [...filterOptions.competencias]});
    };

    const clearAll = () => {
      setFilters({...filters, competencias: []});
    };

    return (
      <div className="relative competencia-dropdown">
        <button
          type="button"
          onClick={() => setCompetenciaDropdownOpen(!competenciaDropdownOpen)}
          className={`w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-${focusColor}-500 focus:border-transparent bg-white text-left flex justify-between items-center`}
        >
          <span className={filters.competencias.length === 0 ? 'text-gray-500' : 'text-gray-900'}>
            {filters.competencias.length === 0 
              ? 'Selecione competência(s)' 
              : filters.competencias.length === 1
                ? filters.competencias[0]
                : `${filters.competencias.length} selecionadas`}
          </span>
          <svg className={`w-4 h-4 transition-transform ${competenciaDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        
        {competenciaDropdownOpen && (
          <div className="absolute z-50 mt-1 w-full bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            <div className="sticky top-0 bg-gray-100 p-2 border-b flex gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="text-xs px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Selecionar Todas
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="text-xs px-2 py-1 bg-gray-500 text-white rounded hover:bg-gray-600"
              >
                Limpar
              </button>
            </div>
            {filterOptions.competencias.map((comp, i) => (
              <label
                key={i}
                className="flex items-center px-4 py-2 hover:bg-gray-100 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={filters.competencias.includes(comp)}
                  onChange={() => toggleCompetencia(comp)}
                  className={`w-4 h-4 text-${focusColor}-600 border-gray-300 rounded focus:ring-${focusColor}-500`}
                />
                <span className="ml-2 text-sm text-gray-700">{comp}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Função de login
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    
    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      
      const data = await response.json();
      
      if (data.success) {
        setIsLoggedIn(true);
        setLoginError('');
      } else {
        setLoginError(data.message || 'Credenciais inválidas');
      }
    } catch (error) {
      setLoginError('Erro ao conectar com o servidor');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCredentials({ username: '', password: '' });
    setReports([]);
  };

  // Carregar logo como base64 (PNG para manter transparência)
  useEffect(() => {
    const loadLogo = async () => {
      try {
        const response = await fetch(logoLarsil);
        const blob = await response.blob();
        
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxWidth = 300;
          const scale = maxWidth / img.width;
          canvas.width = maxWidth;
          canvas.height = img.height * scale;
          
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          
          const compressedBase64 = canvas.toDataURL('image/png');
          setLogoBase64(compressedBase64);
        };
        img.src = URL.createObjectURL(blob);
      } catch (error) {
        console.log('Logo não encontrado:', error);
      }
    };
    loadLogo();
  }, []);

  // Fechar dropdown quando clicar fora
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.competencia-dropdown')) {
        setCompetenciaDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Verificar status da API e carregar filtros
  useEffect(() => {
    const checkApiAndLoadFilters = async () => {
      try {
        // Verificar status da API
        const statusResponse = await fetch(`${API_URL}/`);
        if (statusResponse.ok) {
          setApiStatus('connected');
        } else {
          setApiStatus('error');
          return;
        }

        // Carregar opções de filtros
        const filtersResponse = await fetch(`${API_URL}/api/filtros`);
        if (filtersResponse.ok) {
          const data = await filtersResponse.json();
          setFilterOptions(data);
        }
      } catch (error) {
        console.error('Erro ao conectar à API:', error);
        setApiStatus('error');
      } finally {
        setLoadingFilters(false);
      }
    };

    checkApiAndLoadFilters();
  }, []);

  const reloadFilters = async () => {
    setLoadingFilters(true);
    try {
      const filtersResponse = await fetch(`${API_URL}/api/filtros`);
      if (filtersResponse.ok) {
        const data = await filtersResponse.json();
        setFilterOptions(data);
        setApiStatus('connected');
      }
    } catch (error) {
      console.error('Erro ao recarregar filtros:', error);
      setApiStatus('error');
    } finally {
      setLoadingFilters(false);
    }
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

  const normalizeValue = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  };

  // Formatar data para padrão brasileiro DD/MM/YYYY
  const formatDateBR = (dateValue) => {
    if (!dateValue) return '';
    try {
      let date;
      if (typeof dateValue === 'string') {
        // Se já está no formato DD/MM/YYYY, retorna direto
        if (dateValue.includes('/')) {
          return dateValue;
        }
        // Se está no formato ISO (2026-01-16T00:00:00.000Z) ou YYYY-MM-DD
        if (dateValue.includes('-')) {
          // Extrair diretamente da string para evitar problemas de timezone
          const parts = dateValue.split('T')[0].split('-');
          if (parts.length === 3) {
            const year = parts[0];
            const month = parts[1];
            const day = parts[2];
            return `${day}/${month}/${year}`;
          }
        }
        date = new Date(dateValue);
      } else {
        date = new Date(dateValue);
      }
      
      if (isNaN(date.getTime())) return String(dateValue);
      
      // Usar métodos UTC para evitar problemas de fuso horário
      const day = String(date.getUTCDate()).padStart(2, '0');
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const year = date.getUTCFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return String(dateValue);
    }
  };

  const generateReports = async () => {
    if (!filters.empresa || !filters.cnpj || !filters.rct || filters.competencias.length === 0 || !filters.pagar) {
      alert('Todos os 5 filtros são obrigatórios!');
      return;
    }

    setProcessing(true);

    try {
      // Buscar dados filtrados da API
      const params = new URLSearchParams({
        empresa: filters.empresa,
        cnpj: filters.cnpj,
        rct: filters.rct,
        pagar: filters.pagar
      });
      
      // Adicionar todas as competências selecionadas
      filters.competencias.forEach(comp => params.append('competencia', comp));
      
      if (filters.coordenador) {
        params.append('coordenador', filters.coordenador);
      }

      const response = await fetch(`${API_URL}/api/premio?${params}`);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao buscar dados');
      }

      const data = await response.json();

      if (data.length === 0) {
        alert('Nenhum registro encontrado com esses filtros!');
        setProcessing(false);
        return;
      }

      // Agrupar por colaborador (CPF)
      const colaboradores = {};
      
      data.forEach(row => {
        const cpf = normalizeValue(row.CPF);
        if (!cpf) return;

        if (!colaboradores[cpf]) {
          colaboradores[cpf] = {
            cpf: cpf,
            nome: normalizeValue(row.COLABORADOR),
            matricula: normalizeValue(row.MATRICULA),
            cargo: normalizeValue(row.CARGO),
            registros: []
          };
        }

        const chave = [
          row.DATA,
          row.PROJETO,
          row.SERVICO,
          row.MOD,
          row.CLASSE_CALCULO || row.CLASSE_PREMIO,
          row.TARIFA,
          row.META_GATILHO,
          row.ARREMATE
        ].join('|');

        const existente = colaboradores[cpf].registros.find(r => r.chave === chave);
        
        if (existente) {
          existente.qtde += parseNumber(row.QTDE_PGTO);
          existente.producao += parseNumber(row.PRODUCAO);
          existente.total += parseNumber(row.TOTAL);
        } else {
          colaboradores[cpf].registros.push({
            chave: chave,
            data: row.DATA,
            projeto: normalizeValue(row.PROJETO),
            servico: normalizeValue(row.SERVICO),
            mod: normalizeValue(row.MOD),
            classe: normalizeValue(row.CLASSE_PREMIO),
            classeCalculo: normalizeValue(row.CLASSE_CALCULO),
            producao: parseNumber(row.PRODUCAO),
            unProducao: normalizeValue(row.UN_PRODUCAO),
            metaGatilho: parseNumber(row.META_GATILHO),
            arremate: normalizeValue(row.ARREMATE),
            metaBatida: normalizeValue(row.META_BATIDA),
            qtde: parseNumber(row.QTDE_PGTO),
            unPgto: normalizeValue(row.UN_PGTO),
            tarifa: parseNumber(row.TARIFA),
            total: parseNumber(row.TOTAL)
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
        const totalProducao = colab.registros.reduce((sum, r) => sum + r.producao, 0);
        const totalGeral = colab.registros.reduce((sum, r) => sum + r.total, 0);

        return {
          nome: colab.nome,
          cpf: colab.cpf,
          matricula: colab.matricula,
          cargo: colab.cargo,
          registros: colab.registros,
          totalQtde: totalQtde,
          totalProducao: totalProducao,
          totalGeral: totalGeral
        };
      });

      setReports(generatedReports);
    } catch (error) {
      alert('Erro ao gerar relatórios: ' + error.message);
    } finally {
      setProcessing(false);
    }
  };

  const downloadPDF = (report) => {
    const doc = new jsPDF('portrait', 'mm', 'a4');
    const pageHeight = doc.internal.pageSize.height;
    const pageWidth = doc.internal.pageSize.width;
    
    // Fundo azul claro para o header
    doc.setFillColor(230, 242, 255);
    doc.rect(0, 0, pageWidth, 38, 'F');
    
    // Info da empresa
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50, 50, 50);
    
    const labelX = 5;
    const valueX = 35;
    
    let y = 8;
    doc.text('EMPRESA:', labelX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(filters.empresa, valueX, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.text('CNPJ:', labelX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(filters.cnpj, valueX, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.text('COMPETÊNCIA:', labelX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(filters.competencias.join(' '), valueX, y);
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

    // Função para verificar se é SP ou LD (mostrar CONDICIONADA)
    const getMetaGatilho = (reg) => {
      const classe = (reg.classeCalculo || '').toUpperCase();
      if (classe === 'SP' || classe === 'LD') {
        return 'CONDICIONADA';
      }
      return typeof reg.metaGatilho === 'number' ? reg.metaGatilho.toFixed(2).replace('.', ',') : '';
    };

    // Tabela - modelo novo (completo) ou antigo (sem arremate e meta gatilho)
    let tableData, tableHead, columnStyles;
    
    if (modeloAntigo) {
      // MODELO ANTIGO - sem ARREMATE e META GATILHO
      tableData = report.registros.map(reg => [
        formatDateBR(reg.data),
        reg.projeto || '',
        reg.servico || '',
        reg.mod || '',
        reg.classe || '',
        reg.classeCalculo || '',
        typeof reg.producao === 'number' ? reg.producao.toFixed(3).replace('.', ',') : '0,000',
        reg.unProducao || '',
        reg.metaBatida || '',
        typeof reg.qtde === 'number' ? reg.qtde.toFixed(2).replace('.', ',') : '0,00',
        reg.unPgto || '',
        `R$ ${(typeof reg.tarifa === 'number' ? reg.tarifa : 0).toFixed(2).replace('.', ',')}`,
        `R$ ${(typeof reg.total === 'number' ? reg.total : 0).toFixed(2).replace('.', ',')}`
      ]);

      const totalStyle = { fontStyle: 'bold' };
      tableData.push([
        { content: 'Total Geral', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: report.totalProducao.toFixed(3).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: report.totalQtde.toFixed(2).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: `R$ ${report.totalGeral.toFixed(2).replace('.', ',')}`, styles: { ...totalStyle, halign: 'right' } }
      ]);

      tableHead = [[
        'DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CL\nCALC', 'PROD.', 'UN\nPD', 
        'META\nBATIDA', 'QTDE\nPG', 'UN\nPG', 'TARIFA', 'TOTAL'
      ]];

      columnStyles = {
        0: { cellWidth: 14 },  // DATA
        1: { cellWidth: 7 },   // PROJ
        2: { cellWidth: 72, halign: 'left' },  // SERVIÇO - ocupa todo espaço
        3: { cellWidth: 7 },   // MOD
        4: { cellWidth: 16 },  // CLASSE
        5: { cellWidth: 9 },   // CL CALC
        6: { cellWidth: 13, halign: 'right' },  // PROD
        7: { cellWidth: 7 },   // UN PD
        8: { cellWidth: 11 },  // META_BATIDA
        9: { cellWidth: 11, halign: 'right' }, // QTDE PG
        10: { cellWidth: 7 },  // UN PG
        11: { cellWidth: 13, halign: 'right' }, // TARIFA
        12: { cellWidth: 19, halign: 'right' }  // TOTAL
      };
    } else {
      // MODELO NOVO - completo
      tableData = report.registros.map(reg => [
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
        `R$ ${(typeof reg.tarifa === 'number' ? reg.tarifa : 0).toFixed(2).replace('.', ',')}`,
        `R$ ${(typeof reg.total === 'number' ? reg.total : 0).toFixed(2).replace('.', ',')}`
      ]);

      const totalStyle = { fontStyle: 'bold' };
      tableData.push([
        { content: 'Total Geral', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: report.totalProducao.toFixed(3).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: report.totalQtde.toFixed(2).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
        { content: '', styles: totalStyle },
        { content: '', styles: totalStyle },
        { content: `R$ ${report.totalGeral.toFixed(2).replace('.', ',')}`, styles: { ...totalStyle, halign: 'right' } }
      ]);

      tableHead = [[
        'DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CL\nCALC', 'PROD.', 'UN\nPD', 
        'META\nGATILHO', 'ARREMATE', 'META\nBATIDA', 'QTDE\nPG', 'UN\nPG', 'TARIFA', 'TOTAL'
      ]];

      columnStyles = {
        0: { cellWidth: 14 },  // DATA
        1: { cellWidth: 7 },   // PROJ
        2: { cellWidth: 56, halign: 'left' },  // SERVIÇO - ocupa todo espaço
        3: { cellWidth: 7 },   // MOD
        4: { cellWidth: 15 },  // CLASSE
        5: { cellWidth: 8 },   // CL CALC
        6: { cellWidth: 12, halign: 'right' },  // PROD
        7: { cellWidth: 6 },   // UN PD
        8: { cellWidth: 20 },  // META_GATILHO - CONDICIONADA
        9: { cellWidth: 11 },  // ARREMATE
        10: { cellWidth: 9 },  // META_BATIDA
        11: { cellWidth: 10, halign: 'right' }, // QTDE PG
        12: { cellWidth: 6 },  // UN PG
        13: { cellWidth: 11, halign: 'right' }, // TARIFA
        14: { cellWidth: 14, halign: 'right' }  // TOTAL
      };
    }

    doc.autoTable({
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
      bodyStyles: {
        fillColor: [255, 255, 255]
      },
      alternateRowStyles: {
        fillColor: [245, 250, 255]
      },
      columnStyles: columnStyles,
      margin: { left: 2, right: 2 },
      tableWidth: pageWidth - 4
    });

    // Campo de Data e Assinatura
    const finalY = doc.lastAutoTable.finalY + 10;
    
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50, 50, 50);
    
    // Data
    doc.text('Data: ____/____/________', 15, finalY);
    
    // Assinatura
    doc.text('Assinatura: _____________________________________________', pageWidth / 2 - 20, finalY);

    // Rodapé - só aparece no modelo novo
    if (!modeloAntigo) {
      doc.setFontSize(6);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(80, 80, 80);
      
      const disclaimer = 'O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF; para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente ao desempenho dos colaboradores sob sua gestão.';
      
      const splitText = doc.splitTextToSize(disclaimer, 195);
      
      const footerY = pageHeight - 10;
      doc.text(splitText, pageWidth / 2, footerY, { align: 'center' });
    }

    doc.save(`Premio_${report.nome.replace(/\s/g, '_')}_${filters.competencias.join('_')}.pdf`);
  };

  const downloadAllPDFs = () => {
    const doc = new jsPDF('portrait', 'mm', 'a4');
    const pageHeight = doc.internal.pageSize.height;
    const pageWidth = doc.internal.pageSize.width;

    reports.forEach((report, index) => {
      if (index > 0) {
        doc.addPage();
      }

      // Fundo azul claro para o header
      doc.setFillColor(230, 242, 255);
      doc.rect(0, 0, pageWidth, 38, 'F');
      
      // Info da empresa
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(50, 50, 50);
      
      const labelX = 5;
      const valueX = 35;
      
      let y = 8;
      doc.text('EMPRESA:', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(filters.empresa, valueX, y);
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('CNPJ:', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(filters.cnpj, valueX, y);
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('COMPETÊNCIA:', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(filters.competencias.join(' '), valueX, y);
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

      // Função para verificar se é SP ou LD (mostrar CONDICIONADA)
      const getMetaGatilho = (reg) => {
        const classe = (reg.classeCalculo || '').toUpperCase();
        if (classe === 'SP' || classe === 'LD') {
          return 'CONDICIONADA';
        }
        return typeof reg.metaGatilho === 'number' ? reg.metaGatilho.toFixed(2).replace('.', ',') : '';
      };

      // Tabela - modelo novo (completo) ou antigo (sem arremate e meta gatilho)
      let tableData, tableHead, colStyles;
      
      if (modeloAntigo) {
        // MODELO ANTIGO - sem ARREMATE e META GATILHO
        tableData = report.registros.map(reg => [
          formatDateBR(reg.data),
          reg.projeto || '',
          reg.servico || '',
          reg.mod || '',
          reg.classe || '',
          reg.classeCalculo || '',
          typeof reg.producao === 'number' ? reg.producao.toFixed(3).replace('.', ',') : '0,000',
          reg.unProducao || '',
          reg.metaBatida || '',
          typeof reg.qtde === 'number' ? reg.qtde.toFixed(2).replace('.', ',') : '0,00',
          reg.unPgto || '',
          `R$ ${(typeof reg.tarifa === 'number' ? reg.tarifa : 0).toFixed(2).replace('.', ',')}`,
          `R$ ${(typeof reg.total === 'number' ? reg.total : 0).toFixed(2).replace('.', ',')}`
        ]);

        const totalStyle = { fontStyle: 'bold' };
        tableData.push([
          { content: 'Total Geral', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: report.totalProducao.toFixed(3).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: report.totalQtde.toFixed(2).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: `R$ ${report.totalGeral.toFixed(2).replace('.', ',')}`, styles: { ...totalStyle, halign: 'right' } }
        ]);

        tableHead = [[
          'DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CL\nCALC', 'PROD.', 'UN\nPD', 
          'META\nBATIDA', 'QTDE\nPG', 'UN\nPG', 'TARIFA', 'TOTAL'
        ]];

        colStyles = {
          0: { cellWidth: 14 },  // DATA
          1: { cellWidth: 7 },   // PROJ
          2: { cellWidth: 72, halign: 'left' },  // SERVIÇO - ocupa todo espaço
          3: { cellWidth: 7 },   // MOD
          4: { cellWidth: 16 },  // CLASSE
          5: { cellWidth: 9 },   // CL CALC
          6: { cellWidth: 13, halign: 'right' },  // PROD
          7: { cellWidth: 7 },   // UN PD
          8: { cellWidth: 11 },  // META_BATIDA
          9: { cellWidth: 11, halign: 'right' }, // QTDE PG
          10: { cellWidth: 7 },  // UN PG
          11: { cellWidth: 13, halign: 'right' }, // TARIFA
          12: { cellWidth: 19, halign: 'right' }  // TOTAL
        };
      } else {
        // MODELO NOVO - completo
        tableData = report.registros.map(reg => [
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
          `R$ ${(typeof reg.tarifa === 'number' ? reg.tarifa : 0).toFixed(2).replace('.', ',')}`,
          `R$ ${(typeof reg.total === 'number' ? reg.total : 0).toFixed(2).replace('.', ',')}`
        ]);

        const totalStyle = { fontStyle: 'bold' };
        tableData.push([
          { content: 'Total Geral', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: report.totalProducao.toFixed(3).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: report.totalQtde.toFixed(2).replace('.', ','), styles: { ...totalStyle, halign: 'right' } },
          { content: '', styles: totalStyle },
          { content: '', styles: totalStyle },
          { content: `R$ ${report.totalGeral.toFixed(2).replace('.', ',')}`, styles: { ...totalStyle, halign: 'right' } }
        ]);

        tableHead = [[
          'DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CL\nCALC', 'PROD.', 'UN\nPD', 
          'META\nGATILHO', 'ARREMATE', 'META\nBATIDA', 'QTDE\nPG', 'UN\nPG', 'TARIFA', 'TOTAL'
        ]];

        colStyles = {
          0: { cellWidth: 14 },  // DATA
          1: { cellWidth: 7 },   // PROJ
          2: { cellWidth: 56, halign: 'left' },  // SERVIÇO - ocupa todo espaço
          3: { cellWidth: 7 },   // MOD
          4: { cellWidth: 15 },  // CLASSE
          5: { cellWidth: 8 },   // CL CALC
          6: { cellWidth: 12, halign: 'right' },  // PROD
          7: { cellWidth: 6 },   // UN PD
          8: { cellWidth: 20 },  // META_GATILHO - CONDICIONADA
          9: { cellWidth: 11 },  // ARREMATE
          10: { cellWidth: 9 },  // META_BATIDA
          11: { cellWidth: 10, halign: 'right' }, // QTDE PG
          12: { cellWidth: 6 },  // UN PG
          13: { cellWidth: 11, halign: 'right' }, // TARIFA
          14: { cellWidth: 14, halign: 'right' }  // TOTAL
        };
      }

      doc.autoTable({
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
        bodyStyles: {
          fillColor: [255, 255, 255]
        },
        alternateRowStyles: {
          fillColor: [245, 250, 255]
        },
        columnStyles: colStyles,
        margin: { left: 2, right: 2 },
        tableWidth: pageWidth - 4
      });

      // Campo de Data e Assinatura
      const finalY = doc.lastAutoTable.finalY + 10;
      
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(50, 50, 50);
      
      // Data
      doc.text('Data: ____/____/________', 15, finalY);
      
      // Assinatura
      doc.text('Assinatura: _____________________________________________', pageWidth / 2 - 20, finalY);

      // Rodapé - só aparece no modelo novo
      if (!modeloAntigo) {
        doc.setFontSize(6);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(80, 80, 80);
        
        const disclaimer = 'O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF; para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente ao desempenho dos colaboradores sob sua gestão.';
        
        const splitText = doc.splitTextToSize(disclaimer, 195);
        
        const footerY = pageHeight - 10;
        doc.text(splitText, pageWidth / 2, footerY, { align: 'center' });
      }
    });

    doc.save(`Premios_${filters.competencias.join('_')}_Todos.pdf`);
  };

  const downloadExcel = (report) => {
    const wb = XLSX.utils.book_new();
    
    const wsData = [
      [`EMPRESA: ${filters.empresa}`],
      [`CNPJ: ${filters.cnpj}`],
      [`RCT: ${filters.rct}`],
      [`COMPETÊNCIA: ${filters.competencias.join(' ')}`],
      [`MATRICULA: ${report.matricula}`],
      [`NOME: ${report.nome.toUpperCase()}`],
      [`CARGO: ${report.cargo}`],
      [`CPF: ${report.cpf}`],
      [],
      ['DATA', 'PROJ.', 'SERVIÇO', 'MOD.', 'CLASSE', 'CLASSE_CALCULO', 'PRODUÇÃO', 'UN_PROD', 'META_GATILHO', 'ARREMATE', 'META_BATIDA', 'QTDE_PGTO', 'UN_PGTO', 'TARIFA', 'TOTAL']
    ];

    report.registros.forEach(reg => {
      wsData.push([
        formatDateBR(reg.data),
        reg.projeto,
        reg.servico,
        reg.mod,
        reg.classe,
        reg.classeCalculo,
        reg.producao,
        reg.unProducao,
        reg.metaGatilho,
        reg.arremate,
        reg.metaBatida,
        reg.qtde,
        reg.unPgto,
        reg.tarifa,
        reg.total
      ]);
    });

    wsData.push([
      'Total Geral', '', '', '', '', '', report.totalProducao, '', '', '', '', report.totalQtde, '', '', report.totalGeral
    ]);

    wsData.push([]);
    wsData.push(['O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF;']);
    wsData.push(['para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente']);
    wsData.push(['ao desempenho dos colaboradores sob sua gestão.']);

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'Relatório');
    XLSX.writeFile(wb, `Premio_${report.nome.replace(/\s/g, '_')}_${filters.competencias.join('_')}.xlsx`);
  };

  const downloadAllExcels = () => {
    reports.forEach((report, index) => {
      setTimeout(() => {
        downloadExcel(report);
      }, index * 300);
    });
  };

  // ============ FUNÇÕES DE CONTABILIDADE ============

  const generateContabilidade = async () => {
    if (!filters.empresa || !filters.cnpj || filters.competencias.length === 0 || !filters.rct || !filters.pagar) {
      alert('Por favor, preencha todos os filtros obrigatórios (Empresa, CNPJ, Competência, RCT e Pagar)');
      return;
    }

    setProcessing(true);
    try {
      const params = new URLSearchParams({
        empresa: filters.empresa,
        cnpj: filters.cnpj,
        rct: filters.rct,
        pagar: filters.pagar
      });

      // Adicionar cada competência selecionada
      filters.competencias.forEach(comp => {
        params.append('competencia', comp);
      });

      if (filters.coordenador) {
        params.append('coordenador', filters.coordenador);
      }

      const response = await fetch(`${API_URL}/api/premio?${params}`);
      if (!response.ok) {
        throw new Error('Erro ao buscar dados');
      }

      const data = await response.json();
      
      // Agrupar por colaborador e somar totais
      const grouped = {};
      data.forEach(reg => {
        const key = reg.CPF_PRIME;
        if (!grouped[key]) {
          grouped[key] = {
            cnpj: reg.CNPJ,
            matricula: reg.MATRICULA,
            cpf: reg.CPF_PRIME,
            cargo: reg.CARGO,
            colaborador: reg.COLABORADOR,
            verba: 325,
            total: 0
          };
        }
        grouped[key].total += reg.TOTAL || 0;
      });

      // Converter para array e ordenar por nome
      const contabData = Object.values(grouped).sort((a, b) => 
        a.colaborador.localeCompare(b.colaborador)
      );

      setContabilidadeData(contabData);
    } catch (error) {
      alert('Erro ao gerar relatório de contabilidade: ' + error.message);
    } finally {
      setProcessing(false);
    }
  };

  const downloadContabilidadeExcel = () => {
    if (contabilidadeData.length === 0) return;

    const wb = XLSX.utils.book_new();
    
    // Calcular total geral
    const totalGeral = contabilidadeData.reduce((sum, row) => sum + row.total, 0);
    
    // Criar planilha vazia
    const ws = {};
    
    // Cabeçalho
    ws['A1'] = { t: 's', v: 'CNPJ' };
    ws['B1'] = { t: 's', v: 'MATRICULA' };
    ws['C1'] = { t: 's', v: 'CPF_PRIME' };
    ws['D1'] = { t: 's', v: 'CARGO' };
    ws['E1'] = { t: 's', v: 'COLABORADOR' };
    ws['F1'] = { t: 's', v: 'VERBA' };
    ws['G1'] = { t: 's', v: 'Soma de TOTAL' };
    
    // Dados - garantir texto nas 3 primeiras colunas
    contabilidadeData.forEach((row, index) => {
      const rowNum = index + 2;
      // CNPJ, MATRICULA, CPF_PRIME como TEXTO (t: 's', z: '@')
      ws[`A${rowNum}`] = { t: 's', v: String(row.cnpj || ''), z: '@' };
      ws[`B${rowNum}`] = { t: 's', v: String(row.matricula || ''), z: '@' };
      ws[`C${rowNum}`] = { t: 's', v: String(row.cpf || ''), z: '@' };
      ws[`D${rowNum}`] = { t: 's', v: row.cargo || '' };
      ws[`E${rowNum}`] = { t: 's', v: row.colaborador || '' };
      ws[`F${rowNum}`] = { t: 'n', v: row.verba };
      ws[`G${rowNum}`] = { t: 'n', v: row.total, z: '"R$" #,##0.00' };
    });
    
    // Linha de total
    const totalRow = contabilidadeData.length + 2;
    ws[`E${totalRow}`] = { t: 's', v: 'TOTAL GERAL' };
    ws[`G${totalRow}`] = { t: 'n', v: totalGeral, z: '"R$" #,##0.00' };
    
    // Definir range da planilha
    ws['!ref'] = `A1:G${totalRow}`;
    
    // Ajustar largura das colunas
    ws['!cols'] = [
      { wch: 20 },  // CNPJ
      { wch: 12 },  // MATRICULA
      { wch: 14 },  // CPF_PRIME
      { wch: 28 },  // CARGO
      { wch: 38 },  // COLABORADOR
      { wch: 8 },   // VERBA
      { wch: 16 }   // Soma de TOTAL
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Contabilidade');
    
    // Nome do arquivo: NomeEmpresa_Competencias_CNPJ.xlsx
    const empresaNome = filters.empresa.replace(/[^a-zA-Z0-9]/g, '_');
    const competenciasStr = filters.competencias.join('_');
    XLSX.writeFile(wb, `${empresaNome}_${competenciasStr}_${filters.cnpj.replace(/[\/\-\.]/g, '')}.xlsx`);
  };

  // Tela de Login
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Database className="w-8 h-8 text-indigo-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">Sistema de Prêmios</h1>
            <p className="text-gray-500 mt-2">Faça login para acessar</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <User className="w-4 h-4 inline mr-2" />
                Usuário
              </label>
              <input
                type="text"
                value={credentials.username}
                onChange={(e) => setCredentials({...credentials, username: e.target.value})}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Digite seu usuário"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Lock className="w-4 h-4 inline mr-2" />
                Senha
              </label>
              <input
                type="password"
                value={credentials.password}
                onChange={(e) => setCredentials({...credentials, password: e.target.value})}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Digite sua senha"
                required
              />
            </div>

            {loginError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loginLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Entrando...
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  Entrar
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-2xl shadow-2xl p-6 md:p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Database className="w-10 h-10 text-indigo-600" />
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800">Sistema de Relatórios</h1>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-gray-600 hover:text-red-600 transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Sair
            </button>
          </div>

          {/* Abas de navegação */}
          <div className="flex border-b border-gray-200 mb-6">
            <button
              onClick={() => setActiveTab('premio')}
              className={`px-6 py-3 font-semibold text-sm transition-colors border-b-2 ${
                activeTab === 'premio' 
                  ? 'border-indigo-600 text-indigo-600 bg-indigo-50' 
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              <FileText className="w-4 h-4 inline mr-2" />
              Geração de Prêmio
            </button>
            <button
              onClick={() => setActiveTab('contabilidade')}
              className={`px-6 py-3 font-semibold text-sm transition-colors border-b-2 ${
                activeTab === 'contabilidade' 
                  ? 'border-green-600 text-green-600 bg-green-50' 
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Download className="w-4 h-4 inline mr-2" />
              Geração para Contabilidade
            </button>
          </div>

          {/* Status da Conexão */}
          <div className="mb-6 p-4 rounded-lg flex items-center justify-between bg-gray-50 border">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${
                apiStatus === 'connected' ? 'bg-green-500' : 
                apiStatus === 'checking' ? 'bg-yellow-500 animate-pulse' : 
                'bg-red-500'
              }`}></div>
              <span className="font-medium text-gray-700">
                {apiStatus === 'connected' ? 'Conectado ao Azure SQL' : 
                 apiStatus === 'checking' ? 'Verificando conexão...' : 
                 'Erro na conexão com o servidor'}
              </span>
            </div>
            <button
              onClick={reloadFilters}
              disabled={loadingFilters}
              className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              <RefreshCw className={`w-4 h-4 ${loadingFilters ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>

          {/* ========== ABA PRÊMIO ========== */}
          {activeTab === 'premio' && (
            <>
              {/* Filtros */}
              <div className="mb-8 p-6 bg-indigo-50 rounded-xl">
                <div className="flex items-center gap-2 mb-4">
                  <Filter className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-xl font-semibold text-gray-800">Filtros Obrigatórios</h2>
                </div>
                
                {loadingFilters ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
                    <span className="ml-3 text-gray-600">Carregando opções de filtros...</span>
                  </div>
                ) : apiStatus === 'error' ? (
                  <div className="text-center py-8 text-red-600">
                    <p>Não foi possível conectar ao servidor.</p>
                    <p className="text-sm mt-2">Verifique se o backend está rodando em {API_URL}</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">EMPRESA</label>
                        <select
                          value={filters.empresa}
                          onChange={(e) => setFilters({...filters, empresa: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="">Selecione a empresa</option>
                      {filterOptions.empresas.map((emp, i) => (
                        <option key={i} value={emp}>{emp}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">CNPJ</label>
                    <select
                      value={filters.cnpj}
                      onChange={(e) => setFilters({...filters, cnpj: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="">Selecione o CNPJ</option>
                      {filterOptions.cnpjs.map((cnpj, i) => (
                        <option key={i} value={cnpj}>{cnpj}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">RCT</label>
                    <select
                      value={filters.rct}
                      onChange={(e) => setFilters({...filters, rct: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="">Selecione RCT</option>
                      {filterOptions.rcts.map((rct, i) => (
                        <option key={i} value={rct}>{rct}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      COMPETÊNCIA {filters.competencias.length > 0 && `(${filters.competencias.length})`}
                    </label>
                    <CompetenciaDropdown focusColor="indigo" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">PAGAR</label>
                    <select
                      value={filters.pagar}
                      onChange={(e) => setFilters({...filters, pagar: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="">Selecione tipo pagamento</option>
                      {filterOptions.pagars.map((pagar, i) => (
                        <option key={i} value={pagar}>{pagar}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">COORDENADOR (opcional)</label>
                    <select
                      value={filters.coordenador}
                      onChange={(e) => setFilters({...filters, coordenador: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="">Todos os coordenadores</option>
                      {filterOptions.coordenadores.map((coord, i) => (
                        <option key={i} value={coord}>{coord}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Toggle Modelo Antigo/Novo */}
                <div className="mt-4 flex items-center gap-3">
                  <label className="flex items-center cursor-pointer">
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={modeloAntigo}
                        onChange={(e) => setModeloAntigo(e.target.checked)}
                        className="sr-only"
                      />
                      <div className={`block w-14 h-8 rounded-full transition-colors ${modeloAntigo ? 'bg-orange-500' : 'bg-indigo-600'}`}></div>
                      <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${modeloAntigo ? 'translate-x-6' : ''}`}></div>
                    </div>
                    <span className="ml-3 text-sm font-medium text-gray-700">
                      {modeloAntigo ? 'Modelo Antigo (sem Arremate e Meta Gatilho)' : 'Modelo Novo (completo)'}
                    </span>
                  </label>
                </div>

                <button
                  onClick={generateReports}
                  disabled={processing || apiStatus !== 'connected'}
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
              </>
            )}
          </div>

          {reports.length > 0 && (
            <div className="mt-8">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
                <h2 className="text-xl font-semibold text-gray-800">
                  {reports.length} Relatório{reports.length > 1 ? 's' : ''} Gerado{reports.length > 1 ? 's' : ''}
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={downloadAllPDFs}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-red-700 transition flex items-center gap-2"
                  >
                    <FileText className="w-5 h-5" />
                    Baixar Todos (PDF)
                  </button>
                  <button
                    onClick={downloadAllExcels}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition flex items-center gap-2"
                  >
                    <Download className="w-5 h-5" />
                    Baixar Todos (Excel)
                  </button>
                </div>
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
                        className="flex-1 bg-gray-600 text-white px-3 py-2 rounded-lg font-medium hover:bg-gray-700 transition flex items-center justify-center gap-1"
                      >
                        <Eye className="w-4 h-4" />
                        Ver
                      </button>
                      <button
                        onClick={() => downloadPDF(report)}
                        className="flex-1 bg-red-600 text-white px-3 py-2 rounded-lg font-medium hover:bg-red-700 transition flex items-center justify-center gap-1"
                      >
                        <FileText className="w-4 h-4" />
                        PDF
                      </button>
                      <button
                        onClick={() => downloadExcel(report)}
                        className="flex-1 bg-green-600 text-white px-3 py-2 rounded-lg font-medium hover:bg-green-700 transition flex items-center justify-center gap-1"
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
                  <button onClick={() => setPreviewReport(null)} className="text-gray-500 hover:text-gray-700 text-2xl">
                    ✕
                  </button>
                </div>
                
                <div className="bg-gray-100 p-4 rounded-lg mb-4 text-sm">
                  <p><strong>Empresa:</strong> {filters.empresa}</p>
                  <p><strong>CNPJ:</strong> {filters.cnpj}</p>
                  <p><strong>Competência:</strong> {filters.competencias.join(' ')}</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-200">
                      <tr>
                        <th className="p-1 text-center">DATA</th>
                        <th className="p-1 text-center">PROJ.</th>
                        <th className="p-1 text-left">SERVIÇO</th>
                        <th className="p-1 text-center">MOD.</th>
                        <th className="p-1 text-center">CLASSE</th>
                        <th className="p-1 text-center">CL CALC</th>
                        <th className="p-1 text-right">PROD.</th>
                        <th className="p-1 text-center">UN PD</th>
                        {!modeloAntigo && <th className="p-1 text-center">META GATILHO</th>}
                        {!modeloAntigo && <th className="p-1 text-center">ARREMATE</th>}
                        <th className="p-1 text-center">META BATIDA</th>
                        <th className="p-1 text-right">QTDE PG</th>
                        <th className="p-1 text-center">UN PG</th>
                        <th className="p-1 text-right">TARIFA</th>
                        <th className="p-1 text-right">TOTAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewReport.registros.map((reg, i) => {
                        const getMetaGatilhoPreview = () => {
                          const classe = (reg.classeCalculo || '').toUpperCase();
                          if (classe === 'SP' || classe === 'LD') {
                            return 'CONDICIONADA';
                          }
                          return typeof reg.metaGatilho === 'number' ? reg.metaGatilho.toFixed(2).replace('.', ',') : '0,00';
                        };
                        return (
                          <tr key={i} className="border-b hover:bg-gray-50">
                            <td className="p-1 text-center">{formatDateBR(reg.data)}</td>
                            <td className="p-1 text-center">{reg.projeto}</td>
                            <td className="p-1 text-left">{reg.servico}</td>
                            <td className="p-1 text-center">{reg.mod}</td>
                            <td className="p-1 text-center">{reg.classe}</td>
                            <td className="p-1 text-center">{reg.classeCalculo}</td>
                            <td className="p-1 text-right">{typeof reg.producao === 'number' ? reg.producao.toFixed(3).replace('.', ',') : '0,000'}</td>
                            <td className="p-1 text-center">{reg.unProducao}</td>
                            {!modeloAntigo && <td className="p-1 text-center">{getMetaGatilhoPreview()}</td>}
                            {!modeloAntigo && <td className="p-1 text-center">{reg.arremate || ''}</td>}
                            <td className="p-1 text-center">{reg.metaBatida}</td>
                            <td className="p-1 text-right">{typeof reg.qtde === 'number' ? reg.qtde.toFixed(2).replace('.', ',') : '0,00'}</td>
                            <td className="p-1 text-center">{reg.unPgto}</td>
                            <td className="p-1 text-right">R$ {(typeof reg.tarifa === 'number' ? reg.tarifa : 0).toFixed(2).replace('.', ',')}</td>
                            <td className="p-1 text-right">R$ {(typeof reg.total === 'number' ? reg.total : 0).toFixed(2).replace('.', ',')}</td>
                          </tr>
                        );
                      })}
                      <tr className="font-bold border-t-2 border-gray-400">
                        <td colSpan={modeloAntigo ? 6 : 6} className="p-1">Total Geral</td>
                        <td className="p-1 text-right">{previewReport.totalProducao?.toFixed(3).replace('.', ',') || '0,000'}</td>
                        <td className="p-1"></td>
                        {!modeloAntigo && <td className="p-1"></td>}
                        {!modeloAntigo && <td className="p-1"></td>}
                        <td className="p-1"></td>
                        <td className="p-1 text-right">{previewReport.totalQtde?.toFixed(2).replace('.', ',') || '0,00'}</td>
                        <td className="p-1"></td>
                        <td className="p-1"></td>
                        <td className="p-1 text-right">R$ {previewReport.totalGeral?.toFixed(2).replace('.', ',') || '0,00'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 p-4 bg-yellow-50 rounded-lg text-xs text-gray-700 italic">
                  O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF; 
                  para as classes de liderança (LD) e supervisão (SP), o prêmio está condicionado exclusivamente 
                  ao desempenho dos colaboradores sob sua gestão.
                </div>

                <div className="mt-4 flex gap-2 justify-end">
                  <button
                    onClick={() => downloadPDF(previewReport)}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-red-700 transition flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    Baixar PDF
                  </button>
                  <button
                    onClick={() => downloadExcel(previewReport)}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-green-700 transition flex items-center gap-2"
                  >
                    <FileDown className="w-4 h-4" />
                    Baixar Excel
                  </button>
                </div>
              </div>
            </div>
          )}
            </>
          )}

          {/* ========== ABA CONTABILIDADE ========== */}
          {activeTab === 'contabilidade' && (
            <>
              {/* Filtros Contabilidade */}
              <div className="mb-8 p-6 bg-green-50 rounded-xl">
                <div className="flex items-center gap-2 mb-4">
                  <Filter className="w-5 h-5 text-green-600" />
                  <h2 className="text-xl font-semibold text-gray-800">Filtros - Contabilidade</h2>
                </div>
                
                {loadingFilters ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-green-600" />
                    <span className="ml-3 text-gray-600">Carregando opções de filtros...</span>
                  </div>
                ) : apiStatus === 'error' ? (
                  <div className="text-center py-8 text-red-600">
                    <p>Não foi possível conectar ao servidor.</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">EMPRESA</label>
                        <select
                          value={filters.empresa}
                          onChange={(e) => setFilters({...filters, empresa: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                        >
                          <option value="">Selecione</option>
                          {filterOptions.empresas.map((emp, i) => (
                            <option key={i} value={emp}>{emp}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">CNPJ</label>
                        <select
                          value={filters.cnpj}
                          onChange={(e) => setFilters({...filters, cnpj: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                        >
                          <option value="">Selecione</option>
                          {filterOptions.cnpjs.map((cnpj, i) => (
                            <option key={i} value={cnpj}>{cnpj}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          COMPETÊNCIA {filters.competencias.length > 0 && `(${filters.competencias.length})`}
                        </label>
                        <CompetenciaDropdown focusColor="green" />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">RCT</label>
                        <select
                          value={filters.rct}
                          onChange={(e) => setFilters({...filters, rct: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                        >
                          <option value="">Selecione</option>
                          {filterOptions.rcts.map((rct, i) => (
                            <option key={i} value={rct}>{rct}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">PAGAR NA FOLHA</label>
                        <select
                          value={filters.pagar}
                          onChange={(e) => setFilters({...filters, pagar: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                        >
                          <option value="">Selecione</option>
                          {filterOptions.pagars.map((pagar, i) => (
                            <option key={i} value={pagar}>{pagar}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Filtro Coordenador - linha separada */}
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">COORDENADOR (opcional)</label>
                        <select
                          value={filters.coordenador}
                          onChange={(e) => setFilters({...filters, coordenador: e.target.value})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                        >
                          <option value="">Todos os coordenadores</option>
                          {filterOptions.coordenadores.map((coord, i) => (
                            <option key={i} value={coord}>{coord}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      onClick={generateContabilidade}
                      disabled={processing || apiStatus !== 'connected'}
                      className="mt-6 w-full bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {processing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Gerando Relatório...
                        </>
                      ) : (
                        <>
                          <FileDown className="w-5 h-5" />
                          Gerar Relatório para Contabilidade
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>

              {/* Resultados Contabilidade */}
              {contabilidadeData.length > 0 && (
                <div className="mt-8">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
                    <h2 className="text-xl font-semibold text-gray-800">
                      {contabilidadeData.length} Colaborador{contabilidadeData.length > 1 ? 'es' : ''} Encontrado{contabilidadeData.length > 1 ? 's' : ''}
                    </h2>
                    <button
                      onClick={downloadContabilidadeExcel}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition flex items-center gap-2"
                    >
                      <Download className="w-5 h-5" />
                      Baixar Excel
                    </button>
                  </div>

                  <div className="overflow-x-auto bg-white rounded-lg border">
                    <table className="w-full text-sm">
                      <thead className="bg-green-100">
                        <tr>
                          <th className="p-2 text-left font-semibold">CNPJ</th>
                          <th className="p-2 text-center font-semibold">MATRÍCULA</th>
                          <th className="p-2 text-center font-semibold">CPF_PRIME</th>
                          <th className="p-2 text-left font-semibold">CARGO</th>
                          <th className="p-2 text-left font-semibold">COLABORADOR</th>
                          <th className="p-2 text-center font-semibold">VERBA</th>
                          <th className="p-2 text-right font-semibold">Soma de TOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contabilidadeData.map((row, i) => (
                          <tr key={i} className="border-b hover:bg-gray-50">
                            <td className="p-2">{row.cnpj}</td>
                            <td className="p-2 text-center">{row.matricula}</td>
                            <td className="p-2 text-center">{row.cpf}</td>
                            <td className="p-2">{row.cargo}</td>
                            <td className="p-2">{row.colaborador}</td>
                            <td className="p-2 text-center">{row.verba}</td>
                            <td className="p-2 text-right">R$ {row.total.toFixed(2).replace('.', ',')}</td>
                          </tr>
                        ))}
                        <tr className="font-bold bg-green-50 border-t-2 border-green-300">
                          <td colSpan="6" className="p-2">TOTAL GERAL</td>
                          <td className="p-2 text-right">
                            R$ {contabilidadeData.reduce((sum, row) => sum + row.total, 0).toFixed(2).replace('.', ',')}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        
        <p className="text-center text-gray-500 text-sm mt-4">
          Sistema de Geração de Relatórios de Prêmio de Produtividade - Conectado ao Azure SQL
        </p>
      </div>
    </div>
  );
}
