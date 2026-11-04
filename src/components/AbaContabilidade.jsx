// Aba da contabilidade: soma por colaborador (feita no banco) e a planilha no layout que a contabilidade importa.
import React, { useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { api, paramsDosFiltros } from '../lib/api';
import { brl, inteiro } from '../lib/formato';
import { filtrosCompletos } from '../lib/filtros';
import { baixarExcelContabilidade } from '../lib/relatorios';
import { Filtros } from './Filtros';
import { Botao, Cartao, Numero } from './ui';

export function AbaContabilidade({ combos, filtros, setFiltros, avisar }) {
  const [linhas, setLinhas] = useState([]);
  const [gerados, setGerados] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [baixando, setBaixando] = useState(false);

  async function gerar() {
    if (!filtrosCompletos(filtros)) return avisar('erro', 'Preencha competência, empresa, CNPJ, RCT e pagar (ou clique numa linha do resumo).');
    setGerando(true);
    try {
      const dados = await api('/api/contabilidade', { params: paramsDosFiltros(filtros, { coordenador: filtros.coordenador }) });
      setLinhas(dados);
      setGerados({ ...filtros });
      if (dados.length === 0) avisar('info', 'Nenhum registro com esses filtros.');
    } catch (e) {
      avisar('erro', e.message);
    } finally {
      setGerando(false);
    }
  }

  async function baixar() {
    setBaixando(true);
    try { await baixarExcelContabilidade(linhas, gerados); } catch (e) { avisar('erro', `Não foi possível gerar a planilha: ${e.message}`); } finally { setBaixando(false); }
  }

  const total = linhas.reduce((s, r) => s + r.TOTAL, 0);

  return (
    <div className="space-y-5">
      <Cartao titulo="Filtros da contabilidade">
        <Filtros combos={combos} filtros={filtros} setFiltros={setFiltros} escolheCoordenador />
        <Botao className="mt-5 w-full py-2.5" icone={FileDown} carregando={gerando} onClick={gerar}>
          {gerando ? 'Somando…' : 'Gerar relatório da contabilidade'}
        </Botao>
      </Cartao>

      {linhas.length > 0 && (
        <Cartao
          titulo={`Contabilidade — ${gerados.empresa} · ${gerados.competencias.join(', ')}${gerados.coordenador ? ` · ${gerados.coordenador}` : ''}`}
          acoes={<Botao variante="excel" icone={FileSpreadsheet} carregando={baixando} onClick={baixar}>Baixar Excel</Botao>}
        >
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero rotulo="Colaboradores" valor={inteiro(linhas.length)} />
            <Numero rotulo="RCT / Pagar" valor={`${gerados.rct} · ${gerados.pagar}`} />
            <Numero rotulo="CNPJ" valor={gerados.cnpj} />
            <Numero rotulo="Total" valor={brl(total)} destaque />
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">CNPJ</th>
                  <th className="px-3 py-2 text-left font-semibold">Matrícula</th>
                  <th className="px-3 py-2 text-left font-semibold">CPF</th>
                  <th className="px-3 py-2 text-left font-semibold">Cargo</th>
                  <th className="px-3 py-2 text-left font-semibold">Colaborador</th>
                  <th className="px-3 py-2 text-center font-semibold">Verba</th>
                  <th className="px-3 py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((r) => (
                  <tr key={r.CPF_PRIME} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-600">{r.CNPJ}</td>
                    <td className="px-3 py-2 tabular-nums">{r.MATRICULA}</td>
                    <td className="px-3 py-2 tabular-nums">{r.CPF_PRIME}</td>
                    <td className="px-3 py-2 text-slate-600">{r.CARGO}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800">{r.COLABORADOR}</td>
                    <td className="px-3 py-2 text-center">{r.VERBA}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{brl(r.TOTAL)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                <tr>
                  <td className="px-3 py-2" colSpan={6}>Total geral</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{brl(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Cartao>
      )}
    </div>
  );
}
