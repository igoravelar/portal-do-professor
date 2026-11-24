import { useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';
import { IconButton, SearchField, Select, useClickOutside } from './controls';
import { Modal } from './overlays';
import logoPortal from '../assets/logo-portal.svg';
import logoSimbolo from '../assets/logo-portal-simbolo.svg';
import logoCenti from '../assets/logo-centi.svg';
import avatar from '../assets/avatar.jpg';
import { disciplinas, lotacao, notificacoesIniciais, periodos, turmas, unidades, type Notificacao } from '../data/mock';

/* ============================================================ Sidebar */
export type NavKey = 'inicio' | 'agenda' | 'planejamentos' | 'avaliacoes' | 'notas' | 'grade' | 'antropometria' | 'relatorios' | 'atividades';
type NavDef = { key: NavKey; label: string; icon: IconName; children?: { key: NavKey; label: string }[] };

export const NAV: NavDef[] = [
  { key: 'inicio', label: 'Início', icon: 'nav-inicio' },
  { key: 'agenda', label: 'Agenda', icon: 'nav-agenda' },
  { key: 'planejamentos', label: 'Planejamentos', icon: 'nav-planejamentos' },
  { key: 'avaliacoes', label: 'Avaliações', icon: 'nav-avaliacoes', children: [
    { key: 'notas', label: 'Notas e conceitos' },
    { key: 'grade', label: 'Grade de notas' },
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
          {!collapsed && <IconButton variant="plain" icon="sidebar-collapse" iconSize={20} label="Recolher menu" onClick={onToggle} className="pp-sidebar__collapse" />}
        </div>
        <div className="pp-sidebar__filter">
          {collapsed
            ? <IconButton variant="plain" icon="sidebar-collapse" iconSize={20} label="Expandir menu" onClick={onToggle} className="pp-sidebar__collapse is-expand" />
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
                  <Icon name={n.icon} size={16} className="pp-nav__icon" />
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
        <div className="pp-sidebar__spacer" />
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
        {open && (
          <div ref={pop} className="pp-menu pp-menu--up" role="menu">
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-dados" size={16} />Meus dados</button>
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-senha" size={16} />Alterar senha</button>
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-tutoriais" size={16} />Tutoriais</button>
            <hr />
            <button role="menuitem" type="button" onClick={() => setOpen(false)}><Icon name="menu-sair" size={16} />Sair</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================ Contexto */
export type Contexto = { unidadeId?: string; turmaId?: string; disciplinaId?: string; periodoId?: string };

export function ContextBar({ ctx, setCtx, onOpenSwitch }: { ctx: Contexto; setCtx: (c: Contexto) => void; onOpenSwitch: () => void }) {
  const turmasOpts = turmas.filter(t => t.unidadeId === ctx.unidadeId).map(t => ({ value: t.id, label: `${t.nome} - ${t.turno}` }));
  const discOpts = ctx.turmaId ? disciplinas.filter(d => lotacao[ctx.turmaId!]?.includes(d.id)).map(d => ({ value: d.id, label: d.nome })) : [];
  return (
    <div className="pp-context">
      <Select label="Unidade de ensino" accent icon="ctx-unidade" placeholder="Selecione Unidade de Ensino..." width={253}
        value={ctx.unidadeId} options={unidades.map(u => ({ value: u.id, label: u.nome }))}
        onChange={v => setCtx({ unidadeId: v, periodoId: ctx.periodoId })} />
      <Select label="Turma" accent icon="ctx-turma" placeholder="Selecione Turma..." width={203} disabled={!ctx.unidadeId}
        value={ctx.turmaId} options={turmasOpts}
        onChange={v => { const d = lotacao[v]; setCtx({ ...ctx, turmaId: v, disciplinaId: d?.length === 1 ? d[0] : undefined }); }} />
      <Select label="Disciplina" accent icon="ctx-disciplina" placeholder="Selecione Disciplina..." width={203} disabled={!ctx.turmaId}
        value={ctx.disciplinaId} options={discOpts} onChange={v => setCtx({ ...ctx, disciplinaId: v })} />
      <Select label="Período" accent icon="ctx-periodo" placeholder="Selecione Período..." width={183}
        value={ctx.periodoId} options={periodos.map(p => ({ value: p.id, label: p.nome }))} onChange={v => setCtx({ ...ctx, periodoId: v })} />
      <IconButton variant="solid" icon="swap" label="Trocar turma rapidamente" onClick={onOpenSwitch} className="pp-context__swap" />
    </div>
  );
}

/** "Onde você quer trabalhar agora?" — atalho para trocar todo o contexto num clique. */
export function QuickSwitch({ open, onClose, onPick, ctx }: { open: boolean; onClose: () => void; onPick: (c: Contexto) => void; ctx: Contexto }) {
  const [q, setQ] = useState('');
  const combos = turmas.flatMap(t => (lotacao[t.id] ?? []).map(dId => ({ t, d: disciplinas.find(x => x.id === dId)! })));
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const visible = combos.filter(({ t, d }) => !q || norm(`${t.nome} ${t.turno} ${d.nome} ${unidades.find(u => u.id === t.unidadeId)!.nome}`).includes(norm(q)));
  return (
    <Modal open={open} onClose={onClose} title="Onde você quer trabalhar agora?" subtitle="Escolha a turma. O período atual já vem selecionado." width={560}>
      <SearchField value={q} onChange={setQ} placeholder="Digite turma, escola ou disciplina..." label="Buscar turma" />
      {unidades.map(u => {
        const list = visible.filter(v => v.t.unidadeId === u.id);
        if (!list.length) return null;
        return (
          <section key={u.id} className="pp-switch-group">
            <h3>{u.nome}</h3>
            <div className="pp-switch-grid">
              {list.map(({ t, d }) => {
                const on = ctx.turmaId === t.id && ctx.disciplinaId === d.id;
                return (
                  <button key={t.id + d.id} type="button" className={`pp-switch-card ${on ? 'is-on' : ''}`} onClick={() => { onPick({ unidadeId: u.id, turmaId: t.id, disciplinaId: d.id, periodoId: 'b4' }); onClose(); }}>
                    <span className="pp-switch-card__badge">{t.nome.replace(/º ANO /, '')}</span>
                    <span className="pp-switch-card__txt"><b>{t.nome} · {t.turno}</b><small>{d.nome}</small></span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      {visible.length === 0 && <p className="pp-note">Nenhuma turma encontrada.</p>}
    </Modal>
  );
}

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

/* ============================================================= TopBar */
export function TopBar(props: { ctx: Contexto; setCtx: (c: Contexto) => void; onOpenSwitch: () => void; onOpenMenu: () => void }) {
  const t = turmas.find(x => x.id === props.ctx.turmaId);
  const d = disciplinas.find(x => x.id === props.ctx.disciplinaId);
  return (
    <header className="pp-topbar">
      <IconButton variant="plain" icon="sidebar-collapse" iconSize={18} label="Abrir menu" onClick={props.onOpenMenu} className="pp-topbar__menu" />
      <ContextBar {...props} />
      <button type="button" className="pp-context-compact" onClick={props.onOpenSwitch}>
        <Icon name="ctx-turma" size={15} />
        <span>{t ? `${t.nome}${d ? ` · ${d.nome}` : ''}` : 'Escolher turma'}</span>
        <Icon name="chevron-down" size={9} className="pp-select__chevron" />
      </button>
      <span className="pp-topbar__spacer" />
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
