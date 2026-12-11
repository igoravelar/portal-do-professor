import { useCallback, useEffect, useRef, useState } from 'react';
import { CONTA, Footer, Sidebar, TopBar, rotuloAba, rotuloDe, type Aba, type NavKey } from './components/layout';
import type { Contexto } from './components/contexto';
import { LessonDrawer } from './components/LessonDrawer';
import { Modal, useToast } from './components/overlays';
import { Button } from './components/controls';
import { Icon } from './components/Icon';
import { PendenciaProvider, type Pendencia } from './lib/pendencias';
import type { AbaAula } from './components/LessonCard';
import { AgendaPage } from './pages/AgendaPage';
import { PlanejamentosPage } from './pages/PlanejamentosPage';
import { AntropometriaPage } from './pages/AntropometriaPage';
import { NotasPage } from './pages/NotasPage';
import { RelatorioPage } from './pages/RelatorioPage';
import { BibliotecaPage } from './pages/BibliotecaPage';
import { InicioPage } from './pages/InicioPage';
import { AlterarSenhaPage, MeusDadosPage, NotificacoesPage, TutoriaisPage } from './pages/ContaPages';
import { NotificacoesProvider } from './lib/notificacoes';
import { RELATORIOS, ehRelatorio } from './lib/relatorios';
import { gerarAulas, statusDaAula, toISO, type Aula } from './lib/agenda';
import { periodos } from './data/mock';
import { EscolhaPerfil } from './components/EscolhaPerfil';
import { PERFIS, perfilSalvo, perfisSalvos, salvarPerfil, type Perfil } from './lib/perfil';

const ROTAS: NavKey[] = ['inicio', 'agenda', 'planejamentos', 'avaliacoes', 'notas', 'antropometria', 'relatorios', 'biblioteca', ...CONTA.map(c => c.key), 'notificacoes', ...RELATORIOS.map(r => r.key)];
const rotaDoHash = (): NavKey => { const h = window.location.hash.replace('#/', '').split('/')[0] as NavKey; return ROTAS.includes(h) ? h : 'inicio'; };
const CTX_INICIAL: Contexto = { ano: '2026', periodoId: 'b4' };

/* Cada clique no menu abre uma NOVA aba (instância) da tela — dá para ter dois
   Planejamentos lado a lado para comparar ou copiar planos. Cada aba guarda o
   seu próprio contexto (ano, escola, turma, disciplina, período) e fica
   montada enquanto aberta, então o que foi feito nela não se perde ao trocar. */
