import React, { useState } from 'react';
import { KeyRound, LogIn } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Aviso, Botao, Campo } from './ui';
const logoLarsil = '/logo_larsil.png'; // public/ (versão reduzida)

const entrada = 'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20';

function Moldura({ subtitulo, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <img src={logoLarsil} alt="LARSIL" className="mx-auto mb-5 h-12 object-contain" />
        <h1 className="text-center text-lg font-bold text-slate-800">Sistema de Prêmios</h1>
        <p className="mb-6 mt-1 text-center text-sm text-slate-500">{subtitulo}</p>
        {children}
      </div>
    </div>
  );
}

export function Login() {
  const { entrar } = useAuth();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setErro('');
    const r = await entrar(login, senha);
    setEnviando(false);
    if (r.erro) setErro(r.erro);
  }

  return (
    <Moldura subtitulo="Entre com o mesmo usuário e senha dos outros sistemas da empresa.">
      <form onSubmit={enviar} className="space-y-4">
        <Campo rotulo="Usuário">
          <input className={entrada} value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus required />
        </Campo>
        <Campo rotulo="Senha">
          <input className={entrada} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
        </Campo>
        <Aviso aviso={erro && { tipo: 'erro', texto: erro }} aoFechar={() => setErro('')} />
        <Botao className="w-full py-2.5" type="submit" icone={LogIn} carregando={enviando}>Entrar</Botao>
      </form>
    </Moldura>
  );
}

// Primeiro acesso com senha provisória do IAM: troca a senha antes de usar o sistema.
export function PrimeiroAcesso() {
  const { configurar, sair } = useAuth();
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (senha.length < 6) return setErro('A senha nova precisa ter pelo menos 6 caracteres.');
    if (senha !== confirma) return setErro('As duas senhas não são iguais.');
    setEnviando(true);
    const r = await configurar(senha, telefone.trim(), email.trim());
    setEnviando(false);
    if (r.erro) setErro(r.erro);
  }

  return (
    <Moldura subtitulo="Primeiro acesso: crie a sua senha. Ela vale para todos os sistemas da empresa.">
      <form onSubmit={enviar} className="space-y-4">
        <Campo rotulo="Senha nova"><input className={entrada} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" required /></Campo>
        <Campo rotulo="Repita a senha"><input className={entrada} type="password" value={confirma} onChange={(e) => setConfirma(e.target.value)} autoComplete="new-password" required /></Campo>
        <Campo rotulo="Telefone (WhatsApp)"><input className={entrada} value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" /></Campo>
        <Campo rotulo="E-mail"><input className={entrada} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
        <Aviso aviso={erro && { tipo: 'erro', texto: erro }} aoFechar={() => setErro('')} />
        <Botao className="w-full py-2.5" type="submit" icone={KeyRound} carregando={enviando}>Salvar e entrar</Botao>
        <Botao variante="fantasma" className="w-full" onClick={sair}>Sair</Botao>
      </form>
    </Moldura>
  );
}
