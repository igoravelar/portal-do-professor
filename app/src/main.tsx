import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LoginPage } from './pages/LoginPage';
import { ToastProvider } from './components/overlays';
import { iniciarSessao } from './lib/perfil';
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
  if (login) return <LoginPage onEntrar={usuario => { iniciarSessao(usuario); location.hash = '#/inicio'; }} />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <Raiz />
    </ToastProvider>
  </StrictMode>,
);
