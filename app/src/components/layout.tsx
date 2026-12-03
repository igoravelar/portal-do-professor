import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';
import { IconButton, SearchField, useClickOutside } from './controls';
import logoPortal from '../assets/logo-portal.svg';
import logoSimbolo from '../assets/logo-portal-simbolo.svg';
import logoCenti from '../assets/logo-centi.svg';
import avatar from '../assets/avatar.jpg';
import { notificacoesIniciais, type Notificacao } from '../data/mock';

/* ============================================================ Sidebar */
export type NavKey = 'inicio' | 'agenda' | 'planejamentos' | 'avaliacoes' | 'notas' | 'antropometria' | 'relatorios' | 'atividades';
type NavDef = { key: NavKey; label: string; icon: IconName; children?: { key: NavKey; label: string }[] };

export const NAV: NavDef[] = [
  { key: 'inicio', label: 'Início', icon: 'nav-inicio' },
  { key: 'agenda', label: 'Agenda', icon: 'nav-agenda' },
  { key: 'planejamentos', label: 'Planejamentos', icon: 'nav-planejamentos' },
  { key: 'avaliacoes', label: 'Avaliações', icon: 'nav-avaliacoes', children: [
    { key: 'notas', label: 'Notas e conceitos' },
    { key: 'antropometria', label: 'Antropometria' },
  ] },
  { key: 'relatorios', label: 'Relatórios', icon: 'nav-relatorios' },
  { key: 'atividades', label: 'Atividades Extras', icon: 'nav-atividades' },
];

type SidebarProps = { current: NavKey; onNavigate: (k: NavKey) => void; collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onCloseMobile: () => void };