type Instancia = Aba & { ctx: Contexto; aulaInicial?: string; arquivoInicial?: string };
// id único por aba (não depende de contador: recarregar o código no desenvolvimento não pode repetir ids)
const idUnico = (rota: NavKey) => `${rota}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const nova = (rota: NavKey, lista: Instancia[], ctx: Contexto): Instancia => {
  const usados = new Set(lista.filter(a => a.rota === rota).map(a => a.n));
  let n = 1; while (usados.has(n)) n++; // menor número livre: fechou a 3, a próxima volta a ser 3
  return { id: idUnico(rota), rota, n, ctx: { ...ctx } };
};

export function App() {
  /* perfil de acesso: sem perfil escolhido, o menu e a área de conteúdo ficam vazios atrás da modal de escolha */
  const [perfis] = useState<Perfil[]>(perfisSalvos);
  const [perfil, setPerfil] = useState<Perfil | null>(perfilSalvo);
  const toast = useToast();
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 1180px)').matches);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [abas, setAbas] = useState<Instancia[]>(() => { const r = rotaDoHash(); return r === 'inicio' || perfil !== 'professor' ? [] : [nova(r, [], CTX_INICIAL)]; });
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
  const abrir = (k: NavKey, ctx?: Contexto) => {
    if (k === 'inicio') { setAtiva('inicio'); return; }
    const jaAberta = (CONTA.some(c => c.key === k) || k === 'notificacoes') && abas.find(a => a.rota === k); // telas da conta e Notificações: uma aba só
    if (jaAberta) { setAtiva(jaAberta.id); return; }
    const inst = nova(k, abas, ctx ? { ...CTX_INICIAL, ...ctx } : abaAtiva?.ctx ?? CTX_INICIAL); // a nova aba herda o contexto da aba em uso (ou o pedido, ex.: alerta do Início)
    setAbas(a => [...a, inst]);
    setAtiva(inst.id);
  };
  /* ---------- alterações não salvas: cada tela se registra pela id da aba */
  const pend = useRef(new Map<string, () => Pendencia>()).current;
  const regs = useRef(new Map<string, { id: string; mapa: typeof pend }>()).current;
  const registro = (id: string) => { if (!regs.has(id)) regs.set(id, { id, mapa: pend }); return regs.get(id)!; };
  const pendenteDe = (id: string) => { const p = pend.get(id)?.(); return p?.sujo ? p : null; };
  const [fechando, setFechando] = useState<{ ids: string[]; sujas: string[]; depois?: () => void } | null>(null);

  const fecharJa = (ids: string[]) => {
    const i = abas.findIndex(a => a.id === ativa);
    const resto = abas.filter(a => !ids.includes(a.id));
    ids.forEach(id => regs.delete(id));
    setAbas(resto);
    if (ids.includes(ativa)) { // vizinha da direita, depois da esquerda, ou Início
      const dir = abas.slice(i + 1).find(a => !ids.includes(a.id)), esq = abas.slice(0, i).reverse().find(a => !ids.includes(a.id));
      setAtiva(dir?.id ?? esq?.id ?? 'inicio');
    }
  };
  const fechar = (id: string) => {
    if (pendenteDe(id)) { setAtiva(id); setFechando({ ids: [id], sujas: [id] }); return; } // mostra a tela e pergunta antes
    fecharJa([id]);
  };
  const fecharTodas = (depois?: () => void) => {
    const sujas = abas.filter(a => pendenteDe(a.id)).map(a => a.id);
    if (sujas.length) { setAtiva(sujas[0]); setFechando({ ids: abas.map(a => a.id), sujas, depois }); return; }
    fecharJa(abas.map(a => a.id)); depois?.();
  };
  /** Entra com um perfil (modal) ou troca pelo menu do usuário: as abas do outro perfil fecham (perguntando se algo não foi salvo). */
  const entrarComo = (p: Perfil) => { salvarPerfil(p); setPerfil(p); setAtiva('inicio'); };
  const trocarPerfil = (p: Perfil) => fecharTodas(() => {
    entrarComo(p);
    toast(`Você está acessando como ${PERFIS.find(x => x.key === p)!.rotulo}.`);
  });
  // recarregar ou fechar o navegador com algo não salvo: aviso padrão do navegador
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if ([...pend.keys()].some(id => pendenteDe(id))) { e.preventDefault(); e.returnValue = ''; } };
    addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h);
  }); // eslint-disable-line react-hooks/exhaustive-deps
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
  /** Drawer da aula › Editar plano: abre Planejamentos nessa aula (turma, disciplina e período dela). */
  const editarPlano = (x: Aula) => {
    setAberta(null);
    const periodoId = periodos.find(p => x.data >= p.inicio && x.data <= p.fim)?.id ?? CTX_INICIAL.periodoId;
    const inst = { ...nova('planejamentos', abas, { ano: x.data.slice(0, 4), unidadeId: x.unidadeId, turmaId: x.turmaId, disciplinaId: x.disciplinaId, periodoId }), aulaInicial: x.id };
    setAbas(a => [...a, inst]);
    setAtiva(inst.id);
  };

  const pagina = (a: Instancia | null) => {
    const k = a?.rota ?? 'inicio';
    if (!perfil) return null; // atrás da modal de escolha: área de conteúdo em branco
    if (perfil === 'coordenador') return (
      <div className="pp-page">
        <div className="pp-page__head"><div><h1 className="pp-page__title">Portal do Coordenador</h1><p className="pp-page__subtitle">Acompanhamento das turmas e dos professores da escola.</p></div></div>
        <div className="pp-panel pp-coord-vazio">
          <span className="pp-escolha__icone" aria-hidden><Icon name="perfil-coordenador" size={32} /></span>
          <h3>Telas do coordenador em construção</h3>
          <p>As telas deste perfil serão desenhadas nas próximas etapas. Para voltar às suas aulas, troque para Professor no menu do usuário.</p>
        </div>
      </div>
    );
    if (a && k === 'agenda') return <AgendaPage aulasEntre={aulasEntre} ctx={a.ctx} setCtx={setCtxDe(a.id)} onOpen={openAula} />;
    if (a && k === 'planejamentos') return <PlanejamentosPage ctx={a.ctx} setCtx={setCtxDe(a.id)} aulasEntre={aulasEntre} onSalvar={salvarAulas} onNovaAula={x => setExtras(e => [...e, x])} aulaInicial={a.aulaInicial} />;
    if (a && k === 'antropometria') return <AntropometriaPage ctx={a.ctx} setCtx={setCtxDe(a.id)} />;
    if (k === 'inicio') return <InicioPage aulasEntre={aulasEntre} onOpen={openAula} abrir={abrir} />;
    if (a && k === 'biblioteca') return <BibliotecaPage arquivoInicial={a.arquivoInicial} />;
    if (a && k === 'meus-dados') return <MeusDadosPage />;
    if (a && k === 'alterar-senha') return <AlterarSenhaPage />;
    if (a && k === 'tutoriais') return <TutoriaisPage />;
    if (a && k === 'notificacoes') return <NotificacoesPage />;
    if (a && ehRelatorio(k)) return <RelatorioPage rel={k} ctx={a.ctx} setCtx={setCtxDe(a.id)} />;
    if (a && k === 'notas') return <NotasPage ctx={a.ctx} setCtx={setCtxDe(a.id)} aulasEntre={aulasEntre} onAbrirAula={x => openAula(x, 'chamada')} />;
    return (
      <div className="pp-page">
        <div className="pp-page__head"><div><h1 className="pp-page__title">{rotuloDe(k)}</h1><p className="pp-page__subtitle">Tela ainda não prototipada. Nesta etapa, estão prontos a Agenda, Planejamentos, Notas e conceitos, Antropometria, os Relatórios e o Acervo Digital.</p></div></div>
        <div className="pp-panel pp-empty"><h3>Em breve</h3><p>Use o menu para abrir a Agenda, Planejamentos ou Avaliações › Notas e conceitos / Antropometria.</p></div>
      </div>
    );
  };

  return (
    <NotificacoesProvider onVerTodas={() => abrir('notificacoes')} onAbrirArquivo={nome => {
      // notificação do Acervo Digital: nova aba do Acervo já na pasta do arquivo, com a prévia aberta
      const inst = { ...nova('biblioteca', abas, abaAtiva?.ctx ?? CTX_INICIAL), arquivoInicial: nome };
      setAbas(x => [...x, inst]); setAtiva(inst.id);
    }}>
    <div className={`pp-app ${collapsed && !isMobile ? 'is-collapsed' : ''}`}>
      <Sidebar key={perfil ?? 'nenhum'} perfil={perfil} perfis={perfis} onTrocarPerfil={trocarPerfil} current={rota} onNavigate={abrir} collapsed={collapsed && !isMobile} onToggle={() => setCollapsed(c => !c)} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="pp-main">
        <TopBar abas={abas} ativa={ativa} onIr={setAtiva} onFechar={fechar} onFecharTodas={() => fecharTodas()} onOpenMenu={() => setMobileOpen(true)} />
        <main className="pp-content">
          <div className="pp-tabpage" hidden={ativa !== 'inicio'}>{pagina(null)}</div>
          {abas.map(a => <div key={a.id} className="pp-tabpage" hidden={a.id !== ativa}><PendenciaProvider value={registro(a.id)}>{pagina(a)}</PendenciaProvider></div>)}
        </main>
        <Footer />
      </div>
      {fechando && (() => {
        const sujas = fechando.sujas.map(id => ({ a: abas.find(x => x.id === id)!, p: pendenteDe(id) })).filter(x => x.a && x.p);
        const bloqueio = sujas.find(x => x.p!.bloqueio)?.p!.bloqueio;
        const prosseguir = (salvar: boolean) => { if (salvar) sujas.forEach(x => x.p!.salvar()); const { ids, depois } = fechando; setFechando(null); fecharJa(ids); depois?.(); };
        return (
          <Modal open onClose={() => setFechando(null)} title="Salvar as alterações?" width={500}
            footer={<>
              <Button variant="secondary" size="sm" onClick={() => setFechando(null)}>Voltar</Button>
              <Button variant="secondary" size="sm" icon="desfazer" onClick={() => prosseguir(false)}>Não salvar e fechar</Button>
              <Button size="sm" icon="salvar" disabled={!!bloqueio} onClick={() => prosseguir(true)}>Sim, salvar e fechar</Button>
            </>}>
            <div className="pp-confirma">
              <span className="pp-confirma__icone is-aviso" aria-hidden><Icon name="salvar" size={15} /></span>
              <div className="pp-confirma__txt">
                {sujas.length === 1
                  ? <p>A tela <b>{rotuloAba(sujas[0].a)}</b> tem {sujas[0].p!.resumo} que ainda não {/^1 /.test(sujas[0].p!.resumo) ? 'foi salva' : 'foram salvas'}.</p>
                  : <><p>Estas telas têm alterações que ainda não foram salvas:</p><ul>{sujas.map(x => <li key={x.a.id}><b>{rotuloAba(x.a)}</b>: {x.p!.resumo}</li>)}</ul></>}
                <p className="pp-plan__modal-txt pp-avisobox">Se fechar sem salvar, {sujas.length === 1 ? 'essas alterações serão perdidas' : 'as alterações dessas telas serão perdidas'}.{bloqueio ? <> Para salvar, antes resolva: {bloqueio}</> : null}</p>
              </div>
            </div>
          </Modal>
        );
      })()}
      {!perfil && <EscolhaPerfil nome="Ana" perfis={perfis} onAcessar={entrarComo} />}
      <LessonDrawer aula={aulaAberta} aba={aberta?.aba ?? 'plano'} onChangeAba={aba => setAberta(x => (x ? { ...x, aba } : x))}
        onClose={() => setAberta(null)} onSave={a => setEdits(e => ({ ...e, [a.id]: a }))} onEditarPlano={editarPlano} />
    </div>
    </NotificacoesProvider>
  );
}
