// Login pelo IAM central — o mesmo usuário e senha dos outros sistemas da empresa.
// O navegador fala só com o servidor do SITEPREMIO, que repassa ao IAM.
// As permissões valem as que o servidor calcula (/api/me): premio.acesso e premio.contabilidade.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, EVENTO_SAIR, lerToken, salvarToken } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => lerToken());
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(!!lerToken());
  const [senhaProvisoria, setSenhaProvisoria] = useState(false);

  const sair = useCallback(() => {
    salvarToken(null);
    setToken(null);
    setUsuario(null);
    setSenhaProvisoria(false);
  }, []);

  useEffect(() => {
    window.addEventListener(EVENTO_SAIR, sair);
    return () => window.removeEventListener(EVENTO_SAIR, sair);
  }, [sair]);

  // Ao abrir com sessão salva: confere no servidor (conta desativada ou acesso mudado vale na hora).
  useEffect(() => {
    if (!token || usuario) return;
    let vivo = true;
    api('/api/me', { token })
      .then((u) => { if (vivo) setUsuario(u); })
      .catch(() => { if (vivo) sair(); })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [token, usuario, sair]);

  async function entrar(login, senha) {
    let dados;
    try {
      dados = await api('/api/auth/login', {
        method: 'POST',
        token: null,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim(), senha }),
      });
    } catch (e) {
      if (e.status === 401) return { erro: 'Usuário ou senha não conferem.' };
      if (e.status === 403) return { erro: e.message || 'Sua conta está desativada. Procure a TI.' };
      if (e.status === 0) return { erro: e.message };
      return { erro: `O servidor de login não respondeu (${e.status}). Tente de novo em instantes.` };
    }
    try {
      const u = await api('/api/me', { token: dados.token });
      salvarToken(dados.token);
      setToken(dados.token);
      setUsuario(u);
      setSenhaProvisoria(!!dados.senha_provisoria);
      return {};
    } catch (e) {
      return { erro: e.message };
    }
  }

  // Primeiro acesso: troca a senha provisória e registra contato (mesmo fluxo dos outros sistemas).
  async function configurar(novaSenha, telefone, email) {
    try {
      await api('/api/auth/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ novaSenha, telefone, email }),
      });
      setSenhaProvisoria(false);
      return {};
    } catch (e) {
      return { erro: e.message };
    }
  }

  return (
    <AuthCtx.Provider value={{ usuario, carregando, senhaProvisoria, entrar, configurar, sair }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth fora do AuthProvider');
  return ctx;
}
