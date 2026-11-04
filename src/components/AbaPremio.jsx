// Aba do prêmio: escolhe a regional, gera os relatórios por colaborador e baixa PDF/Excel.
import React, { useMemo, useState } from 'react';
import { Eye, FileDown, FileSpreadsheet, FileText, Search, X } from 'lucide-react';
import { api, paramsDosFiltros } from '../lib/api';
import { brl, brlTarifa, formatDateBR, inteiro, num, semAcento } from '../lib/formato';
import { filtrosCompletos, REGIONAIS } from '../lib/filtros';
import { baixarExcelColaborador, baixarExcelTodos, baixarPdf, montarRelatorios, nomePdf } from '../lib/relatorios';
import { Filtros } from './Filtros';
import { Botao, Cartao, Numero } from './ui';

export function AbaPremio({ combos, filtros, setFiltros, avisar }) {
  const [regional, setRegional] = useState('1');
  const [relatorios, setRelatorios] = useState([]);
  const [gerados, setGerados] = useState(null); // filtros usados na última geração
  const [busca, setBusca] = useState('');
  const [previa, setPrevia] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [baixando, setBaixando] = useState('');

  const info = REGIONAIS[regional];
  const ctx = gerados && { empresa: gerados.empresa, cnpj: gerados.cnpj, competencias: gerados.competencias, regional: gerados.textoPdf };

  const visiveis = useMemo(() => {
    const b = semAcento(busca);
    if (!b) return relatorios;
    const dig = b.replace(/\D/g, '');
    return relatorios.filter((r) => semAcento(r.nome).includes(b) || semAcento(r.cargo).includes(b) || (dig && (r.cpf.replace(/\D/g, '').includes(dig) || r.matricula.includes(dig))));
  }, [relatorios, busca]);

  function trocarRegional(v) {
    if (v === regional) return;
    setRegional(v);
    setRelatorios([]); // relatórios gerados eram da outra regional
    setGerados(null);
    setPrevia(null);
  }

  async function gerar() {
    if (!filtrosCompletos(filtros)) return avisar('erro', 'Preencha competência, empresa, CNPJ, RCT e pagar (ou clique numa linha do resumo).');
    setGerando(true);
    try {
      const linhas = await api('/api/premio', { params: paramsDosFiltros(filtros, { coordenador: info.coordenador }) });
      const rel = montarRelatorios(linhas);
      setRelatorios(rel);
      setGerados({ ...filtros, textoPdf: info.textoPdf, rotulo: info.rotulo });
      setBusca('');
      if (rel.length === 0) avisar('info', `Nenhum registro da ${info.rotulo} com esses filtros.`);
    } catch (e) {
      avisar('erro', e.message);
    } finally {
      setGerando(false);
    }
  }

  // Envolve os downloads: mostra quem está baixando e transforma falha em aviso.
  const baixar = (chave, fn) => async () => {
    setBaixando(chave);
    try { await fn(); } catch (e) { avisar('erro', `Não foi possível gerar o arquivo: ${e.message}`); } finally { setBaixando(''); }
  };
  const sufixo = gerados ? gerados.competencias.join('_').replace(/\//g, '-') : '';
  const pdfTodos = baixar('pdf-todos', () => baixarPdf(visiveis, ctx, `Premios_${gerados.textoPdf}_${sufixo}_${visiveis.length === relatorios.length ? 'Todos' : 'Filtrados'}.pdf`));
  const excelTodos = baixar('excel-todos', () => baixarExcelTodos(visiveis, gerados, gerados.rotulo));
  const pdfUm = (r) => baixar(`pdf-${r.cpf}`, () => baixarPdf([r], ctx, nomePdf(r, gerados)));
  const excelUm = (r) => baixar(`excel-${r.cpf}`, () => baixarExcelColaborador(r, gerados));

  const totalVisivel = visiveis.reduce((s, r) => s + r.totalGeral, 0);

  return (
    <div className="space-y-5">
      <Cartao titulo="Regional">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Regional">
          {Object.entries(REGIONAIS).map(([v, r]) => {
            const sel = regional === v;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => trocarRegional(v)}
                className={`rounded-xl border-2 px-5 py-3.5 text-left transition ${sel ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400'}`}
              >
                <span className="block text-base font-bold">{r.rotulo}</span>
                <span className={`mt-0.5 block text-xs ${sel ? 'text-emerald-100' : 'text-slate-500'}`}>{r.modelo}</span>
              </button>
            );
          })}
        </div>
      </Cartao>

      <Cartao titulo="Filtros">
        <Filtros combos={combos} filtros={filtros} setFiltros={setFiltros} coordenador={info.coordenador} />
        <Botao className="mt-5 w-full py-2.5" icone={FileDown} carregando={gerando} onClick={gerar}>
          {gerando ? 'Gerando relatórios…' : `Gerar relatórios da ${info.rotulo}`}
        </Botao>
      </Cartao>

      {relatorios.length > 0 && (
        <Cartao
          titulo={`Relatórios — ${gerados.rotulo} · ${gerados.empresa} · ${gerados.competencias.join(', ')}`}
          acoes={<>
            <Botao variante="pdf" icone={FileText} carregando={baixando === 'pdf-todos'} onClick={pdfTodos} disabled={!visiveis.length}>PDF {busca ? 'dos filtrados' : 'de todos'}</Botao>
            <Botao variante="excel" icone={FileSpreadsheet} carregando={baixando === 'excel-todos'} onClick={excelTodos} disabled={!visiveis.length}>Excel {busca ? 'dos filtrados' : 'de todos'}</Botao>
          </>}
        >
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero rotulo="Colaboradores" valor={inteiro(relatorios.length)} />
            <Numero rotulo="RCT / Pagar" valor={`${gerados.rct} · ${gerados.pagar}`} />
            <Numero rotulo="CNPJ" valor={gerados.cnpj} />
            <Numero rotulo="Total" valor={brl(relatorios.reduce((s, r) => s + r.totalGeral, 0))} destaque />
          </div>

          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, CPF, matrícula ou cargo"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-9 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {busca && <button type="button" onClick={() => setBusca('')} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"><X className="h-4 w-4" /></button>}
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Matrícula</th>
                  <th className="px-3 py-2 text-left font-semibold">Colaborador</th>
                  <th className="px-3 py-2 text-left font-semibold">Cargo</th>
                  <th className="px-3 py-2 text-center font-semibold">Classe</th>
                  <th className="px-3 py-2 text-right font-semibold">Total</th>
                  <th className="px-3 py-2 text-right font-semibold"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((r) => (
                  <tr key={r.cpf} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 tabular-nums text-slate-600">{r.matricula}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-800">{r.nome}</div>
                      <div className="text-xs tabular-nums text-slate-500">{r.cpf}</div>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{r.cargo}</td>
                    <td className="px-3 py-2 text-center text-xs font-semibold text-slate-600">{r.classes.join(' ')}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">{brl(r.totalGeral)}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1.5">
                        <Botao variante="secundario" className="px-2.5 py-1.5" icone={Eye} onClick={() => setPrevia(r)}>Ver</Botao>
                        <Botao variante="pdf" className="px-2.5 py-1.5" icone={FileText} carregando={baixando === `pdf-${r.cpf}`} onClick={pdfUm(r)}>PDF</Botao>
                        <Botao variante="excel" className="px-2.5 py-1.5" icone={FileSpreadsheet} carregando={baixando === `excel-${r.cpf}`} onClick={excelUm(r)}>Excel</Botao>
                      </div>
                    </td>
                  </tr>
                ))}
                {visiveis.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Ninguém encontrado com “{busca}”.</td></tr>
                )}
              </tbody>
              {visiveis.length > 0 && (
                <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                  <tr>
                    <td className="px-3 py-2" colSpan={4}>{busca ? `${visiveis.length} de ${relatorios.length} colaboradores` : 'Total geral'}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{brl(totalVisivel)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </Cartao>
      )}

      {previa && (
        <Previa r={previa} filtros={gerados} aoFechar={() => setPrevia(null)} pdf={pdfUm(previa)} excel={excelUm(previa)} baixando={baixando} />
      )}
    </div>
  );
}

