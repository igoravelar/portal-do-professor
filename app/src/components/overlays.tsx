import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/** Esc fecha só a janela que está por cima (uma modal aberta sobre o drawer não fecha os dois). */
function useEscape(onClose: () => void, active: boolean, painel?: React.RefObject<HTMLElement>) {
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const ovs = document.querySelectorAll('.pp-overlay');
      if (painel?.current && ovs.length && !ovs[ovs.length - 1].contains(painel.current)) return;
      onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active, onClose]);
}

/** Leva o foco para dentro do painel ao abrir e devolve ao fechar. */
function useFocusReturn(open: boolean, panel: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => panel.current?.focus(), 30);
    return () => { clearTimeout(t); prev?.focus?.(); };
  }, [open, panel]);
}

/* --------------------------------------------------------------- Modal */
export function Modal({ open, onClose, title, subtitle, children, footer, width = 520, bodyClass }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; width?: number; bodyClass?: string }) {
  const panel = useRef<HTMLDivElement>(null);
  useEscape(onClose, open, panel);
  useFocusReturn(open, panel);
  if (!open) return null;
  return (
    <div className="pp-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} tabIndex={-1} className="pp-modal" role="dialog" aria-modal="true" aria-label={title} style={{ width }}>
        <header className="pp-modal__head">
          <div>
            <h2 className="pp-modal__title">{title}</h2>
            {subtitle && <p className="pp-modal__subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="pp-close" aria-label="Fechar" onClick={onClose}>×</button>
        </header>
        <div className={`pp-modal__body ${bodyClass ?? ''}`}>{children}</div>
        {footer && <footer className="pp-modal__foot">{footer}</footer>}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- Drawer */
export function Drawer({ open, onClose, header, children, footer }: { open: boolean; onClose: () => void; header: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEscape(onClose, open, panel);
  useFocusReturn(open, panel);
  if (!open) return null;
  return (
    <div className="pp-overlay pp-overlay--drawer" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <aside ref={panel} tabIndex={-1} className="pp-drawer" role="dialog" aria-modal="true">
        <header className="pp-drawer__head">
          <div className="pp-drawer__head-main">{header}</div>
          <button type="button" className="pp-close" aria-label="Fechar" onClick={onClose}>×</button>
        </header>
        <div className="pp-drawer__body">{children}</div>
        {footer && <footer className="pp-drawer__foot">{footer}</footer>}
      </aside>
    </div>
  );
}

/* --------------------------------------------------------------- Toast */
type ToastItem = { id: number; text: string; tone: 'ok' | 'info' };
const ToastCtx = createContext<(text: string, tone?: ToastItem['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, tone: ToastItem['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setItems(i => [...i, { id, text, tone }]);
    setTimeout(() => setItems(i => i.filter(t => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pp-toasts" role="status" aria-live="polite">
        {items.map(t => <div key={t.id} className={`pp-toast pp-toast--${t.tone}`}><span className="pp-toast__dot" />{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
