import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';
import { IconButton, SearchField, useClickOutside } from './controls';
import logoPortal from '../assets/logo-portal-hor.svg';
import logoSimbolo from '../assets/logo-portal-simbolo.svg';
import logoCenti from '../assets/logo-centi.svg';
import avatar from '../assets/avatar.jpg';
import { useNotificacoes } from '../lib/notificacoes';
import { RELATORIOS, type RelKey } from '../lib/relatorios';
import { PERFIS, type Perfil } from '../lib/perfil';
import { useConta } from '../lib/conta';
import { useToast } from './overlays';
import { createPortal } from 'react-dom';

/* ============================================================ Sidebar */
const DS_URL = import.meta.env.DEV ? 'http://localhost:5174/' : '/design-system/';
export type NavKey = 'inicio' | 'agenda' | 'planejamentos' | 'avaliacoes' | 'notas' | 'antropometria' | 'relatorios' | 'biblioteca' | ContaKey | RelKey;
export type ContaKey = 'meus-dados' | 'alterar-senha' | 'tutoriais' | 'notificacoes';
/** Telas da conta (menu ⋯ do cartão do usuário): fora do menu lateral, uma aba só de cada. */
export const CONTA: { key: ContaKey; label: string; icon: IconName }[] = [
  { key: 'meus-dados', label: 'Meus dados', icon: 'menu-dados' },
  { key: 'notificacoes', label: 'Notificações', icon: 'bell' }, // caixa de entrada (a mesma do "Ver todas" do sino)
  { key: 'alterar-senha', label: 'Alterar senha', icon: 'menu-senha' },
  { key: 'tutoriais', label: 'Tutoriais', icon: 'menu-tutoriais' },
];
/** Item final do menu; `grupo` mostra uma legenda acima do primeiro item de cada grupo. */
type NavFolha = { key: NavKey; label: string; grupo?: string };
/** Submenu dentro de submenu (ex.: Relatórios › Educação Integrativa), com recuo maior. */
type NavSub = { sub: string; label: string; children: NavFolha[] };
type NavFilho = NavFolha | NavSub;
type NavDef = { key: NavKey; label: string; icon: IconName; children?: NavFilho[] };
const ehSub = (c: NavFilho): c is NavSub => 'sub' in c;
const folhas = (cs?: NavFilho[]): NavFolha[] => (cs ?? []).flatMap(c => (ehSub(c) ? c.children : [c]));

const relFolha = (r: typeof RELATORIOS[number]): NavFolha => ({ key: r.key, label: r.menu, grupo: r.grupo });
export const NAV: NavDef[] = [
  { key: 'inicio', label: 'Início', icon: 'nav-inicio' },
  { key: 'agenda', label: 'Agenda', icon: 'nav-agenda' },
  { key: 'planejamentos', label: 'Planejamentos', icon: 'nav-planejamentos' },
  { key: 'avaliacoes', label: 'Avaliações', icon: 'nav-avaliacoes', children: [
    { key: 'notas', label: 'Notas e conceitos' },
    { key: 'antropometria', label: 'Antropometria' },
  ] },
  { key: 'relatorios', label: 'Relatórios', icon: 'nav-relatorios', children: [
    ...RELATORIOS.filter(r => !r.especial).map(relFolha),
    { sub: 'especial', label: 'Educação Integrativa', children: RELATORIOS.filter(r => r.especial).map(r => ({ key: r.key, label: r.menu })) },
  ] },
  { key: 'biblioteca', label: 'Acervo Digital', icon: 'nav-biblioteca' },
];
/** Portal do Coordenador: por enquanto só o Início (as telas vêm nas próximas etapas). */
export const NAV_COORD: NavDef[] = [
  { key: 'inicio', label: 'Início', icon: 'nav-inicio' },
];
/** Antes de escolher o perfil: menu vazio. */
export const navDoPerfil = (p: Perfil | null): NavDef[] => (p === 'professor' ? NAV : p === 'coordenador' ? NAV_COORD : []);

type PerfilProps = { perfil: Perfil | null; perfis: Perfil[]; onTrocarPerfil: (p: Perfil) => void };
type SidebarProps = PerfilProps & { current: NavKey; onNavigate: (k: NavKey) => void; collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onCloseMobile: () => void };

