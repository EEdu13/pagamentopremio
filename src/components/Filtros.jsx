// Filtros obrigatórios + resumo do que existe na competência (clicar numa linha preenche tudo).
import React from 'react';
import { brl, inteiro } from '../lib/formato';
import { comEmpresa, opcoes, resumo } from '../lib/filtros';
import { Campo, Selecao, SelecaoCompetencias } from './ui';

export function Filtros({ combos, filtros, setFiltros, coordenador, escolheCoordenador }) {
  const coord = coordenador || filtros.coordenador;
  const o = opcoes(combos, filtros, coord);
  const linhasResumo = filtros.competencias.length ? resumo(o.base) : [];
  const muda = (campo) => (v) => setFiltros({ ...filtros, [campo]: v });
  const ativo = (r) => r.empresa === filtros.empresa && r.cnpj === filtros.cnpj && r.rct === filtros.rct && r.pagar === filtros.pagar;

  return (
    <>
      <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${escolheCoordenador ? 'lg:grid-cols-6' : 'lg:grid-cols-5'}`}>
        <Campo rotulo={`Competência${filtros.competencias.length > 1 ? ` (${filtros.competencias.length})` : ''}`}>
          <SelecaoCompetencias valor={filtros.competencias} aoMudar={muda('competencias')} opcoes={o.competencias} />
        </Campo>
        {escolheCoordenador && (
          <Campo rotulo="Coordenador">
            <Selecao valor={filtros.coordenador} aoMudar={muda('coordenador')} opcoes={o.coordenadores} vazio="Todos" />
          </Campo>
        )}
        <Campo rotulo="Empresa">
          <Selecao valor={filtros.empresa} aoMudar={(v) => setFiltros(comEmpresa(filtros, combos, v, coord))} opcoes={o.empresas} />
        </Campo>
        <Campo rotulo="CNPJ">
          <Selecao valor={filtros.cnpj} aoMudar={muda('cnpj')} opcoes={o.cnpjs} disabled={!!filtros.empresa && o.cnpjs.length === 1 && filtros.cnpj === o.cnpjs[0]} />
        </Campo>
        <Campo rotulo="RCT (rescisão)">
          <Selecao valor={filtros.rct} aoMudar={muda('rct')} opcoes={o.rcts} />
        </Campo>
        <Campo rotulo="Pagar">
          <Selecao valor={filtros.pagar} aoMudar={muda('pagar')} opcoes={o.pagars} />
        </Campo>
      </div>

      {linhasResumo.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            O que tem nesta competência — clique numa linha para preencher os filtros
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Empresa</th>
                  <th className="px-3 py-2 text-left font-semibold">CNPJ</th>
                  <th className="px-3 py-2 text-center font-semibold">RCT</th>
                  <th className="px-3 py-2 text-left font-semibold">Pagar</th>
                  <th className="px-3 py-2 text-right font-semibold">Pessoas</th>
                  <th className="px-3 py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {linhasResumo.map((r) => (
                  <tr
                    key={[r.empresa, r.cnpj, r.rct, r.pagar].join('|')}
                    onClick={() => setFiltros({ ...filtros, empresa: r.empresa, cnpj: r.cnpj, rct: r.rct, pagar: r.pagar })}
                    className={`cursor-pointer border-t border-slate-100 ${ativo(r) ? 'bg-emerald-50 font-semibold text-emerald-900' : 'hover:bg-slate-50'}`}
                  >
                    <td className="px-3 py-2">{r.empresa}</td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-600">{r.cnpj}</td>
                    <td className="px-3 py-2 text-center">{r.rct}</td>
                    <td className="px-3 py-2">{r.pagar}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{inteiro(r.pessoas)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{brl(r.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                <tr>
                  <td className="px-3 py-2" colSpan={5}>Total da seleção</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{brl(linhasResumo.reduce((s, r) => s + r.total, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
