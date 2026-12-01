import { useCallback, useEffect, useState } from 'react';
import { Footer, Sidebar, TopBar, rotuloDe, type Aba, type NavKey } from './components/layout';
import type { Contexto } from './components/contexto';
import { LessonDrawer } from './components/LessonDrawer';
import type { AbaAula } from './components/LessonCard';
import { AgendaPage } from './pages/AgendaPage';
import { PlanejamentosPage } from './pages/PlanejamentosPage';
import { AntropometriaPage } from './pages/AntropometriaPage';
import { NotasPage } from './pages/NotasPage';
import { gerarAulas, statusDaAula, toISO, type Aula } from './lib/agenda';

const ROTAS: NavKey[] = ['inicio', 'agenda', 'planejamentos', 'avaliacoes', 'notas', 'grade', 'antropometria', 'relatorios', 'atividades'];
const rotaDoHash = (): NavKey => { const h = window.location.hash.replace('#/', '').split('/')[0] as NavKey; return ROTAS.includes(h) ? h : 'agenda'; };
const CTX_INICIAL: Contexto = { ano: '2026', periodoId: 'b4' };

/* Cada clique no menu abre uma NOVA aba (instância) da tela — dá para ter dois
   Planejamentos lado a lado para comparar ou copiar planos. Cada aba guarda o
   seu próprio contexto (ano, escola, turma, disciplina, período) e fica
   montada enquanto aberta, então o que foi feito nela não se perde ao trocar. */
type Instancia = Aba & { ctx: Contexto };
// id único por aba (não depende de contador: recarregar o código no desenvolvimento não pode repetir ids)
const idUnico = (rota: NavKey) => `${rota}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const nova = (rota: NavKey, lista: Instancia[], ctx: Contexto): Instancia => {
  const usados = new Set(lista.filter(a => a.rota === rota).map(a => a.n));
  let n = 1; while (usados.has(n)) n++; // menor número livre: fechou a 3, a próxima volta a ser 3
  return { id: idUnico(rota), rota, n, ctx: { ...ctx } };
};

export function App() {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 1180px)').matches);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [abas, setAbas] = useState<Instancia[]>(() => { const r = rotaDoHash(); return r === 'inicio' ? [] : [nova(r, [], CTX_INICIAL)]; });
  const [ativa, setAtiva] = useState<string>(() => abas[0]?.id ?? 'inicio');
  const abaAtiva = abas.find(a => a.id === ativa);
  const rota: NavKey = abaAtiva?.rota ?? 'inicio';
  useEffect(() => { history.replaceState(null, '', `#/${rota}`); }, [rota]);

  const [edits, setEdits] = useState<Record<string, Aula>>({});
  const [extras, setExtras] = useState<Aula[]>([]); // aulas criadas fora da grade (Planejamentos › Nova aula)
  const [aberta, setAberta] = useState<{ id: string; aba: AbaAula } | null>(null);

  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const h = () => setIsMobile(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);

  /** Menu: sempre abre uma nova aba da tela (Início só ativa a aba fixa). */
  const abrir = (k: NavKey) => {
    if (k === 'inicio') { setAtiva('inicio'); return; }
    const inst = nova(k, abas, abaAtiva?.ctx ?? CTX_INICIAL); // a nova aba herda o contexto da aba em uso
    setAbas(a => [...a, inst]);
    setAtiva(inst.id);
  };
  const fechar = (id: string) => {
    const i = abas.findIndex(a => a.id === id);
    const resto = abas.filter(a => a.id !== id);
    setAbas(resto);
    if (ativa === id) setAtiva(resto[i]?.id ?? resto[i - 1]?.id ?? 'inicio'); // vizinha da direita, depois da esquerda, ou Início
  };
  const fecharTodas = () => { setAbas([]); setAtiva('inicio'); };
  const setCtxDe = (id: string) => (c: Contexto) => setAbas(as => as.map(a => (a.id === id ? { ...a, ctx: { ano: a.ctx.ano, ...c } } : a)));

  const aulasEntre = useCallback((ini: Date, fim: Date) => {
    const de = toISO(ini), ate = toISO(fim);
    return [...gerarAulas(ini, fim), ...extras.filter(a => a.data >= de && a.data <= ate)]
      .map(a => edits[a.id] ?? a)
      .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));
  }, [edits, extras]);
  const salvarAulas = useCallback((as: Aula[]) => setEdits(e => { const n = { ...e }; for (const a of as) n[a.id] = a; return n; }), []);

  const openAula = (a: Aula, aba?: AbaAula) => {
    const st = statusDaAula(a);
    const def: AbaAula = aba ?? (st.tempo === 'agora' ? 'chamada' : st.plano.estado === 'pendente' ? 'plano' : st.conteudo.estado === 'pendente' ? 'conteudo' : st.faltas.estado === 'pendente' ? 'chamada' : 'plano');
    setEdits(e => (e[a.id] ? e : { ...e, [a.id]: a }));
    setAberta({ id: a.id, aba: def });
  };
  const aulaAberta = aberta ? edits[aberta.id] ?? null : null;

  const pagina = (a: Instancia | null) => {
    const k = a?.rota ?? 'inicio';
    if (a && k === 'agenda') return <AgendaPage aulasEntre={aulasEntre} ctx={a.ctx} setCtx={setCtxDe(a.id)} onOpen={openAula} />;
    if (a && k === 'planejamentos') return <PlanejamentosPage ctx={a.ctx} setCtx={setCtxDe(a.id)} aulasEntre={aulasEntre} onSalvar={salvarAulas} onNovaAula={x => setExtras(e => [...e, x])} />;
    if (a && k === 'antropometria') return <AntropometriaPage ctx={a.ctx} setCtx={setCtxDe(a.id)} />;
    if (a && k === 'notas') return <NotasPage ctx={a.ctx} setCtx={setCtxDe(a.id)} aulasEntre={aulasEntre} onAbrirAula={x => openAula(x, 'chamada')} />;
    return (
      <div className="pp-page">
        <div className="pp-page__head"><div><h1 className="pp-page__title">{rotuloDe(k)}</h1><p className="pp-page__subtitle">Tela ainda não prototipada. Nesta etapa, estão prontos a Agenda, Planejamentos, Notas e conceitos e Antropometria.</p></div></div>
        <div className="pp-panel pp-empty"><h3>Em breve</h3><p>Use o menu para abrir a Agenda, Planejamentos ou Avaliações › Notas e conceitos / Antropometria.</p></div>
      </div>
    );
  };

  return (
    <div className={`pp-app ${collapsed && !isMobile ? 'is-collapsed' : ''}`}>
      <Sidebar current={rota} onNavigate={abrir} collapsed={collapsed && !isMobile} onToggle={() => setCollapsed(c => !c)} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="pp-main">
        <TopBar abas={abas} ativa={ativa} onIr={setAtiva} onFechar={fechar} onFecharTodas={fecharTodas} onOpenMenu={() => setMobileOpen(true)} />
        <main className="pp-content">
          <div className="pp-tabpage" hidden={ativa !== 'inicio'}>{pagina(null)}</div>
          {abas.map(a => <div key={a.id} className="pp-tabpage" hidden={a.id !== ativa}>{pagina(a)}</div>)}
        </main>
        <Footer />
      </div>
      <LessonDrawer aula={aulaAberta} aba={aberta?.aba ?? 'plano'} onChangeAba={aba => setAberta(x => (x ? { ...x, aba } : x))}
        onClose={() => setAberta(null)} onSave={a => setEdits(e => ({ ...e, [a.id]: a }))} />
    </div>
  );
}
