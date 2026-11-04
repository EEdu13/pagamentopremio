// SITEPREMIO — demonstrativos de prêmio (PDF/Excel) e planilha da contabilidade, lidos da dbo.PREMIO_PAGAMENTO.
// Login pelo IAM; cada aba aparece conforme a permissão (premio.acesso / premio.contabilidade).
import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, FileText, Loader2, LogOut, RefreshCw } from 'lucide-react';
import { api } from './lib/api';
import { useAuth } from './lib/auth';
import { FILTROS_VAZIOS } from './lib/filtros';
import { AbaContabilidade } from './components/AbaContabilidade';
import { AbaPremio } from './components/AbaPremio';
import { Login, PrimeiroAcesso } from './components/Login';
import { Aviso, Botao } from './components/ui';
const logoLarsil = '/logo_larsil.png'; // public/ (versão reduzida)

export default function App() {
  const { usuario, carregando, senhaProvisoria } = useAuth();
  if (carregando) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100"><Loader2 className="h-8 w-8 animate-spin text-emerald-700" /></div>;
  }
  if (!usuario) return <Login />;
  if (senhaProvisoria) return <PrimeiroAcesso />;
  return <Sistema />;
}

function Sistema() {
  const { usuario, sair } = useAuth();
  const abas = [
    usuario.premio && { id: 'premio', rotulo: 'Demonstrativos de prêmio', icone: FileText },
    usuario.contabilidade && { id: 'contabilidade', rotulo: 'Contabilidade', icone: Calculator },
  ].filter(Boolean);
  const [aba, setAba] = useState(abas[0].id);
  const [combos, setCombos] = useState(null);
  const [atualizando, setAtualizando] = useState(false);
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [aviso, setAviso] = useState(null);
  const avisar = useCallback((tipo, texto) => setAviso({ tipo, texto }), []);

  const carregar = useCallback(async () => {
    setAtualizando(true);
    try {
      const dados = await api('/api/filtros');
      setCombos(dados);
      // abre já na competência mais recente
      setFiltros((f) => (f.competencias.length ? f : { ...f, competencias: [...new Set(dados.map((c) => c.competencia))].sort().slice(-1) }));
    } catch (e) {
      avisar('erro', e.message);
    } finally {
      setAtualizando(false);
    }
  }, [avisar]);
  useEffect(() => { carregar(); }, [carregar]);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src={logoLarsil} alt="LARSIL" className="h-8 object-contain" />
            <div className="border-l border-slate-200 pl-3">
              <div className="text-sm font-bold text-slate-800">Sistema de Prêmios</div>
              <div className="text-xs text-slate-500">Pagamento de prêmio de produtividade</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Botao variante="fantasma" icone={RefreshCw} carregando={atualizando} onClick={carregar} title="Recarregar os dados do banco">Atualizar</Botao>
            <span className="hidden text-sm text-slate-600 sm:inline">{usuario.nome}</span>
            <Botao variante="fantasma" icone={LogOut} onClick={sair}>Sair</Botao>
          </div>
        </div>
        {abas.length > 1 && (
          <nav className="mx-auto flex max-w-6xl gap-1 px-4" aria-label="Abas">
            {abas.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAba(a.id)}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${aba === a.id ? 'border-emerald-700 text-emerald-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <a.icone className="h-4 w-4" />
                {a.rotulo}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Aviso aviso={aviso} aoFechar={() => setAviso(null)} />
        {!combos ? (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
            {atualizando ? <><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /> Carregando…</> : 'Não foi possível carregar os dados.'}
          </div>
        ) : aba === 'premio' ? (
          <AbaPremio combos={combos} filtros={filtros} setFiltros={setFiltros} avisar={avisar} />
        ) : (
          <AbaContabilidade combos={combos} filtros={filtros} setFiltros={setFiltros} avisar={avisar} />
        )}
      </main>
    </div>
  );
}