export function Sidebar({ current, onNavigate, collapsed, onToggle, mobileOpen, onCloseMobile }: SidebarProps) {
  const [filtroDigitado, setFiltro] = useState('');
  const filtro = collapsed ? '' : filtroDigitado; // recolhido: o filtro não se aplica
  const [expanded, setExpanded] = useState<NavKey | null>(NAV.find(n => n.children?.some(c => c.key === current))?.key ?? null);
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const items = NAV.map(n => {
    if (!filtro) return n;
    const kids = n.children?.filter(c => norm(c.label).includes(norm(filtro)));
    if (norm(n.label).includes(norm(filtro))) return n;
    return kids?.length ? { ...n, children: kids } : null;
  }).filter(Boolean) as NavDef[];

  return (
    <>
      <div className={`pp-scrim ${mobileOpen ? 'is-on' : ''}`} onClick={onCloseMobile} aria-hidden />
      <nav className={`pp-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`} aria-label="Menu principal">
        <div className="pp-sidebar__top">
          {collapsed
            ? <img src={logoSimbolo} alt="Portal do Professor" className="pp-sidebar__symbol" />
            : <img src={logoPortal} alt="Portal do Professor" className="pp-sidebar__logo" />}
          {!collapsed && <IconButton variant="plain" icon="sidebar-collapse" iconSize={16} label="Recolher menu" onClick={onToggle} className="pp-sidebar__collapse" />}
        </div>
        <div className="pp-sidebar__filter">
          {collapsed
            ? <IconButton variant="plain" icon="sidebar-collapse" iconSize={16} label="Expandir menu" onClick={onToggle} className="pp-sidebar__collapse is-expand" />
            : <SearchField value={filtroDigitado} onChange={setFiltro} label="Filtrar menu" />}
        </div>
        <ul className="pp-nav">
          {items.map(n => {
            const isOpen = !!filtro || expanded === n.key;
            const childActive = n.children?.some(c => c.key === current);
            const active = current === n.key || (!!childActive && (!isOpen || collapsed));
            return (
              <li key={n.key}>
                <button type="button" className={`pp-nav__item ${active ? 'is-active' : ''} ${childActive && isOpen ? 'is-parent-open' : ''}`}
                  aria-current={current === n.key ? 'page' : undefined} aria-expanded={n.children ? isOpen : undefined} title={collapsed ? n.label : undefined}
                  onClick={() => {
                    if (n.children) { if (collapsed) { onToggle(); setExpanded(n.key); } else setExpanded(e => (e === n.key ? null : n.key)); }
                    else { onNavigate(n.key); onCloseMobile(); }
                  }}>
                  <Icon name={n.icon} size={15} className="pp-nav__icon" />
                  <span className="pp-nav__label">{n.label}</span>
                  {n.children && <Icon name="chevron-down" size={9} className={`pp-nav__chev ${isOpen ? 'is-open' : ''}`} />}
                </button>
                {n.children && !collapsed && (
                  <div className={`pp-nav__slot ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
                    <div className="pp-nav__slot-inner">
                      <ul className="pp-nav__sub" aria-label={`Submenu ${n.label}`}>
                        {n.children.map(c => (
                          <li key={c.key}>
                            <button type="button" tabIndex={isOpen ? undefined : -1} className={`pp-nav__subitem ${current === c.key ? 'is-active' : ''}`} aria-current={current === c.key ? 'page' : undefined} onClick={() => { onNavigate(c.key); onCloseMobile(); }}>{c.label}</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
          {items.length === 0 && <li className="pp-nav__empty">Nada encontrado para “{filtro}”.</li>}
        </ul>
        <UserCard collapsed={collapsed} />
      </nav>
    </>
  );
}

/* ============================================================ UserCard */
function UserCard({ collapsed }: { collapsed: boolean }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [btn, pop], []);
  useClickOutside(refs, () => setOpen(false), open);
  // fica montado durante a animação de saída
  const [montado, setMontado] = useState(false);
  useEffect(() => { if (open) setMontado(true); }, [open]);
  return (
    <div className="pp-user">
      {!collapsed && <div className="pp-user__org">Prefeitura de Rio Verde</div>}
      <div className="pp-user__card">
        <span className="pp-user__avatar"><img src={avatar} alt="" /></span>
        {!collapsed && (
          <span className="pp-user__id">
            <b>Prof. Ana Ribeiro</b>
            <small>ana.ribeiro@rioverde.gov.br</small>
          </span>
        )}
        <div ref={btn} className="pp-user__more">
          <IconButton variant="soft" shape="round" icon="dots" label="Mais opções da conta" pressed={open} onClick={() => setOpen(o => !o)} />
        </div>
        {montado && (
          <div ref={pop} className={`pp-menu pp-menu--up ${open ? '' : 'is-saindo'}`} role="menu"
            onAnimationEnd={e => { if (!open && e.target === e.currentTarget) setMontado(false); }}>
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-dados" size={16} />Meus dados</button>
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-senha" size={16} />Alterar senha</button>
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-tutoriais" size={16} />Tutoriais</button>
            <hr />
            <button role="menuitem" type="button" onClick={() => { setOpen(false); location.hash = '#/login'; }}><Icon name="menu-sair" size={16} />Sair</button>
          </div>
        )}
      </div>
    </div>
  );
}

export type { Contexto } from './contexto';

/* ======================================================= Notificações */
export function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notificacao[]>(notificacoesIniciais);
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  useClickOutside(refs, () => setOpen(false), open);
  const unread = items.filter(i => !i.lida).length;
  return (
    <div ref={wrap} className="pp-notif">
      <IconButton variant="soft" shape="round" icon="bell" label={`Notificações${unread ? ` (${unread} não lidas)` : ''}`} badge={unread > 0} pressed={open} onClick={() => setOpen(o => !o)} />
      {open && (
        <div className="pp-notif__pop" role="dialog" aria-label="Notificações">
          <header>
            <b>Notificações</b>
            {unread > 0 && <button type="button" onClick={() => setItems(i => i.map(x => ({ ...x, lida: true })))}>Marcar todas como lidas</button>}
          </header>
          <ul>
            {items.map(n => (
              <li key={n.id} className={n.lida ? '' : 'is-unread'}>
                <button type="button" onClick={() => setItems(i => i.map(x => (x.id === n.id ? { ...x, lida: true } : x)))}>
                  <b>{n.titulo}</b>
                  <span>{n.texto}</span>
                  <small>{n.quando}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ======================================================= Abas de páginas
   Cada item do menu abre uma aba na topbar. "Início" é fixo (nunca fecha).
   A fila rola na horizontal; setas e sombras em degradê indicam abas
   escondidas; o botão de janela lista todas as páginas abertas.        */
export const rotuloDe = (k: NavKey) => NAV.flatMap(n => [n, ...(n.children ?? [])]).find(n => n.key === k)?.label ?? k;
export const iconeDe = (k: NavKey): IconName => NAV.find(n => n.key === k || n.children?.some(c => c.key === k))?.icon ?? 'nav-inicio';

/** Uma aba aberta: a mesma tela pode ter várias (n = 1, 2, 3...). */
export type Aba = { id: string; rota: NavKey; n: number };
export const rotuloAba = (a: Aba) => `${rotuloDe(a.rota)}${a.n > 1 ? ` ${a.n}` : ''}`;
type AbasProps = { abas: Aba[]; ativa: string; onIr: (id: string) => void; onFechar: (id: string) => void; onFecharTodas: () => void };

export function PageTabs({ abas, ativa, onIr, onFechar, onFecharTodas }: AbasProps) {
  const fila = useRef<HTMLDivElement>(null);
  const [borda, setBorda] = useState({ esq: false, dir: false });
  const medir = useCallback(() => {
    const m = fila.current; if (!m) return;
    setBorda({ esq: m.scrollLeft > 1, dir: m.scrollLeft + m.clientWidth < m.scrollWidth - 1 });
  }, []);
  useEffect(() => {
    const m = fila.current; if (!m) return;
    const ro = new ResizeObserver(medir); ro.observe(m); return () => ro.disconnect();
  }, [medir]);
  useEffect(() => { // a aba ativa sempre fica visível
    fila.current?.querySelector<HTMLElement>('.pp-ptab.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    const t = setTimeout(medir, 350); medir(); return () => clearTimeout(t);
  }, [abas, ativa, medir]);
  const rolar = (dir: 1 | -1) => { const m = fila.current; if (m) m.scrollBy({ left: dir * Math.max(180, m.clientWidth * 0.6), behavior: 'smooth' }); };

  const [aberto, setAberto] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  useClickOutside(refs, () => setAberto(false), aberto);
  useEffect(() => {
    if (!aberto) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [aberto]);

  return (
    <div className={`pp-ptabs ${abas.length ? 'has-tabs' : ''}`}>
      <button type="button" className={`pp-ptab pp-ptab--home ${ativa === 'inicio' ? 'is-active' : ''}`} aria-label="Início" title="Início"
        aria-current={ativa === 'inicio' ? 'page' : undefined} onClick={() => onIr('inicio')}>
        <Icon name="nav-inicio" size={14} />
      </button>
      <div className={`pp-ptabs__mask ${borda.esq ? 'has-left' : ''} ${borda.dir ? 'has-right' : ''}`}>
        <div ref={fila} className="pp-ptabs__scroll" onScroll={medir} role="tablist" aria-label="Páginas abertas">
          {abas.map(a => (
            <div key={a.id} className={`pp-ptab ${ativa === a.id ? 'is-active' : ''}`}>
              <button type="button" role="tab" aria-selected={ativa === a.id} className="pp-ptab__go" onClick={() => onIr(a.id)} title={rotuloAba(a)}>
                <Icon name={iconeDe(a.rota)} size={13} className="pp-ptab__icon" />
                <span>{rotuloAba(a)}</span>
              </button>
              <button type="button" className="pp-ptab__x" aria-label={`Fechar ${rotuloAba(a)}`} onClick={() => onFechar(a.id)}>×</button>
            </div>
          ))}
        </div>
      </div>
      <div className="pp-ptabs__arrows" role="group" aria-label="Rolar abas">
        <button type="button" aria-label="Ver abas à esquerda" disabled={!borda.esq} onClick={() => rolar(-1)}><Icon name="seta-esq" size={14} /></button>
        <button type="button" aria-label="Ver abas à direita" disabled={!borda.dir} onClick={() => rolar(1)}><Icon name="seta-dir" size={14} /></button>
      </div>
      <div ref={wrap} className="pp-ptabs__all">
        <button type="button" className={`pp-ptabs__allbtn ${aberto ? 'is-on' : ''}`} aria-label="Ver todas as páginas abertas" title="Ver todas as páginas abertas"
          aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(o => !o)}>
          <Icon name="abas" size={15} />
        </button>
        {aberto && (
          <div className="pp-ptabs__pop" role="menu" aria-label="Páginas abertas">
            <ul>
              {[{ id: 'inicio', rota: 'inicio' as NavKey, n: 1 }, ...abas].map(a => (
                <li key={a.id} className={ativa === a.id ? 'is-active' : ''}>
                  <button type="button" role="menuitem" className="pp-ptabs__item" onClick={() => { onIr(a.id); setAberto(false); }}>{rotuloAba(a)}</button>
                  {a.id !== 'inicio' && <button type="button" className="pp-ptabs__x" aria-label={`Fechar ${rotuloAba(a)}`} onClick={() => onFechar(a.id)}>×</button>}
                </li>
              ))}
            </ul>
            <button type="button" role="menuitem" className="pp-ptabs__closeall" disabled={!abas.length} onClick={() => { onFecharTodas(); setAberto(false); }}>
              <Icon name="fechar-abas" size={20} />Fechar todas as abas
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================= TopBar */
export function TopBar({ onOpenMenu, ...abas }: AbasProps & { onOpenMenu: () => void }) {
  return (
    <header className="pp-topbar">
      <IconButton variant="plain" icon="sidebar-collapse" iconSize={18} label="Abrir menu" onClick={onOpenMenu} className="pp-topbar__menu" />
      <PageTabs {...abas} />
      <Notifications />
    </header>
  );
}

/* ============================================================= Footer */
export function Footer() {
  return (
    <footer className="pp-footer">
      <span>2026 © Centi Soluções.</span>
      <span className="pp-footer__right">Este portal está integrado ao Sistema Centi. <img src={logoCenti} alt="Centi" /></span>
    </footer>
  );
}