export function Sidebar({ current, onNavigate, collapsed, onToggle, mobileOpen, onCloseMobile, perfil, perfis, onTrocarPerfil }: SidebarProps) {
  const nav = navDoPerfil(perfil);
  const [filtroDigitado, setFiltro] = useState('');
  const filtro = collapsed ? '' : filtroDigitado; // recolhido: o filtro não se aplica
  const [expanded, setExpanded] = useState<NavKey | null>(nav.find(n => folhas(n.children).some(c => c.key === current))?.key ?? null);
  const [subAberto, setSubAberto] = useState<string | null>(nav.flatMap(n => n.children ?? []).find(c => ehSub(c) && c.children.some(f => f.key === current)) ? 'especial' : null);
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const casa = (s: string) => norm(s).includes(norm(filtro));
  const items = nav.map(n => {
    if (!filtro || casa(n.label)) return n;
    const kids = n.children?.map(c => {
      if (!ehSub(c)) return casa(c.label) || (c.grupo && casa(c.grupo)) ? c : null;
      if (casa(c.label)) return c;
      const fs = c.children.filter(f => casa(f.label));
      return fs.length ? { ...c, children: fs } : null;
    }).filter(Boolean) as NavFilho[] | undefined;
    return kids?.length ? { ...n, children: kids } : null;
  }).filter(Boolean) as NavDef[];

  const folhaBtn = (c: NavFolha, visivel: boolean, nivel2 = false) => (
    <button type="button" tabIndex={visivel ? undefined : -1} className={`pp-nav__subitem ${nivel2 ? 'is-nivel2' : ''} ${current === c.key ? 'is-active' : ''}`}
      aria-current={current === c.key ? 'page' : undefined} onClick={() => { onNavigate(c.key); onCloseMobile(); }}>{c.label}</button>
  );

  return (
    <>
      <div className={`pp-scrim ${mobileOpen ? 'is-on' : ''}`} onClick={onCloseMobile} aria-hidden />
      <nav className={`pp-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`} aria-label="Menu principal">
        <div className="pp-sidebar__top">
          {/* a marca abre o Design System numa nova aba */}
          <a href={DS_URL} target="_blank" rel="noopener noreferrer" className="pp-sidebar__marca" title="Abrir o Design System em nova aba" aria-label="Portal da Educação: abrir o Design System em nova aba">
            {collapsed
              ? <img src={logoSimbolo} alt="" className="pp-sidebar__symbol" />
              : <img src={logoPortal} alt="" className="pp-sidebar__logo" />}
          </a>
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
            const childActive = folhas(n.children).some(c => c.key === current);
            const active = current === n.key || (!!childActive && (!isOpen || collapsed));
            let grupoAnterior: string | undefined;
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
                        {n.children.map(c => {
                          if (ehSub(c)) {
                            const subOpen = !!filtro || subAberto === c.sub;
                            const subAtivo = c.children.some(f => f.key === current);
                            const divide = grupoAnterior !== undefined;
                            grupoAnterior = undefined;
                            return (
                              <li key={c.sub} className={`pp-nav__subgrupo ${divide ? 'has-divisor' : ''}`}>
                                <button type="button" tabIndex={isOpen ? undefined : -1} aria-expanded={subOpen}
                                  className={`pp-nav__subitem pp-nav__subpai ${subAtivo && !subOpen ? 'is-active' : ''} ${subOpen ? 'is-open' : ''}`}
                                  onClick={() => setSubAberto(s => (s === c.sub ? null : c.sub))}>
                                  <span>{c.label}</span>
                                  <Icon name="chevron-down" size={8} className={`pp-nav__chev ${subOpen ? 'is-open' : ''}`} />
                                </button>
                                <div className={`pp-nav__slot2 ${subOpen ? 'is-open' : ''}`} aria-hidden={!subOpen || !isOpen}>
                                  <div className="pp-nav__slot-inner">
                                    <ul className="pp-nav__sub2" aria-label={`Submenu ${c.label}`}>
                                      {c.children.map(f => <li key={f.key}>{folhaBtn(f, isOpen && subOpen, true)}</li>)}
                                    </ul>
                                  </div>
                                </div>
                              </li>
                            );
                          }
                          // grupos separados só por um filete cinza (sem título)
                          const divide = !!c.grupo && grupoAnterior !== undefined && c.grupo !== grupoAnterior;
                          grupoAnterior = c.grupo;
                          return <li key={c.key} className={divide ? 'has-divisor' : undefined}>{folhaBtn(c, isOpen)}</li>;
                        })}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
          {items.length === 0 && !!filtro && <li className="pp-nav__empty">Nada encontrado para “{filtro}”.</li>}
        </ul>
        <UserCard collapsed={collapsed} onNavigate={k => { onNavigate(k); onCloseMobile(); }} perfil={perfil} perfis={perfis} onTrocarPerfil={onTrocarPerfil} />
      </nav>
    </>
  );
}