const metaGatilho = (g) => (['SP', 'LD'].includes(g.classeCalculo.toUpperCase()) ? 'CONDICIONADA' : num(g.metaGatilho));

function Previa({ r, filtros, aoFechar, pdf, excel, baixando }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={aoFechar}>
      <div role="dialog" aria-modal="true" aria-label={`Prévia de ${r.nome}`} className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-800">{r.nome.toUpperCase()}</h3>
            <p className="text-sm text-slate-500">CPF {r.cpf} · Matrícula {r.matricula} · {r.cargo}</p>
            <p className="text-sm text-slate-500">{filtros.empresa} · {filtros.cnpj} · Competência {filtros.competencias.join(' ')} · Regional {filtros.textoPdf}</p>
          </div>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-auto px-6 py-4">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-600">
              <tr>
                {['Data', 'Proj.', 'Serviço', 'Mod.', 'Classe', 'Cl calc', 'Prod.', 'Un pd', 'Meta gatilho', 'Arremate', 'Meta batida', 'Qtde pg', 'Un pg', 'Tarifa', 'Total'].map((h, i) => (
                  <th key={h} className={`p-1.5 font-semibold ${i === 2 ? 'text-left' : [6, 11, 13, 14].includes(i) ? 'text-right' : 'text-center'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.registros.map((g) => (
                <tr key={g.chave} className="border-b border-slate-100 tabular-nums">
                  <td className="p-1.5 text-center">{formatDateBR(g.data)}</td>
                  <td className="p-1.5 text-center">{g.projeto}</td>
                  <td className="p-1.5">{g.servico}</td>
                  <td className="p-1.5 text-center">{g.mod}</td>
                  <td className="p-1.5 text-center">{g.classe}</td>
                  <td className="p-1.5 text-center">{g.classeCalculo}</td>
                  <td className="p-1.5 text-right">{num(g.producao, 3)}</td>
                  <td className="p-1.5 text-center">{g.unProducao}</td>
                  <td className="p-1.5 text-center">{metaGatilho(g)}</td>
                  <td className="p-1.5 text-center">{g.arremate}</td>
                  <td className="p-1.5 text-center">{g.metaBatida}</td>
                  <td className="p-1.5 text-right">{num(g.qtde)}</td>
                  <td className="p-1.5 text-center">{g.unPgto}</td>
                  <td className="p-1.5 text-right">{brlTarifa(g.tarifa)}</td>
                  <td className="p-1.5 text-right">{brl(g.total)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-slate-300 font-bold tabular-nums">
                <td className="p-1.5" colSpan={6}>Total geral</td>
                <td className="p-1.5 text-right">{num(r.totalProducao, 3)}</td>
                <td colSpan={4} />
                <td className="p-1.5 text-right">{num(r.totalQtde)}</td>
                <td colSpan={2} />
                <td className="p-1.5 text-right">{brl(r.totalGeral)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs italic text-slate-600">
            O pagamento do prêmio de produtividade ocorre mediante o cumprimento da meta gatilho da classe TF; para as classes de liderança (LD) e
            supervisão (SP), o prêmio está condicionado exclusivamente ao desempenho dos colaboradores sob sua gestão.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-3">
          <Botao variante="pdf" icone={FileText} carregando={baixando === `pdf-${r.cpf}`} onClick={pdf}>Baixar PDF</Botao>
          <Botao variante="excel" icone={FileSpreadsheet} carregando={baixando === `excel-${r.cpf}`} onClick={excel}>Baixar Excel</Botao>
        </div>
      </div>
    </div>
  );
}
