import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LoginPage } from './pages/LoginPage';
import { ToastProvider } from './components/overlays';
import { ToastDemo } from './components/ToastDemo';
import { iniciarSessao } from './lib/perfil';
import { contaDoUsuario, faltando, salvarConta } from './lib/conta';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/agenda.css';
import './styles/planejamento.css';
import './styles/notas.css';
import './styles/relatorios.css';
import './styles/biblioteca.css';
import './styles/inicio.css';
import './styles/conta.css';
import './styles/login.css';

/** #/login mostra a tela de entrada; “Sair” no menu do usuário volta para ela */
function Raiz() {
  const [login, setLogin] = useState(() => location.hash.startsWith('#/login'));
  useEffect(() => {
    const h = () => setLogin(location.hash.startsWith('#/login'));
    addEventListener('hashchange', h); return () => removeEventListener('hashchange', h);
  }, []);
  // cadastro incompleto (sem e-mail, telefone ou CPF): entra direto em Meus dados para completar
  if (login) return <LoginPage onEntrar={usuario => {
    const conta = contaDoUsuario(usuario);
    iniciarSessao(usuario); salvarConta(conta);
    location.hash = faltando(conta).length ? '#/meus-dados' : '#/inicio';
  }} />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <Raiz />
      {new URLSearchParams(location.search).has('toasts') && <ToastDemo />}
    </ToastProvider>
  </StrictMode>,
);
