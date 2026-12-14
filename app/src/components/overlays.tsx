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

/* --------------------------------------------------------------- Toast
 * Colorido por tom (sucesso, informação, aviso, erro), com título opcional (sem título fica numa linha só)
 * e ação opcional (ex.: Desfazer). Vários abertos ficam empilhados atrás do mais novo; passar o mouse
 * abre a pilha em lista (e pausa o tempo de todos). */
export type TomToast = 'ok' | 'info' | 'aviso' | 'erro';
export type ExtraToast = { titulo?: string; acao?: { rotulo: string; fazer: () => void }; duracao?: number };
type ToastItem = { id: number; text: string; tom: TomToast; titulo?: string; acao?: ExtraToast['acao']; duracao: number; saindo?: boolean };
type PushToast = (text: string, tom?: TomToast, extra?: ExtraToast) => void;
const ToastCtx = createContext<PushToast>(() => {});
export const useToast = () => useContext(ToastCtx);

const GAP_TOAST = 10;      // espaço entre os toasts com a pilha aberta
const PASSO_PILHA = 12;    // quanto cada toast de trás aparece acima do da frente
const VISIVEIS_PILHA = 3;  // fechada, mostra no máximo 3 cartões

const GLIFO: Record<TomToast, ReactNode> = {
  ok: <path d="M4.5 9.2l3 3 6-6.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />,
  erro: <path d="M5.8 5.8l6.4 6.4M12.2 5.8l-6.4 6.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />,
  aviso: <><path d="M9 4.6v5.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><circle cx="9" cy="13.4" r="1.3" fill="currentColor" /></>,
  info: <><circle cx="9" cy="5" r="1.3" fill="currentColor" /><path d="M9 8.2v5.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></>,
};
const ROTULO_TOM: Record<TomToast, string> = { ok: 'Sucesso', info: 'Informação', aviso: 'Atenção', erro: 'Erro' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [alturas, setAlturas] = useState<Record<number, number>>({});
  const [aberta, setAberta] = useState(false);
  const [sobre, setSobre] = useState(false); // mouse em cima: pausa o tempo de todos
  const remover = useCallback((id: number) => {
    setItems(i => i.map(t => t.id === id ? { ...t, saindo: true } : t));
    setTimeout(() => {
      setItems(i => i.filter(t => t.id !== id));
      setAlturas(a => { const o = { ...a }; delete o[id]; return o; });
    }, 220);
  }, []);
  const push = useCallback<PushToast>((text, tom = 'ok', extra = {}) => {
    const id = Date.now() + Math.random();
    const duracao = extra.duracao ?? (extra.acao || tom === 'erro' ? 6000 : 4000);
    setItems(i => [...i, { id, text, tom, titulo: extra.titulo, acao: extra.acao, duracao }]);
  }, []);
  const medir = useCallback((id: number, h: number) => setAlturas(a => a[id] === h ? a : { ...a, [id]: h }), []);

  const ativos = items.filter(t => !t.saindo);
  useEffect(() => { if (!ativos.length) { setAberta(false); setSobre(false); } }, [ativos.length]);
  // do mais novo (frente, índice 0) para o mais antigo
  const ordem = [...items].reverse();
  const frente = ativos.length ? alturas[ativos[ativos.length - 1].id] ?? 0 : 0;
  let acum = 0;
  const pos: Record<number, { y: number; i: number }> = {};
  let iAtivo = 0;
  for (const t of ordem) {
    if (t.saindo) { pos[t.id] = { y: 0, i: -1 }; continue; }
    pos[t.id] = { y: aberta ? acum : iAtivo * PASSO_PILHA, i: iAtivo };
    acum += (alturas[t.id] ?? 0) + GAP_TOAST;
    iAtivo++;
  }
  const alturaPilha = !ativos.length ? 0 : aberta ? acum - GAP_TOAST : frente + Math.min(ativos.length - 1, VISIVEIS_PILHA - 1) * PASSO_PILHA;

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <section className={`pp-toasts${aberta ? ' is-aberta' : ''}`} aria-label="Avisos" aria-live="polite"
        style={{ height: alturaPilha }} onMouseEnter={() => { setSobre(true); if (ativos.length > 1) setAberta(true); }} onMouseLeave={() => { setSobre(false); setAberta(false); }}>
        {ordem.map(t => {
          const p = pos[t.id];
          return <ToastCartao key={t.id} t={t} indice={p.i} y={p.y} aberta={aberta} total={ativos.length}
            alturaFrente={frente} altura={alturas[t.id]} pausado={sobre} onMedir={medir} onFechar={remover} />;
        })}
      </section>
    </ToastCtx.Provider>
  );
}

