import { useCallback, useEffect, useState } from 'react';
import { Footer, NAV, QuickSwitch, Sidebar, TopBar, type Contexto, type NavKey } from './components/layout';
import { LessonDrawer } from './components/LessonDrawer';
import type { AbaAula } from './components/LessonCard';
import { AgendaPage } from './pages/AgendaPage';
import { gerarAulas, statusDaAula, type Aula } from './lib/agenda';

const ROTAS: NavKey[] = ['inicio', 'agenda', 'planejamentos', 'avaliacoes', 'notas', 'grade', 'antropometria', 'relatorios', 'atividades'];
const rotaAtual = (): NavKey => { const h = window.location.hash.replace('#/', '') as NavKey; return ROTAS.includes(h) ? h : 'agenda'; };

export function App() {
  const [rota, setRota] = useState<NavKey>(rotaAtual);
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 1180px)').matches);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ctx, setCtx] = useState<Contexto>({ periodoId: 'b4' });
  const [switchOpen, setSwitchOpen] = useState(false);
  const [edits, setEdits] = useState<Record<string, Aula>>({});
  const [aberta, setAberta] = useState<{ id: string; aba: AbaAula } | null>(null);

  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const h = () => setIsMobile(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  useEffect(() => { const h = () => setRota(rotaAtual()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const navigate = (k: NavKey) => { window.location.hash = `#/${k}`; };

  const aulasEntre = useCallback((ini: Date, fim: Date) => gerarAulas(ini, fim).map(a => edits[a.id] ?? a), [edits]);

  const openAula = (a: Aula, aba?: AbaAula) => {
    const st = statusDaAula(a);
    const def: AbaAula = aba ?? (st.tempo === 'agora' ? 'chamada' : st.plano.estado === 'pendente' ? 'plano' : st.conteudo.estado === 'pendente' ? 'conteudo' : st.faltas.estado === 'pendente' ? 'chamada' : 'plano');
    setEdits(e => (e[a.id] ? e : { ...e, [a.id]: a }));
    setAberta({ id: a.id, aba: def });
  };
  const aulaAberta = aberta ? edits[aberta.id] ?? null : null;

  const titulo = NAV.flatMap(n => [n, ...(n.children ?? [])]).find(n => n.key === rota)?.label;

  return (
    <div className={`pp-app ${collapsed && !isMobile ? 'is-collapsed' : ''}`}>
      <Sidebar current={rota} onNavigate={navigate} collapsed={collapsed && !isMobile} onToggle={() => setCollapsed(c => !c)} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="pp-main">
        <TopBar ctx={ctx} setCtx={setCtx} onOpenSwitch={() => setSwitchOpen(true)} onOpenMenu={() => setMobileOpen(true)} />
        <main className="pp-content">
          {rota === 'agenda' && <AgendaPage aulasEntre={aulasEntre} ctx={ctx} setCtx={setCtx} onOpen={openAula} onOpenSwitch={() => setSwitchOpen(true)} />}
          {rota !== 'agenda' && (
            <div className="pp-page">
              <div className="pp-page__head"><div><h1 className="pp-page__title">{titulo}</h1><p className="pp-page__subtitle">Tela ainda não prototipada. Nesta etapa, só a Agenda está pronta.</p></div></div>
              <div className="pp-panel pp-empty"><h3>Em breve</h3><p>Use o menu para voltar à Agenda.</p></div>
            </div>
          )}
        </main>
        <Footer />
      </div>
      <QuickSwitch open={switchOpen} onClose={() => setSwitchOpen(false)} onPick={setCtx} ctx={ctx} />
      <LessonDrawer aula={aulaAberta} aba={aberta?.aba ?? 'plano'} onChangeAba={aba => setAberta(x => (x ? { ...x, aba } : x))}
        onClose={() => setAberta(null)} onSave={a => setEdits(e => ({ ...e, [a.id]: a }))} />
    </div>
  );
}
