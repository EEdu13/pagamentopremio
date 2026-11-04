// Peças de tela reaproveitadas pelas abas (sem alert/confirm do navegador: avisos são na própria página).
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, Loader2, X } from 'lucide-react';

export function Botao({ variante = 'primario', carregando, icone: Icone, children, className = '', ...props }) {
  const estilos = {
    primario: 'bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-slate-300',
    secundario: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 disabled:text-slate-400',
    pdf: 'bg-white text-red-700 border border-red-200 hover:bg-red-50 disabled:text-slate-400',
    excel: 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50 disabled:text-slate-400',
    fantasma: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100',
  };
  return (
    <button
      type="button"
      disabled={carregando || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed ${estilos[variante]} ${className}`}
      {...props}
    >
      {carregando ? <Loader2 className="h-4 w-4 animate-spin" /> : Icone && <Icone className="h-4 w-4" />}
      {children}
    </button>
  );
}

export function Campo({ rotulo, children, dica }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-slate-400">{dica}</span>}
    </label>
  );
}

export function Selecao({ valor, aoMudar, opcoes, vazio = 'Selecione', disabled }) {
  const lista = valor && !opcoes.includes(valor) ? [valor, ...opcoes] : opcoes;
  return (
    <select
      value={valor}
      onChange={(e) => aoMudar(e.target.value)}
      disabled={disabled}
      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-600"
    >
      <option value="">{vazio}</option>
      {lista.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

// Competências com várias escolhas (lista com caixas de marcar)
export function SelecaoCompetencias({ valor, aoMudar, opcoes }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, []);
  const alternar = (c) => aoMudar(valor.includes(c) ? valor.filter((x) => x !== c) : [...valor, c].sort().reverse());
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
      >
        <span className={valor.length ? 'text-slate-800' : 'text-slate-400'}>
          {valor.length === 0 ? 'Selecione' : valor.length <= 2 ? valor.join(', ') : `${valor.length} competências`}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${aberto ? 'rotate-180' : ''}`} />
      </button>
      {aberto && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="flex gap-2 border-b border-slate-100 bg-slate-50 p-2">
            <button type="button" className="rounded px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" onClick={() => aoMudar([...opcoes])}>Todas</button>
            <button type="button" className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100" onClick={() => aoMudar([])}>Limpar</button>
          </div>
          <div className="max-h-60 overflow-y-auto py-1">
            {opcoes.map((c) => (
              <label key={c} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" checked={valor.includes(c)} onChange={() => alternar(c)} className="h-4 w-4 rounded border-slate-300 accent-emerald-700" />
                {c}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Aviso({ aviso, aoFechar }) {
  if (!aviso) return null;
  const tipos = {
    erro: ['border-red-200 bg-red-50 text-red-800', AlertTriangle],
    ok: ['border-emerald-200 bg-emerald-50 text-emerald-800', CheckCircle2],
    info: ['border-sky-200 bg-sky-50 text-sky-800', Info],
  };
  const [cor, Icone] = tipos[aviso.tipo] || tipos.info;
  return (
    <div role="alert" className={`mb-4 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${cor}`}>
      <Icone className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{aviso.texto}</span>
      <button type="button" onClick={aoFechar} aria-label="Fechar aviso" className="opacity-60 hover:opacity-100"><X className="h-4 w-4" /></button>
    </div>
  );
}

export function Cartao({ titulo, acoes, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(titulo || acoes) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">{titulo}</h2>
          {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Numero({ rotulo, valor, destaque }) {
  return (
    <div className={`rounded-lg border px-4 py-3 ${destaque ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</div>
      <div className={`mt-0.5 text-lg font-bold tabular-nums ${destaque ? 'text-emerald-800' : 'text-slate-800'}`}>{valor}</div>
    </div>
  );
}
