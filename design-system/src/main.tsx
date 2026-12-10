import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastProvider } from '@portal/components/overlays';
import logoSimbolo from '@portal/assets/logo-portal-simbolo.svg';
import { DesignSystemPage, SECOES } from './DesignSystemPage';
import '@portal/styles/tokens.css';
import '@portal/styles/base.css';
import '@portal/styles/components.css';
import '@portal/styles/agenda.css';
import '@portal/styles/planejamento.css';
import '@portal/styles/notas.css';
import '@portal/styles/relatorios.css';
import '@portal/styles/biblioteca.css';
import '@portal/styles/inicio.css';
import '@portal/styles/conta.css';
import './ds.css';

// Local: servidor do Portal na 5173. Publicado: o Portal fica na raiz do mesmo site.
const PORTAL_URL = import.meta.env.DEV ? 'http://localhost:5173/#/agenda' : '/#/agenda';

/** Documento do Design System: separado do Portal, com navegação própria. */
function DesignSystemDoc() {
  const [ativa, setAtiva] = useState(SECOES[0][0]);
  useEffect(() => {
    const obs = new IntersectionObserver(es => {
      const vis = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setAtiva(vis.target.id);
    }, { rootMargin: '-80px 0px -60% 0px' });
    SECOES.forEach(([id]) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, []);

  return (
    <div className="ds-doc">
      <header className="ds-doc__bar">
        <img src={logoSimbolo} alt="" className="ds-doc__mark" />
        <div className="ds-doc__name"><b>Portal do Professor</b><span>Design System · v0.1</span></div>
        <span className="ds-doc__spacer" />
        <a className="pp-btn pp-btn--secondary pp-btn--sm" href={PORTAL_URL}>Abrir o Portal ↗</a>
      </header>
      <aside className="ds-doc__nav" aria-label="Seções do Design System">
        <ul>
          {SECOES.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className={ativa === id ? 'is-active' : ''} aria-current={ativa === id ? 'true' : undefined}
                onClick={e => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', `#${id}`); }}>{label}</a>
            </li>
          ))}
        </ul>
      </aside>
      <main className="ds-doc__main"><DesignSystemPage /></main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <DesignSystemDoc />
    </ToastProvider>
  </StrictMode>,
);
