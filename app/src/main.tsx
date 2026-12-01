import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ToastProvider } from './components/overlays';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/agenda.css';
import './styles/planejamento.css';
import './styles/notas.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