/* ============================================================ UserCard */
function UserCard({ collapsed, onNavigate, perfil, perfis, onTrocarPerfil }: PerfilProps & { collapsed: boolean; onNavigate: (k: NavKey) => void }) {
  const outro = perfil ? perfis.find(p => p !== perfil) : undefined; // só quem tem os dois perfis troca
  const rotulo = (p: Perfil) => PERFIS.find(x => x.key === p)!.rotulo;
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [btn, pop], []);
  useClickOutside(refs, () => setOpen(false), open);
  // fica montado durante a animação de saída
  const [montado, setMontado] = useState(false);
  useEffect(() => { if (open) setMontado(true); }, [open]);
  const conta = useConta();
  return (
    <div className="pp-user">
      {!collapsed && <div className="pp-user__org">Prefeitura de Rio Verde</div>}
      <div className="pp-user__card">
        <span className="pp-user__avatar">{conta.usuario === 'ana.ribeiro' ? <img src={avatar} alt="" />
          : <span className="pp-user__iniciais" aria-hidden>{conta.nome.split(' ')[0][0]}{conta.nome.split(' ').slice(-1)[0][0]}</span>}</span>
        {!collapsed && (
          <span className="pp-user__id">
            <b title={conta.nome}>Prof. {conta.nome.split(' ')[0]}</b>{/* só o primeiro nome: não quebra a linha */}
            {conta.email ? <EmailComDica email={conta.email} />
              : <button type="button" className="pp-user__sememail" onClick={() => onNavigate('meus-dados')} title="Cadastre seu e-mail em Meus dados">E-mail não cadastrado</button>}
          </span>
        )}
        <div ref={btn} className="pp-user__more">
          <IconButton variant="soft" shape="round" icon="dots" label="Mais opções da conta" pressed={open} onClick={() => setOpen(o => !o)} />
        </div>
        {montado && (
          <div ref={pop} className={`pp-menu pp-menu--up ${open ? '' : 'is-saindo'}`} role="menu"
            onAnimationEnd={e => { if (!open && e.target === e.currentTarget) setMontado(false); }}>
            {perfil && outro && (
              <>
                <div className="pp-perfil-menu">
                  <small>Acessando como:</small>
                  <div className="pp-perfil-menu__linha">
                    <b>{rotulo(perfil)}</b>
                    <button type="button" role="menuitem" className="pp-perfil-menu__trocar" title={`Trocar para ${rotulo(outro)}`} aria-label={`Trocar para ${rotulo(outro)}`}
                      onClick={() => { setOpen(false); onTrocarPerfil(outro); }}><Icon name="trocar" size={16} /></button>
                  </div>
                </div>
                <hr />
              </>
            )}
            {CONTA.map(c => <button key={c.key} role="menuitem" type="button" onClick={() => { setOpen(false); onNavigate(c.key); }}><Icon name={c.icon} size={16} />{c.label}</button>)}
            <hr />
            <button role="menuitem" type="button" onClick={() => { setOpen(false); location.hash = '#/login'; }}><Icon name="menu-sair" size={16} />Sair</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** E-mail do cartão do usuário: ao passar o mouse, um balão mostra o e-mail completo e o botão de copiar. */
function EmailComDica({ email }: { email: string }) {
  const toast = useToast();
  const ref = useRef<HTMLElement>(null);
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);
  const fechar = useRef<number>();
  const abrir = () => {
    clearTimeout(fechar.current);
    const r = ref.current?.getBoundingClientRect(); if (!r) return;
    setPos({ left: Math.max(8, r.left - 6), bottom: innerHeight - r.top + 8 });
  };
  const sair = () => { clearTimeout(fechar.current); fechar.current = window.setTimeout(() => setPos(null), 180); }; // tempo para levar o mouse até o balão
  useEffect(() => () => clearTimeout(fechar.current), []);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(email); toast('E-mail copiado para a área de transferência.'); }
    catch { toast('Não foi possível copiar o e-mail.', 'erro'); }
  };
  return (
    <>
      <small ref={ref} className="pp-user__email" tabIndex={0} onMouseEnter={abrir} onMouseLeave={sair} onFocus={abrir} onBlur={sair}>{email}</small>
      {pos && createPortal(
        <div className="pp-emaildica" role="tooltip" style={{ left: pos.left, bottom: pos.bottom }} onMouseEnter={abrir} onMouseLeave={sair}>
          <span>{email}</span>
          <button type="button" className="pp-emaildica__copiar" onClick={copiar} onFocus={abrir} onBlur={sair} aria-label="Copiar e-mail" title="Copiar e-mail"><Icon name="replicar" size={13} /></button>
        </div>, document.body)}
    </>
  );
}