function ToastCartao({ t, indice, y, aberta, total, alturaFrente, altura, pausado, onMedir, onFechar }: {
  t: ToastItem; indice: number; y: number; aberta: boolean; total: number; alturaFrente: number; altura?: number; pausado: boolean;
  onMedir: (id: number, h: number) => void; onFechar: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [montado, setMontado] = useState(false);
  const restante = useRef(t.duracao);
  useEffect(() => { const r = requestAnimationFrame(() => setMontado(true)); return () => cancelAnimationFrame(r); }, []);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const m = () => onMedir(t.id, el.scrollHeight);
    m();
    const ro = new ResizeObserver(m); ro.observe(el.firstElementChild as Element);
    return () => ro.disconnect();
  }, [t.id, onMedir]);
  // tempo de vida: pausa com a pilha aberta (mouse em cima) e continua de onde parou
  useEffect(() => {
    if (pausado || t.saindo) return;
    const inicio = Date.now();
    const tm = setTimeout(() => onFechar(t.id), restante.current);
    return () => { clearTimeout(tm); restante.current -= Date.now() - inicio; };
  }, [pausado, t.saindo, t.id, onFechar]);

  const atras = indice > 0 && !aberta;          // cartão de trás com a pilha fechada: só a borda aparece
  const escondido = indice >= VISIVEIS_PILHA && !aberta;
  const escala = atras ? 1 - indice * 0.05 : 1;
  const transform = !montado ? 'translateY(110%) scale(.96)'
    : t.saindo ? `translateY(${-y + 16}px) scale(${escala * 0.96})`
    : `translateY(${-y}px) scale(${escala})`;
  return (
    <div ref={ref} className={`pp-toast pp-toast--${t.tom}${t.titulo ? '' : ' pp-toast--linha'}${atras ? ' is-atras' : ''}`}
      role={t.tom === 'erro' ? 'alert' : 'status'}
      style={{
        transform, zIndex: total - Math.max(indice, 0) + (t.saindo ? 0 : 1),
        opacity: !montado || t.saindo || escondido ? 0 : 1,
        height: atras && alturaFrente ? alturaFrente : altura || undefined,
        pointerEvents: escondido || t.saindo ? 'none' : undefined,
      }}>
      <div className="pp-toast__corpo">
        <span className="pp-toast__icone" aria-hidden><svg viewBox="0 0 18 18" width="18" height="18">{GLIFO[t.tom]}</svg></span>
        <div className="pp-toast__texto">
          {t.titulo ? <b>{t.titulo}</b> : <span className="pp-sr">{ROTULO_TOM[t.tom]}: </span>}
          <span>{t.text}</span>
        </div>
        {t.acao && <button type="button" className="pp-toast__acao" onClick={() => { t.acao!.fazer(); onFechar(t.id); }}>{t.acao.rotulo}</button>}
        <button type="button" className="pp-toast__fechar" aria-label="Fechar aviso" onClick={() => onFechar(t.id)}>
          <svg viewBox="0 0 14 14" width="12" height="12" aria-hidden><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>
    </div>
  );
}