export type { Contexto } from './contexto';

/* ======================================================= Notificações */
export function Notifications() {
  const [open, setOpen] = useState(false);
  const { itens, naoLidas, abrir, verTodas } = useNotificacoes();
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  useClickOutside(refs, () => setOpen(false), open);
  const lista = itens.filter(i => !i.lida); // a janela suspensa mostra só as não lidas
  return (
    <div ref={wrap} className="pp-notif">
      <IconButton variant="soft" shape="round" icon="bell" label={`Notificações${naoLidas ? ` (${naoLidas} não lidas)` : ''}`} badge={naoLidas > 0} pressed={open} onClick={() => setOpen(o => !o)} />
      {open && (
        <div className="pp-notif__pop" role="dialog" aria-label="Notificações não lidas">
          <header>
            <b>Notificações{naoLidas > 0 && <span className="pp-notif__cont" title={`${naoLidas} não ${naoLidas === 1 ? 'lida' : 'lidas'}`}>{naoLidas}</span>}</b>
            <button type="button" onClick={() => { setOpen(false); verTodas(); }}>Ver todas notificações</button>
          </header>
          {lista.length ? (
            <ul>
              {lista.map(n => (
                <li key={n.id} className="is-unread">
                  <button type="button" onClick={() => { setOpen(false); abrir(n.id); }}>
                    <b>{n.titulo}</b>
                    <span>{n.texto}</span>
                    <small>{n.quando}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pp-notif__vazio"><Icon name="check" size={12} />Nenhuma notificação não lida.</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ======================================================= Abas de páginas
   Cada item do menu abre uma aba na topbar. "Início" é fixo (nunca fecha).
   A fila rola na horizontal; setas e sombras em degradê indicam abas
   escondidas; o botão de janela lista todas as páginas abertas.        */
export const rotuloDe = (k: NavKey) => k === 'notificacoes' ? 'Notificações' : CONTA.find(c => c.key === k)?.label ?? NAV.flatMap(n => [n, ...folhas(n.children)]).find(n => n.key === k)?.label ?? k;
export const iconeDe = (k: NavKey): IconName => k === 'notificacoes' ? 'bell' : CONTA.find(c => c.key === k)?.icon ?? NAV.find(n => n.key === k || folhas(n.children).some(c => c.key === k))?.icon ?? 'nav-inicio';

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
    // rola só a fila de abas (scrollIntoView rolaria a página inteira, ex.: no Design System)
    const m = fila.current, el = m?.querySelector<HTMLElement>('.pp-ptab.is-active');
    if (m && el) {
      const ini = el.getBoundingClientRect().left - m.getBoundingClientRect().left + m.scrollLeft, fim = ini + el.offsetWidth;
      if (ini < m.scrollLeft) m.scrollTo({ left: ini, behavior: 'smooth' });
      else if (fim > m.scrollLeft + m.clientWidth) m.scrollTo({ left: fim - m.clientWidth, behavior: 'smooth' });
    }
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
