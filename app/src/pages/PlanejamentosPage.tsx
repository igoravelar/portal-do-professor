import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Icon } from '../components/Icon';
import { Button, RadioGroup, SearchField, Select, TextField, useClickOutside } from '../components/controls';
import { Modal, useToast } from '../components/overlays';
import { DoubleCheck } from '../components/LessonCard';
import { ContextoModal, ContextoPagina, type Contexto } from '../components/contexto';
import { usePendencia } from '../lib/pendencias';
import { disciplinas, periodos, turmas, unidades } from '../data/mock';
import { addDays, feriado, fromISO, MESES, minutes, pad, startOfWeek, toISO, TODAY, type Aula } from '../lib/agenda';
import {
  CONFIG_ESCOLA, cadeia, matrizDa, ordenar, planoDe, rascunhoDe, semConteudo, subarvore,
  type CampoPlano, type Matriz, type Rascunho, type Topico,
} from '../lib/planejamento';

const DIAS_LONGOS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const DIAS_MINI = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const dataLonga = (iso: string) => { const d = fromISO(iso); return `${DIAS_LONGOS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const dataCurta = (iso: string) => { const d = fromISO(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dataResumida = (iso: string) => { const d = fromISO(iso); const m = MESES[d.getMonth()].slice(0, 3); return `${d.getDate()} ${m[0].toUpperCase()}${m.slice(1)} (${DIAS_CURTOS_PT[d.getDay()]})`; };
const LIM = { m: [260, 560], c: [240, 560], topicos: 320 } as const; // px: mín/máx da Matriz e do Detalhamento; mínimo dos Tópicos
const DIAS_CURTOS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const statusTxt = (a: Aula) => (a.plano ? (a.plano.rejeicao ? 'Rejeitado' : a.plano.validado ? 'Validado' : 'Aguardando validação') : 'Sem plano');

type Props = {
  ctx: Contexto;
  setCtx: (c: Contexto) => void;
  aulasEntre: (ini: Date, fim: Date) => Aula[];
  aulaInicial?: string;
  onSalvar: (aulas: Aula[]) => void;
  onNovaAula: (a: Aula) => void;
};

export function PlanejamentosPage({ ctx, setCtx, aulasEntre, onSalvar, onNovaAula, aulaInicial }: Props) {
  const inicial = useRef(aulaInicial); // aberta pelo drawer da Agenda: começa nessa aula
  const chaveInicial = useRef(`${ctx.ano}|${ctx.unidadeId}|${ctx.turmaId}|${ctx.disciplinaId}|${ctx.periodoId}`);
  const [trocando, setTrocando] = useState(false); // janela de contexto, sobre a área dos containers
  /* Larguras ajustáveis: Matriz (m) e Detalhamento (c); os Tópicos ocupam o resto.
     Limites evitam que as colunas se encavalem. */
  const [work, setWork] = useState<HTMLDivElement | null>(null);
  const [larg, setLarg] = useState({ m: 340, c: 320, ajustado: false });
  const limitar = (lado: 'm' | 'c', px: number, l: { m: number; c: number }, total: number) => {
    const outro = lado === 'm' ? l.c : l.m;
    const min = lado === 'm' ? LIM.m[0] : LIM.c[0];
    const max = Math.min(lado === 'm' ? LIM.m[1] : LIM.c[1], total - outro - LIM.topicos);
    return Math.round(Math.max(min, Math.min(max, px)));
  };
  const padrao = (total: number) => { const base = { m: total * 0.3, c: total * 0.28 }; const m = limitar('m', base.m, base, total); return { m, c: limitar('c', base.c, { m, c: base.c }, total) }; };
  useEffect(() => { // larguras iniciais pela tela; ao redimensionar a janela, mantém dentro dos limites
    if (!work) return;
    const ro = new ResizeObserver(() => {
      const total = work.clientWidth; if (!total) return;
      setLarg(l => {
        if (!l.ajustado) return { ...padrao(total), ajustado: false };
        const c = limitar('c', l.c, l, total); const m = limitar('m', l.m, { m: l.m, c }, total);
        return m === l.m && c === l.c ? l : { m, c, ajustado: true };
      });
    });
    ro.observe(work); return () => ro.disconnect();
  }, [work]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrastar = (lado: 'm' | 'c', px: number | null) => setLarg(l => {
    const total = work?.clientWidth ?? 1200;
    if (px === null) { const d = padrao(total); return { ...l, [lado]: d[lado] }; } // duplo clique: volta ao padrão
    return { ...l, [lado]: limitar(lado, px, l, total), ajustado: true };
  });
  const toast = useToast();
  const turma = turmas.find(t => t.id === ctx.turmaId && t.unidadeId === ctx.unidadeId);
  const disc = disciplinas.find(d => d.id === ctx.disciplinaId);
  const cfg = ctx.unidadeId ? CONFIG_ESCOLA[ctx.unidadeId] : undefined;
  const etapa: 'filtros' | 'disciplina' | 'pronto' = !ctx.ano || !ctx.unidadeId || !turma ? 'filtros' : !disc ? 'disciplina' : 'pronto';

  /* ---------- aulas da turma/disciplina no ano letivo e no período */
  const ano = Number(ctx.ano ?? 2026);
  // todas as aulas do professor no ano (para replicar o plano em outras turmas e disciplinas)
  const aulasProfAno = useMemo(() => (etapa === 'pronto' ? aulasEntre(new Date(ano, 0, 1), new Date(ano, 11, 31)) : []), [etapa, ano, aulasEntre]);
  const aulasAno = useMemo(() => (etapa === 'pronto'
    ? aulasEntre(new Date(ano, 0, 1), new Date(ano, 11, 31)).filter(a => a.turmaId === turma!.id && a.disciplinaId === disc!.id)
    : []), [etapa, ano, turma, disc, aulasEntre]);
  const periodo = periodos.find(p => p.id === ctx.periodoId);
  const aulas = periodo ? aulasAno.filter(a => a.data >= periodo.inicio && a.data <= periodo.fim) : aulasAno;

  const [aulaId, setAulaId] = useState<string | null>(null);
  const chave = `${ctx.ano}|${ctx.unidadeId}|${ctx.turmaId}|${ctx.disciplinaId}|${ctx.periodoId}`;
  useEffect(() => { // ao trocar o filtro, abre a próxima aula (ou a última do período)
    // vale só para o contexto com que a aba abriu (não zera aqui: o StrictMode roda o efeito duas vezes)
    if (inicial.current && chaveInicial.current !== chave) inicial.current = undefined;
    const alvo = inicial.current ? aulas.find(a => a.id === inicial.current) : undefined;
    const prox = alvo ?? aulas.find(a => a.data >= toISO(TODAY)) ?? aulas[aulas.length - 1];
    setAulaId(prox?.id ?? null);
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const aula = aulas.find(a => a.id === aulaId) ?? null;
  const idx = aula ? aulas.indexOf(aula) : -1;

  /* ---------- matriz e rascunho */
  const { matriz, motivo } = useMemo(() => (etapa === 'pronto' ? matrizDa(ctx.unidadeId!, ctx.turmaId!, ctx.disciplinaId!) : { matriz: null, motivo: undefined }), [etapa, ctx.unidadeId, ctx.turmaId, ctx.disciplinaId]);
  const semMatriz = etapa === 'pronto' && !cfg?.matriz;
  const baseKey = aula ? `${aula.id}:${JSON.stringify(aula.plano)}` : '';
  const base = useMemo(() => (aula && cfg ? rascunhoDe(aula, cfg, matriz) : null), [baseKey, cfg, matriz]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ed, setEd] = useState<{ k: string; r: Rascunho } | null>(null);
  const draft = ed && ed.k === baseKey ? ed.r : base;
  const sujo = !!draft && !!base && JSON.stringify(draft) !== JSON.stringify(base);
  const mudar = (f: (r: Rascunho) => Rascunho) => draft && setEd({ k: baseKey, r: f(draft) });

  const [recente, setRecente] = useState<string | null>(null);
  const [raiz, setRaiz] = useState<HTMLDivElement | null>(null);
  const [recolhidos, setRecolhidos] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!recente) return;
    raiz?.querySelector(`[data-tn="${recente}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = setTimeout(() => setRecente(null), 1400);
    return () => clearTimeout(t);
  }, [recente, raiz]);

  const adicionar = (id: string) => {
    if (!matriz || !draft) return;
    const ids = cadeia(matriz, id);
    mudar(r => ({ ...r, topicos: ordenar(matriz, new Set([...r.topicos, ...ids])) }));
    setRecolhidos(s => { const n = new Set(s); ids.forEach(x => n.delete(x)); return n; }); // abre o caminho até o novo tópico
    setRecente(id);
  };
  const remover = (id: string) => {
    if (!matriz) return;
    const fora = new Set(subarvore(matriz, id));
    mudar(r => ({ ...r, topicos: r.topicos.filter(x => !fora.has(x)) }));
  };

  /* ---------- confirmações e janelas */
  const [confirmar, setConfirmar] = useState<null | { titulo: string; texto: string; ok: string; acao: () => void; tom?: 'perigo'; salvarE?: { acao: () => void; pode: boolean } }>(null);
  const [replicando, setReplicando] = useState(false);
  const [criando, setCriando] = useState(false);
  const comCuidado = (acao: () => void) => {
    if (!sujo) { acao(); return; }
    setConfirmar({ titulo: 'Descartar alterações?', texto: 'O plano desta aula tem alterações que ainda não foram salvas.', ok: 'Descartar e continuar', acao: () => { setEd(null); acao(); },
      salvarE: { pode: !vazio, acao: () => { salvar(); acao(); } } });
  };
  const irPara = (id: string) => comCuidado(() => setAulaId(id));

  const salvar = () => {
    if (!aula || !draft) return;
    onSalvar([{ ...aula, plano: planoDe(draft, matriz) }]);
    setEd(null);
    toast(aula.plano?.validado || aula.plano?.rejeicao ? 'Plano salvo. Ele volta para a validação do coordenador.' : 'Plano salvo. Aguardando validação do coordenador.');
  };
  const limpar = () => setConfirmar({
    titulo: 'Limpar o plano desta aula?', tom: 'perigo', ok: 'Limpar e salvar',
    texto: `O plano de ${aula ? dataLonga(aula.data).toLowerCase() : ''} será salvo com todos os ${matriz ? 'tópicos e ' : ''}campos limpos. Esta ação não pode ser desfeita.`,
    acao: () => { if (aula) { onSalvar([{ ...aula, plano: null }]); setEd(null); toast('Plano limpo e salvo.', 'info'); } },
  });

  const vazio = !draft || semConteudo(draft, matriz); // Salvar só habilita com ao menos um tópico (ou, sem Matriz, um campo)
  usePendencia({ sujo, resumo: 'alterações no plano de aula', salvar, bloqueio: vazio ? 'o plano precisa de ao menos um tópico.' : undefined });
  const planoVazio = !aula?.plano || !base || semConteudo(base, matriz); // plano salvo sem tópicos conta como "Sem plano"
  const temPlano = !planoVazio;
  const travado = etapa !== 'pronto' || !aula;

  return (
    <div className="pp-page pp-plan" ref={setRaiz}>
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Planejamentos</h1>
          <p className="pp-page__subtitle">Monte o plano de cada aula.</p>
        </div>
        <ContextoPagina ctx={ctx} onTrocar={() => comCuidado(() => setTrocando(true))}
          dica={trocando || etapa === 'pronto' ? undefined : 'Clique aqui para escolher\nescola, turma e disciplina.'}
          depois={
            <div className={`pp-datenav pp-dpick-nav ${travado ? 'is-locked' : ''}`} role="group" aria-label="Navegar entre as aulas">
              <button type="button" className="pp-datenav__btn" aria-label="Aula anterior" disabled={idx <= 0} onClick={() => irPara(aulas[idx - 1].id)}>‹</button>
              <SeletorAula aulas={aulas} atual={aula} onEscolher={irPara} disabled={!aulas.length} />
              <button type="button" className="pp-datenav__btn" aria-label="Próxima aula" disabled={idx < 0 || idx >= aulas.length - 1} onClick={() => irPara(aulas[idx + 1].id)}>›</button>
            </div>
          } />
      </div>

      {/* ---------------- área de trabalho: containers + ações num único bloco */}
      <div className="pp-panel pp-plan__box">
      <div ref={setWork} className={`pp-plan__work ${semMatriz ? 'is-sem-matriz' : ''} ${travado ? 'is-locked' : ''}`}
        style={{ '--mw': `${larg.m}px`, '--cw': `${larg.c}px` } as React.CSSProperties}>
        {!semMatriz && !travado && <Divisoria lado="m" pos={larg.m} onArrastar={arrastar} rotulo="Largura da Matriz Curricular" />}
        {!semMatriz && (
          <MatrizPainel matriz={travado ? null : matriz} motivo={travado ? undefined : motivo} selecionados={draft?.topicos ?? []} onAdicionar={adicionar} chave={chave} travado={travado} />
        )}
        <section className="pp-planbox" aria-label="Plano da aula">
          {!semMatriz && !travado && <Divisoria lado="c" pos={larg.c} onArrastar={arrastar} rotulo="Largura do Detalhamento da aula" />}
          {!semMatriz && (
            <ArvorePlano matriz={matriz} topicos={draft?.topicos ?? []} recente={recente} recolhidos={recolhidos} setRecolhidos={setRecolhidos}
              onRemover={remover} onSoltar={adicionar} travado={travado} />
          )}
          <div className="pp-fields">
            <header className="pp-col-head"><h2>Detalhamento da aula</h2></header>
            <div className={`pp-fields__body ${semMatriz ? 'pp-fields__body--wide' : ''}`}>
              {semMatriz && <p className="pp-plan__info"><Icon name="row-plano" size={14} />Esta escola não usa Matriz Curricular. O plano é feito só com os campos abaixo, definidos pela escola.</p>}
              {(cfg?.campos ?? CAMPOS_FANTASMA).map(c => (
                <TextField key={c.id} label={c.label} placeholder={c.placeholder} multiline rows={semMatriz ? 4 : c.rows ?? 3} disabled={travado}
                  value={draft?.campos[c.id] ?? ''} onChange={v => mudar(r => ({ ...r, campos: { ...r.campos, [c.id]: v } }))} />
              ))}
            </div>
          </div>
        </section>

        {etapa === 'pronto' && !aula && !trocando && (
          <div className="pp-plan__gate" role="status">
            <Icon name="calendar" size={22} />
            <h3>Nenhuma aula neste período</h3>
            <p>{disc!.nome} · {turma!.nome} não tem aulas no {periodo?.nome.toLowerCase() ?? 'período'} de {ctx.ano}. Troque o período no botão ⇄ ou crie uma aula extra.</p>
            <Button size="sm" icon="plus" onClick={() => setCriando(true)}>Nova aula</Button>
          </div>
        )}
      </div>

      {/* ---------------- barra de ações */}
      <footer className="pp-plan__actions" aria-label="Ações do plano">
        <div className="pp-plan__status">
          <StatusValidacao aula={aula} vazio={planoVazio} />
          {sujo && <span className="pp-plan__dirty"><i aria-hidden />Alterações não salvas{aula?.plano?.validado || aula?.plano?.rejeicao ? ' · ao salvar, volta para validação' : ''}</span>}
        </div>
        <Button variant="secondary" size="sm" icon="limpar" disabled={travado || !temPlano} onClick={limpar}>Limpar</Button>
        <Button variant="secondary" size="sm" icon="desfazer" disabled={!sujo} onClick={() => setEd(null)}>Cancelar</Button>
        <Button variant="secondary" size="sm" icon="calendar" disabled={travado || !temPlano || sujo} onClick={() => setReplicando(true)}>Replicar</Button>
        <Button size="sm" icon="salvar" disabled={!sujo || vazio} onClick={salvar}>Salvar</Button>
        <span className="pp-plan__sep" aria-hidden />
        <Button size="sm" icon="plus" disabled={etapa !== 'pronto'} onClick={() => comCuidado(() => setCriando(true))}>Nova aula</Button>
      </footer>
        <ContextoModal dentro open={trocando} ctx={ctx} onClose={() => setTrocando(false)} onAplicar={c => setCtx(c)} />
      </div>

      {confirmar && (
        <Modal open onClose={() => setConfirmar(null)} title={confirmar.titulo} width={confirmar.salvarE ? 500 : 420}
          footer={<>
            <Button variant="secondary" size="sm" onClick={() => setConfirmar(null)}>Voltar</Button>
            <Button size="sm" variant={confirmar.salvarE ? 'secondary' : confirmar.tom === 'perigo' ? 'danger' : 'primary'} onClick={() => { confirmar.acao(); setConfirmar(null); }}>{confirmar.ok}</Button>
            {confirmar.salvarE && (
              <Button size="sm" disabled={!confirmar.salvarE.pode} onClick={() => { confirmar.salvarE!.acao(); setConfirmar(null); }}>Salvar e continuar</Button>
            )}
          </>}>
          <p className="pp-plan__modal-txt">{confirmar.texto}</p>
        </Modal>
      )}
      {replicando && aula && draft && (
        <ReplicarModal aula={aula} aulasAno={aulasProfAno} onClose={() => setReplicando(false)}
          onConfirmar={alvos => {
            const plano = planoDe(draft, matriz);
            onSalvar(alvos.map(a => ({ ...a, plano: { ...plano } })));
            setReplicando(false);
            const nDest = new Set(alvos.map(a => `${a.turmaId}|${a.disciplinaId}`)).size;
            toast(`Plano replicado em ${alvos.length} ${alvos.length === 1 ? 'aula' : 'aulas'}${nDest > 1 ? ` de ${nDest} turmas/disciplinas` : ''}. Aguardando validação do coordenador.`);
          }} />
      )}
      {criando && turma && disc && (
        <NovaAulaModal turma={turma.id} disc={disc.id} unidade={ctx.unidadeId!} periodo={periodo} aulasEntre={aulasEntre} sugestao={aula?.data ?? toISO(TODAY)}
          onClose={() => setCriando(false)}
          onCriar={a => {
            onNovaAula(a);
            setCriando(false);
            setAulaId(a.id);
            if (periodo && (a.data < periodo.inicio || a.data > periodo.fim)) setCtx({ ...ctx, periodoId: periodos.find(p => a.data >= p.inicio && a.data <= p.fim)?.id });
            toast(`Aula extra criada em ${dataCurta(a.data)}. Monte o plano dela.`);
          }} />
      )}
    </div>
  );
}

const CAMPOS_FANTASMA: CampoPlano[] = [
  { id: 'metodologia', label: 'Metodologia', placeholder: '', rows: 5 },
  { id: 'conteudo', label: 'Conteúdo', placeholder: '', rows: 3 },
  { id: 'avaliacao', label: 'Avaliação', placeholder: '', rows: 3 },
];

/* ============================================================ status */
export function StatusValidacao({ aula, vazio }: { aula: Aula | null; vazio?: boolean }) {
  // Badge única (estilo das badges da Agenda): verde = validado; cinza = ainda não validado;
  // roxo = rejeitado pelo coordenador (clicável: abre a observação).
  const [vendo, setVendo] = useState(false);
  if (!aula) return null;
  if (vazio || !aula.plano) return <span className="pp-tag pp-vbadge" title="Esta aula ainda não tem plano salvo">Sem plano</span>;
  const rej = aula.plano.rejeicao;
  if (rej) return (
    <>
      <button type="button" className="pp-tag pp-vbadge pp-vbadge--rej" onClick={() => setVendo(true)} aria-haspopup="dialog"
        title="Ver a observação do coordenador">
        <DoubleCheck />Plano rejeitado<Icon name="olho" size={15} className="pp-vbadge__go" />
      </button>
      <ObservacaoModal open={vendo} rejeicao={rej} aula={aula} onClose={() => setVendo(false)} />
    </>
  );
  if (aula.plano.validado) return <span className="pp-tag pp-vbadge pp-vbadge--ok" title="O coordenador validou este plano"><DoubleCheck />Plano validado</span>;
  return <span className="pp-tag pp-vbadge" title="Plano salvo, aguardando a validação do coordenador"><Icon name="check" size={11} />Plano não validado</span>;
}

/** Observação do coordenador sobre o plano rejeitado (somente leitura). */
function ObservacaoModal({ open, rejeicao, aula, onClose }: { open: boolean; rejeicao: NonNullable<NonNullable<Aula['plano']>['rejeicao']>; aula: Aula; onClose: () => void }) {
  const em = fromISO(rejeicao.em);
  return (
    <Modal open={open} onClose={onClose} title="Plano rejeitado" subtitle={`${dataResumida(aula.data)} · ${aula.ordem}ª aula`} width={480}
      footer={<Button size="sm" onClick={onClose}>Entendi</Button>}>
      <div className="pp-obs">
        <p className="pp-obs__meta"><Icon name="mensagem" size={14} /><span><b>{rejeicao.por}</b> · {em.getDate()} de {MESES[em.getMonth()]}</span></p>
        <div className="pp-field">
          <label className="pp-field__label" htmlFor={`obs-${aula.id}`}>Observação do coordenador</label>
          <textarea id={`obs-${aula.id}`} className="pp-field__control pp-field__control--area pp-obs__txt" rows={5} readOnly value={rejeicao.obs} />
        </div>
        <p className="pp-obs__dica">Faça as correções e salve o plano: ele volta para a validação do coordenador.</p>
      </div>
    </Modal>
  );
}

/* ============================================================ Matriz */
type MatrizProps = { matriz: Matriz | null; motivo?: string; selecionados: string[]; onAdicionar: (id: string) => void; chave: string; travado: boolean };

export function MatrizPainel({ matriz, motivo, selecionados, onAdicionar, chave, travado }: MatrizProps) {
  const [nivel, setNivel] = useState(1);
  const [busca, setBusca] = useState('');
  const [todos, setTodos] = useState(false); // false = "Mostrar apenas selecionados" (padrão)
  useEffect(() => { setNivel(1); setBusca(''); setTodos(false); }, [chave, matriz?.id]);

  const sel = useMemo(() => new Set(selecionados), [selecionados]);
  const total = matriz?.niveis.length ?? 0;

  const grupos = useMemo(() => {
    if (!matriz) return [];
    const out: { pai: Topico | null; itens: Topico[] }[] = [];
    for (const t of matriz.topicos) {
      if (t.nivel !== nivel) continue;
      const g = out[out.length - 1];
      if (g && (g.pai?.id ?? null) === t.paiId) g.itens.push(t);
      else out.push({ pai: t.paiId ? matriz.porId.get(t.paiId)! : null, itens: [t] });
    }
    return out;
  }, [matriz, nivel]);
  const q = norm(busca.trim());
  const visiveis = q
    ? grupos.map(g => ({ ...g, itens: g.itens.filter(t => norm(`${t.codigo ?? ''} ${t.texto}`).includes(q)) })).filter(g => g.itens.length)
    : nivel > 1 && !todos ? grupos.filter(g => g.pai && sel.has(g.pai.id)) : grupos;
  const filtraPorPai = nivel > 1 && !todos && !q; // "apenas selecionados": filhos dos tópicos do nível anterior que estão no plano
  const noNivel = (n: number) => (matriz ? selecionados.filter(id => matriz.porId.get(id)?.nivel === n).length : 0);

  const arrastar = (e: DragEvent, t: Topico) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'copy'; document.body.classList.add('pp-dragging'); };
  const soltou = () => document.body.classList.remove('pp-dragging');

  return (
    <section className="pp-matriz" aria-label="Matriz Curricular">
      <header className="pp-col-head">
        <h2>Matriz Curricular</h2>
      </header>
      <div className="pp-matriz__head">
        {/* 1. nível + nome do nível num combo */}
        <Select label="Nível da Matriz Curricular" width="100%" disabled={!matriz}
          placeholder={travado || !matriz ? (travado ? 'Tópicos da matriz' : 'Matriz não configurada') : 'Escolha o nível'}
          value={matriz ? String(nivel) : undefined}
          options={(matriz?.niveis ?? []).map((nome, i) => ({ value: String(i + 1), label: nome, badge: `N${i + 1}`, hint: noNivel(i + 1) ? `${noNivel(i + 1)} no plano` : undefined }))}
          onChange={v => setNivel(Number(v))} />
        {/* 2. busca compacta */}
        <SearchField size="sm" value={busca} onChange={setBusca} placeholder={matriz ? `Buscar no nível ${nivel}: código ou tema...` : 'Buscar código ou tema...'} label="Buscar na Matriz Curricular" />
        {/* 3. botões de nível */}
        <div className="pp-matriz__levels">
          <span className="pp-matriz__levels-label">Níveis:</span>
          <div className="pp-levels" role="tablist" aria-label="Níveis da Matriz Curricular">
            {/* só os níveis que a matriz da escola tem (sem matriz: 3 botões apagados de esqueleto) */}
            {Array.from({ length: total || 3 }, (_, i) => i + 1).map(n => {
              const existe = n <= total;
              const c = noNivel(n);
              return (
                <button key={n} type="button" role="tab" aria-selected={matriz ? n === nivel : false} disabled={!existe}
                  className={`pp-level ${matriz && n === nivel ? 'is-on' : ''}`}
                  title={existe ? `Nível ${n} · ${matriz!.niveis[n - 1]}${c ? ` (${c} no plano)` : ''}` : matriz ? `Esta matriz tem ${total} níveis` : undefined}
                  onClick={() => setNivel(n)}>
                  {n}
                </button>
              );
            })}
          </div>
        </div>
        {/* 4. filtro da lista */}
        <RadioGroup label="O que mostrar na lista" disabled={!matriz || nivel === 1} value={todos ? 'tudo' : 'sel'} onChange={v => setTodos(v === 'tudo')}
          options={[{ value: 'sel', label: 'Mostrar apenas selecionados' }, { value: 'tudo', label: 'Mostrar tudo' }]} />
      </div>

      <div className="pp-matriz__list" key={`${matriz?.id}-${nivel}-${todos}`}>
        {!matriz && travado && <Esqueleto />}
        {!matriz && !travado && (
          <div className="pp-empty"><Icon name="row-plano" size={22} /><h3>Matriz não configurada</h3><p>{motivo}</p><p>Fale com a coordenação da escola. Enquanto isso, você pode preencher os campos do plano ao lado.</p></div>
        )}
        {matriz && visiveis.length === 0 && (filtraPorPai
          ? (noNivel(nivel - 1) > 0
            ? <div className="pp-empty"><h3>Sem subtópicos aqui</h3><p>Os tópicos do nível {nivel - 1} que estão no plano não têm subtópicos no nível {nivel}. Marque “Mostrar tudo” para ver o nível inteiro.</p></div>
            : <div className="pp-empty"><h3>Nenhum tópico do nível {nivel - 1} no plano</h3><p>Inclua um tópico do nível {nivel - 1} para ver os subtópicos dele aqui, ou marque “Mostrar tudo”.</p></div>)
          : <div className="pp-empty"><h3>Nada encontrado</h3><p>Nenhum tópico do nível {nivel} tem “{busca}”.</p></div>)}
        {visiveis.map(g => (
          <div key={g.pai?.id ?? 'raiz'} className="pp-mgroup">
            {g.pai && <p className="pp-mgroup__pai" title={g.pai.texto}><span aria-hidden>↳</span>{g.pai.codigo ? `${g.pai.codigo} · ` : ''}{g.pai.texto}</p>}
            <ul>
              {g.itens.map(t => {
                const no = sel.has(t.id);
                const nf = matriz!.filhos.get(t.id)?.length ?? 0;
                return (
                  <li key={t.id} className={`pp-mcard ${no ? 'is-added' : ''}`} draggable={!no} onDragStart={e => arrastar(e, t)} onDragEnd={soltou}>
                    <button type="button" className="pp-mcard__btn" disabled={no} onClick={() => onAdicionar(t.id)}
                      aria-label={`${no ? 'Já está no plano' : 'Adicionar ao plano'}: ${t.codigo ? `${t.codigo}, ` : ''}${t.texto}`}>
                      {!no && <span className="pp-mcard__grip" aria-hidden />}
                      <span className="pp-mcard__body">
                        <span>{t.codigo && <b className="pp-code">{t.codigo}</b>}{t.texto}</span>
                        {nf > 0 && <small>{nf} {nf === 1 ? 'subtópico' : 'subtópicos'} no nível {nivel + 1}</small>}
                      </span>
                      <span className="pp-mcard__act" aria-hidden>{no ? <Icon name="check" size={11} /> : <Icon name="plus" size={9} />}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

    </section>
  );
}

function Esqueleto() {
  return <div className="pp-skeleton" aria-hidden>{[78, 92, 64, 85, 70].map((w, i) => <span key={i} style={{ width: `${w}%` }} />)}</div>;
}

/* ============================================================ Árvore */
type ArvoreProps = {
  matriz: Matriz | null; topicos: string[]; recente: string | null;
  recolhidos: Set<string>; setRecolhidos: (f: (s: Set<string>) => Set<string>) => void;
  onRemover: (id: string) => void; onSoltar: (id: string) => void; travado: boolean;
};

export function ArvorePlano({ matriz, topicos, recente, recolhidos, setRecolhidos, onRemover, onSoltar, travado }: ArvoreProps) {
  const [sobre, setSobre] = useState(false);
  const sel = new Set(topicos);
  const filhos = (id: string) => (matriz?.filhos.get(id) ?? []).filter(t => sel.has(t.id));
  const raizes = matriz ? (matriz.filhos.get(null) ?? []).filter(t => sel.has(t.id)) : [];
  const comFilhos = topicos.filter(id => filhos(id).length > 0);
  const tudoAberto = comFilhos.every(id => !recolhidos.has(id));
  const alternar = (id: string) => setRecolhidos(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const no = (t: Topico) => {
    const fs = filhos(t.id);
    const fechado = recolhidos.has(t.id);
    const ocultos = fechado ? subarvore(matriz!, t.id).filter(x => x !== t.id && sel.has(x)).length : 0;
    return (
      <li key={t.id} className="pp-tree__item">
        <div data-tn={t.id} className={`pp-tnode pp-tnode--n${t.nivel} ${recente === t.id ? 'is-new' : ''}`}>
          {fs.length > 0 ? (
            <button type="button" className="pp-tnode__toggle" aria-expanded={!fechado} aria-label={`${fechado ? 'Mostrar' : 'Recolher'} subtópicos`} onClick={() => alternar(t.id)}>
              <Icon name="chevron-down" size={9} className={fechado ? '' : 'is-open'} />
            </button>
          ) : <span className="pp-tnode__dot" aria-hidden />}
          <span className="pp-tnode__lvl" title={matriz!.niveis[t.nivel - 1]}>N{t.nivel}</span>
          <span className="pp-tnode__txt">
            {t.codigo && <b className="pp-code">{t.codigo}</b>}{t.texto}
            {fechado && ocultos > 0 && <button type="button" className="pp-tnode__more" onClick={() => alternar(t.id)}>+{ocultos} {ocultos === 1 ? 'subtópico' : 'subtópicos'}</button>}
          </span>
          <button type="button" className="pp-tnode__x" aria-label={`Remover ${t.codigo ?? matriz!.niveis[t.nivel - 1].toLowerCase()}${fs.length ? ' e todos os seus subtópicos' : ''}`}
            title={fs.length ? 'Remover este tópico e todos os seus subtópicos' : 'Remover do plano'} onClick={() => onRemover(t.id)}>×</button>
        </div>
        {fs.length > 0 && !fechado && <ul className="pp-tree__children">{fs.map(no)}</ul>}
      </li>
    );
  };

  const onDrop = (e: DragEvent) => { e.preventDefault(); setSobre(false); document.body.classList.remove('pp-dragging'); const id = e.dataTransfer.getData('text/plain'); if (id && matriz?.porId.has(id)) onSoltar(id); };

  return (
    <div className={`pp-tree ${sobre ? 'is-over' : ''}`}
      onDragOver={e => { if (!matriz || travado) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setSobre(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre(false); }}
      onDrop={onDrop}>
      <header className="pp-col-head">
        <h2>Tópicos do plano</h2>
        {comFilhos.length > 0 && (
          <button type="button" className="pp-linkbtn" onClick={() => setRecolhidos(() => (tudoAberto ? new Set(raizes.map(r => r.id).filter(id => filhos(id).length)) : new Set()))}>
            {tudoAberto ? 'Recolher tudo' : 'Expandir tudo'}
          </button>
        )}
      </header>
      <div className="pp-tree__body">
        {raizes.length === 0 ? (
          <div className="pp-tree__empty">
            <Icon name="plus" size={14} />
            <b>{matriz ? 'Nenhum tópico no plano ainda' : 'Tópicos selecionados'}</b>
            <span>{matriz ? 'Clique em um tópico da Matriz Curricular ou arraste-o para cá.' : 'Os tópicos escolhidos na Matriz aparecem aqui, em árvore.'}</span>
          </div>
        ) : (
          <ul className="pp-tree__root">{raizes.map(no)}</ul>
        )}
      </div>
      {/* véu do arraste: cobre todos os cards da coluna, com contorno tracejado e a instrução no centro */}
      <div className="pp-tree__drop" aria-hidden><span>Solte aqui para adicionar ao plano</span></div>
    </div>
  );
}

/* ============================================================ Replicar */
/** Replicar o plano: escolhe as turmas/disciplinas de destino, marca os dias no calendário
    e, na lista dos dias marcados, decide aula a aula quais recebem o plano. */
function ReplicarModal({ aula, aulasAno, onClose, onConfirmar }: { aula: Aula; aulasAno: Aula[]; onClose: () => void; onConfirmar: (alvos: Aula[]) => void }) {
  const chaveDe = (a: { turmaId: string; disciplinaId: string }) => `${a.turmaId}|${a.disciplinaId}`;
  const etapa = turmas.find(t => t.id === aula.turmaId)?.etapa;
  // turmas e disciplinas do professor na mesma etapa (o plano segue a mesma matriz)
  const combos = useMemo(() => {
    const m = new Map<string, { chave: string; turmaId: string; disciplinaId: string }>();
    for (const a of aulasAno) if (turmas.find(t => t.id === a.turmaId)?.etapa === etapa && !m.has(chaveDe(a))) m.set(chaveDe(a), { chave: chaveDe(a), turmaId: a.turmaId, disciplinaId: a.disciplinaId });
    const origem = chaveDe(aula);
    return [...m.values()].sort((x, y) => (x.chave === origem ? -1 : y.chave === origem ? 1 : rotulo(x).localeCompare(rotulo(y))));
  }, [aulasAno]); // eslint-disable-line react-hooks/exhaustive-deps
  const [destinos, setDestinos] = useState<Set<string>>(() => new Set([chaveDe(aula)]));
  const varios = destinos.size > 1;
  const futuras = useMemo(() => aulasAno.filter(a => destinos.has(chaveDe(a)) && a.id !== aula.id && a.data + a.inicio >= aula.data + '00:00')
    .sort((x, y) => (x.data + x.inicio).localeCompare(y.data + y.inicio)), [aulasAno, destinos]); // eslint-disable-line react-hooks/exhaustive-deps
  const porDia = useMemo(() => { const m = new Map<string, Aula[]>(); for (const a of futuras) m.set(a.data, [...(m.get(a.data) ?? []), a]); return m; }, [futuras]);
  const ini = fromISO(aula.data);
  const [mes, setMes] = useState(new Date(ini.getFullYear(), ini.getMonth(), 1));
  const [dias, setDias] = useState<Set<string>>(new Set());        // dias marcados no calendário
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set()); // aulas que recebem o plano
  const ultimo = futuras.length ? fromISO(futuras[futuras.length - 1].data) : ini;
  const podeVoltar = mes > new Date(ini.getFullYear(), ini.getMonth(), 1);
  const podeAvancar = mes < new Date(ultimo.getFullYear(), ultimo.getMonth(), 1);
  const s0 = startOfWeek(mes);
  const grade = Array.from({ length: 42 }, (_, i) => addDays(s0, i));
  const alternarDia = (iso: string) => {
    const lista = porDia.get(iso) ?? [];
    const tinha = dias.has(iso);
    setDias(d => { const n = new Set(d); tinha ? n.delete(iso) : n.add(iso); return n; });
    setMarcadas(m => { const n = new Set(m); lista.forEach(a => (tinha ? n.delete(a.id) : n.add(a.id))); return n; });
  };
  const doMes = [...porDia.keys()].filter(iso => fromISO(iso).getMonth() === mes.getMonth() && fromISO(iso).getFullYear() === mes.getFullYear());
  const mesTodo = doMes.length > 0 && doMes.every(iso => dias.has(iso));
  const alternarMes = () => {
    setDias(d => { const n = new Set(d); doMes.forEach(iso => (mesTodo ? n.delete(iso) : n.add(iso))); return n; });
    setMarcadas(m => { const n = new Set(m); doMes.flatMap(iso => porDia.get(iso)!).forEach(a => (mesTodo ? n.delete(a.id) : n.add(a.id))); return n; });
  };
  const alternarAula = (id: string) => setMarcadas(m => { const n = new Set(m); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const alternarDestino = (chave: string) => setDestinos(d => {
    const n = new Set(d); if (n.has(chave)) { if (n.size > 1) n.delete(chave); } else n.add(chave); return n;
  });
  const alvos = futuras.filter(a => marcadas.has(a.id));
  const diasLista = [...dias].filter(iso => porDia.has(iso)).sort();
  const sobrescreve = alvos.filter(a => a.plano).length;
  const nDest = new Set(alvos.map(chaveDe)).size;
  const rotuloAula = (a: Aula) => varios ? `${a.inicio} · ${rotulo(a, true)}` : `${a.ordem}ª aula · ${a.inicio}`;

  return (
    <Modal open onClose={onClose} title="Replicar plano" width={640}
      subtitle={`Escolha as turmas e disciplinas, marque os dias no calendário e confira as aulas que vão receber o plano de ${dataCurta(aula.data)}.`}
      footer={<>
        <span className="pp-rep__sum">{alvos.length ? `${alvos.length} ${alvos.length === 1 ? 'aula marcada' : 'aulas marcadas'}${nDest > 1 ? ` em ${nDest} turmas/disciplinas` : ''}` : 'Nenhuma aula marcada'}</span>
        <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
        <Button size="sm" disabled={!alvos.length} onClick={() => onConfirmar(alvos)}>Replicar{alvos.length ? ` em ${alvos.length}` : ''}</Button>
      </>}>
      <div className="pp-rep">
        <section className="pp-rep__dest" aria-label="Turmas e disciplinas">
          <p className="pp-rep__titulo">1. Turmas e disciplinas</p>
          <div className="pp-rep__chips">
            {combos.map(c => {
              const on = destinos.has(c.chave);
              return (
                <button key={c.chave} type="button" role="checkbox" aria-checked={on} className={`pp-rep__chip ${on ? 'is-on' : ''}`}
                  title={unidades.find(u => u.id === turmas.find(t => t.id === c.turmaId)?.unidadeId)?.nome} onClick={() => alternarDestino(c.chave)}>
                  <span className="pp-rep__chk" aria-hidden><Icon name="check" size={8} /></span>{rotulo(c)}{c.chave === chaveDe(aula) && <small>origem</small>}
                </button>
              );
            })}
          </div>
        </section>

        <p className="pp-rep__titulo">2. Dias</p>
        <div className="pp-rep__nav">
          <button type="button" className="pp-datenav__btn" aria-label="Mês anterior" disabled={!podeVoltar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>‹</button>
          <b>{MESES[mes.getMonth()][0].toUpperCase() + MESES[mes.getMonth()].slice(1)} de {mes.getFullYear()}</b>
          <button type="button" className="pp-datenav__btn" aria-label="Próximo mês" disabled={!podeAvancar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>›</button>
          <button type="button" className="pp-linkbtn" disabled={!doMes.length} onClick={alternarMes}>{mesTodo ? 'Desmarcar o mês' : 'Marcar todas do mês'}</button>
        </div>
        <div className="pp-rep__grid" role="grid" aria-label={`Aulas de ${MESES[mes.getMonth()]}`}>
          {DIAS_MINI.map((d, i) => <span key={i} className="pp-rep__dow" aria-hidden>{d}</span>)}
          {grade.map(d => {
            const iso = toISO(d);
            const lista = porDia.get(iso) ?? [];
            const fora = d.getMonth() !== mes.getMonth();
            const atual = iso === aula.data;
            if (!lista.length || fora) return <span key={iso} className={`pp-rep__day ${fora ? 'is-out' : ''} ${atual && !fora ? 'is-source' : ''}`} title={atual ? 'Aula do plano atual' : undefined}>{d.getDate()}</span>;
            const nMarc = lista.filter(a => marcadas.has(a.id)).length;
            const on = dias.has(iso);
            const horas = [...new Set(lista.map(a => a.inicio))];
            return (
              <button key={iso} type="button" role="gridcell" aria-selected={on}
                className={`pp-rep__day is-aula ${on ? (nMarc === lista.length ? 'is-on' : 'is-parcial') : ''} ${atual ? 'is-source-aula' : ''}`} onClick={() => alternarDia(iso)}
                aria-label={`${dataLonga(iso)}: ${lista.length} ${lista.length === 1 ? 'aula' : 'aulas'}${on ? `, ${nMarc} marcada(s)` : ''}${lista.some(a => a.plano) ? ', já tem plano' : ''}`}>
                <b>{d.getDate()}</b>
                <small>{on && nMarc !== lista.length ? `${nMarc} de ${lista.length}` : horas.length > 3 ? `${lista.length} aulas` : horas.join(' · ')}</small>
                {lista.some(a => a.plano) && <i className="pp-rep__has" title="Já tem plano" />}
              </button>
            );
          })}
        </div>
        <p className="pp-rep__legend">
          <span><i className="pp-rep__k pp-rep__k--aula" />Dia com aula</span>
          <span><i className="pp-rep__k pp-rep__k--on" />Marcado</span>
          <span><i className="pp-rep__k pp-rep__k--parcial" />Só algumas aulas</span>
          <span><i className="pp-rep__has" />Já tem plano</span>
          <span><i className="pp-rep__k pp-rep__k--src" />Aula de origem</span>
        </p>

        {diasLista.length > 0 && (
          <section className="pp-rep__aulas" aria-label="Aulas dos dias marcados">
            <p className="pp-rep__titulo">3. Aulas dos dias marcados <small>desmarque as que não devem receber o plano</small></p>
            {diasLista.map(iso => (
              <div key={iso} className="pp-rep__diaaulas">
                <b>{dataResumida(iso)}</b>
                <div className="pp-rep__chips">
                  {porDia.get(iso)!.map(a => {
                    const on = marcadas.has(a.id);
                    return (
                      <button key={a.id} type="button" role="checkbox" aria-checked={on} className={`pp-rep__chip ${on ? 'is-on' : ''}`} onClick={() => alternarAula(a.id)}
                        title={`${a.inicio}–${a.fim} · ${rotulo(a)} · ${statusTxt(a)}`}>
                        <span className="pp-rep__chk" aria-hidden><Icon name="check" size={8} /></span>{rotuloAula(a)}
                        {a.plano && <i className="pp-rep__has" title="Já tem plano" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        )}
        {sobrescreve > 0 && <p className="pp-rep__warn">{sobrescreve === 1 ? '1 aula marcada já tem plano e ele será substituído.' : `${sobrescreve} aulas marcadas já têm plano, que serão substituídos.`}</p>}
        {!futuras.length && <p className="pp-note">Não há aulas depois desta no ano letivo para as turmas e disciplinas escolhidas.</p>}
      </div>
    </Modal>
  );
}
/** “5º ANO C · Matemática” (curto: “5º ANO C · MAT”) */
function rotulo(c: { turmaId: string; disciplinaId: string }, curto = false) {
  const t = turmas.find(x => x.id === c.turmaId), d = disciplinas.find(x => x.id === c.disciplinaId);
  return `${t?.curto ?? t?.nome ?? c.turmaId} · ${curto ? d?.sigla ?? d?.nome : d?.nome ?? c.disciplinaId}`;
}

/* ============================================================ Nova aula */
function NovaAulaModal({ turma, disc, unidade, periodo, aulasEntre, sugestao, onClose, onCriar }: {
  turma: string; disc: string; unidade: string; periodo?: { inicio: string; fim: string; nome: string };
  aulasEntre: (ini: Date, fim: Date) => Aula[]; sugestao: string; onClose: () => void; onCriar: (a: Aula) => void;
}) {
  const t = turmas.find(x => x.id === turma)!;
  const motivoBloqueio = (iso: string) => {
    const d = fromISO(iso);
    if (d.getDay() === 0 || d.getDay() === 6) return 'Fim de semana';
    const f = feriado(iso); if (f) return `Feriado: ${f}`;
    if (periodo && (iso < periodo.inicio || iso > periodo.fim)) return `Fora do ${periodo.nome.toLowerCase()}`;
    return '';
  };
  const [data, setData] = useState(() => {
    // sugere a própria data; se ela estiver bloqueada, o próximo dia disponível
    for (let i = 0, d = fromISO(sugestao); i < 60; i++, d = addDays(d, 1)) if (!motivoBloqueio(toISO(d))) return toISO(d);
    return '';
  });
  const [inicio, setInicio] = useState(t.turno === 'Matutino' ? '11:30' : '15:30');
  const [fim, setFim] = useState(t.turno === 'Matutino' ? '12:20' : '16:20');
  const doDia = data ? aulasEntre(fromISO(data), fromISO(data)).filter(a => a.turmaId === turma) : [];
  const choque = doDia.find(a => minutes(inicio) < minutes(a.fim) && minutes(fim) > minutes(a.inicio));
  const erro = !data ? 'Escolha a data.' : minutes(fim) <= minutes(inicio) ? 'O fim precisa ser depois do início.' : choque ? `Choca com a ${choque.ordem}ª aula (${choque.inicio} – ${choque.fim}) desta turma.` : '';
  const criar = () => {
    if (erro) return;
    onCriar({
      id: `extra-${data}-${turma}-${disc}-${inicio.replace(':', '')}`, data, inicio, fim, turmaId: turma, disciplinaId: disc, unidadeId: unidade,
      ordem: doDia.filter(a => a.inicio < inicio).length + 1, extra: true, plano: null,
      conteudo: { objetos: '', habilidades: '', ministrado: false }, chamada: { feita: false, faltas: [], naoMinistrada: false },
    });
  };
  return (
    <Modal open onClose={onClose} title="Nova aula" width={460} bodyClass="pp-modal__body--solta"
      subtitle={`Crie uma aula fora da grade de horários (sem modulação) para ${disciplinas.find(d => d.id === disc)?.nome} · ${t.nome}, ${unidades.find(u => u.id === unidade)?.nome}.`}
      footer={<><Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button><Button size="sm" disabled={!!erro} onClick={criar}>Criar aula</Button></>}>
      <div className="pp-nova">
        <CampoData valor={data} onEscolher={setData} bloqueio={motivoBloqueio} />
        <div className="pp-nova__row">
          <label className="pp-field"><span className="pp-field__label">Início</span><input type="time" className="pp-field__control" value={inicio} onChange={e => setInicio(e.target.value)} /></label>
          <label className="pp-field"><span className="pp-field__label">Fim</span><input type="time" className="pp-field__control" value={fim} onChange={e => setFim(e.target.value)} /></label>
        </div>
        {periodo && <p className="pp-note">A data precisa estar no {periodo.nome.toLowerCase()}.</p>}
        {erro && data && <p className="pp-nova__err" role="alert">{erro}</p>}
      </div>
    </Modal>
  );
}

/* ====================================================== Campo de data
   Mesmo calendário do seletor de aula: dias disponíveis em caixa branca com
   contorno cinza; dias bloqueados (fim de semana, feriado, fora do período)
   em caixa cinza desabilitada; o dia escolhido preenchido no verde-azulado. */
function CampoData({ valor, onEscolher, bloqueio }: { valor: string; onEscolher: (iso: string) => void; bloqueio: (iso: string) => string }) {
  const [aberto, setAberto] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  useClickOutside(refs, () => setAberto(false), aberto);
  useEffect(() => {
    if (!aberto) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setAberto(false); } };
    addEventListener('keydown', h, true); return () => removeEventListener('keydown', h, true);
  }, [aberto]);
  const base = fromISO(valor || toISO(TODAY));
  const [mes, setMes] = useState(new Date(base.getFullYear(), base.getMonth(), 1));
  useEffect(() => { if (aberto) setMes(new Date(base.getFullYear(), base.getMonth(), 1)); }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  const s0 = startOfWeek(mes);
  const dias = Array.from({ length: 42 }, (_, i) => addDays(s0, i));
  const nomeMes = MESES[mes.getMonth()];
  return (
    <div ref={wrap} className="pp-field pp-cdata">
      <span className="pp-field__label">Data</span>
      <button type="button" className="pp-field__control pp-cdata__btn" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(o => !o)}>
        <Icon name="calendar" size={15} />
        {valor ? <span><b>{dataResumida(valor)}</b> · {fromISO(valor).getFullYear()}</span> : <span className="is-empty">Escolha a data</span>}
        <Icon name="chevron-down" size={9} className={`pp-dpick__chev ${aberto ? 'is-open' : ''}`} />
      </button>
      {aberto && (
        <div className="pp-dpick__pop pp-cdata__pop" role="dialog" aria-label="Escolher a data da nova aula">
          <div className="pp-dpick__nav">
            <button type="button" className="pp-datenav__btn" aria-label="Mês anterior" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>‹</button>
            <b>{nomeMes[0].toUpperCase() + nomeMes.slice(1)} de {mes.getFullYear()}</b>
            <button type="button" className="pp-datenav__btn" aria-label="Próximo mês" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="pp-dpick__grid">
            {DIAS_MINI.map((d, i) => <span key={i} className="pp-dpick__dow" aria-hidden>{d}</span>)}
            {dias.map(d => {
              const iso = toISO(d);
              if (d.getMonth() !== mes.getMonth()) return <span key={iso} className="pp-dpick__day is-out" />;
              const hojeCls = iso === toISO(TODAY) ? 'is-today' : '';
              const motivo = bloqueio(iso);
              if (motivo) return <span key={iso} className={`pp-dpick__day is-feriado ${hojeCls}`} title={motivo} aria-label={`${dataLonga(iso)}: indisponível (${motivo.toLowerCase()})`}>{d.getDate()}</span>;
              return (
                <button key={iso} type="button" className={`pp-dpick__day is-livre is-pick ${iso === valor ? 'is-on' : ''} ${hojeCls}`} aria-pressed={iso === valor}
                  aria-label={dataLonga(iso)} onClick={() => { onEscolher(iso); setAberto(false); }}>{d.getDate()}</button>
              );
            })}
          </div>
          <p className="pp-dpick__legend"><span><i className="pp-dpick__k is-livre" />Disponível</span><span><i className="pp-dpick__k is-feriado" />Indisponível</span></p>
        </div>
      )}
    </div>
  );
}

/* ====================================================== Seletor de aula
   Botão com a data resumida ("26 Nov (Qui) · 2ª aula") que abre um
   calendário: dias com aula da turma ficam clicáveis; num dia com mais de
   uma aula, a lista abaixo do calendário escolhe qual.                  */
function SeletorAula({ aulas, atual, onEscolher, disabled }: { aulas: Aula[]; atual: Aula | null; onEscolher: (id: string) => void; disabled?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  useClickOutside(refs, () => setAberto(false), aberto);
  useEffect(() => {
    if (!aberto) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [aberto]);
  const base = fromISO(atual?.data ?? toISO(TODAY));
  const [mes, setMes] = useState(new Date(base.getFullYear(), base.getMonth(), 1));
  const [dia, setDia] = useState<string | null>(atual?.data ?? null);
  useEffect(() => { if (aberto) { setMes(new Date(base.getFullYear(), base.getMonth(), 1)); setDia(atual?.data ?? null); } }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  const porDia = useMemo(() => { const m = new Map<string, Aula[]>(); for (const a of aulas) m.set(a.data, [...(m.get(a.data) ?? []), a]); return m; }, [aulas]);
  const primeiro = aulas[0] ? fromISO(aulas[0].data) : base;
  const ultimo = aulas.length ? fromISO(aulas[aulas.length - 1].data) : base;
  const podeVoltar = mes > new Date(primeiro.getFullYear(), primeiro.getMonth(), 1);
  const podeAvancar = mes < new Date(ultimo.getFullYear(), ultimo.getMonth(), 1);
  const s0 = startOfWeek(mes);
  const dias = Array.from({ length: 42 }, (_, i) => addDays(s0, i));
  const escolher = (a: Aula) => { onEscolher(a.id); setAberto(false); };
  const doDia = dia ? porDia.get(dia) ?? [] : [];
  const nomeMes = MESES[mes.getMonth()];

  return (
    <div ref={wrap} className="pp-dpick">
      <button type="button" className="pp-dpick__btn" disabled={disabled} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(o => !o)}
        aria-label={atual ? `Aula de ${dataLonga(atual.data)}, ${atual.ordem}ª aula. Escolher outra no calendário` : 'Escolher aula no calendário'}>
        <Icon name="calendar" size={15} />
        {atual ? <span><b>{dataResumida(atual.data)}</b><small>· {atual.ordem}ª aula{atual.extra ? ' extra' : ''}</small></span> : <span className="is-empty">Escolher aula</span>}
        <Icon name="chevron-down" size={9} className={`pp-dpick__chev ${aberto ? 'is-open' : ''}`} />
      </button>
      {aberto && (
        <div className="pp-dpick__pop" role="dialog" aria-label="Escolher aula no calendário">
          <div className="pp-dpick__nav">
            <button type="button" className="pp-datenav__btn" aria-label="Mês anterior" disabled={!podeVoltar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>‹</button>
            <b>{nomeMes[0].toUpperCase() + nomeMes.slice(1)} de {mes.getFullYear()}</b>
            <button type="button" className="pp-datenav__btn" aria-label="Próximo mês" disabled={!podeAvancar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="pp-dpick__grid">
            {DIAS_MINI.map((d, i) => <span key={i} className="pp-dpick__dow" aria-hidden>{d}</span>)}
            {dias.map(d => {
              const iso = toISO(d);
              const lista = porDia.get(iso) ?? [];
              const fora = d.getMonth() !== mes.getMonth();
              if (fora) return <span key={iso} className="pp-dpick__day is-out" />;
              const hojeCls = iso === toISO(TODAY) ? 'is-today' : '';
              const fds = d.getDay() === 0 || d.getDay() === 6;
              const fer = feriado(iso);
              if (fds) return <span key={iso} className={`pp-dpick__day is-fds ${hojeCls}`} title={fer}>{d.getDate()}</span>;
              if (fer) return <span key={iso} className={`pp-dpick__day is-feriado ${hojeCls}`} title={fer} aria-label={`${dataLonga(iso)}: feriado (${fer})`}>{d.getDate()}</span>;
              if (!lista.length) return <span key={iso} className={`pp-dpick__day is-livre ${hojeCls}`} aria-label={`${dataLonga(iso)}: sem aula`}>{d.getDate()}</span>;
              const semPlano = lista.every(a => !a.plano); // marca só a data sem nenhum plano salvo (a validação não entra aqui)
              const rejeitado = !semPlano && lista.some(a => a.plano?.rejeicao); // roxo: algum plano do dia foi rejeitado
              return (
                <button key={iso} type="button" className={`pp-dpick__day is-aula ${iso === dia ? 'is-on' : ''} ${hojeCls}`} aria-pressed={iso === dia}
                  aria-label={`${dataLonga(iso)}: ${lista.length} ${lista.length === 1 ? 'aula' : 'aulas'}${semPlano ? ', sem plano salvo' : ''}${rejeitado ? ', plano rejeitado' : ''}`}
                  onClick={() => (lista.length === 1 ? escolher(lista[0]) : setDia(iso))}>
                  {d.getDate()}
                  {semPlano && <i aria-hidden />}
                  {rejeitado && <i className="is-rej" aria-hidden />}
                </button>
              );
            })}
          </div>
          {doDia.length > 1 && (
            <div className="pp-dpick__aulas">
              <p>Escolha a aula:</p>
              {doDia.map(a => (
                <button key={a.id} type="button" className={`pp-dpick__aula ${a.id === atual?.id ? 'is-current' : ''}`} onClick={() => escolher(a)}>
                  <b>{a.ordem}ª aula</b><span>{a.inicio} – {a.fim}</span><small className={a.plano?.rejeicao ? 'is-rej' : ''}>{statusTxt(a)}</small>
                </button>
              ))}
            </div>
          )}
          <p className="pp-dpick__legend"><span><i className="pp-dpick__k" />Dia com aula</span><span><i className="pp-dpick__dot" />Data sem plano</span><span><i className="pp-dpick__dot is-rej" />Plano rejeitado</span><span><i className="pp-dpick__k is-feriado" />Feriado</span></p>
        </div>
      )}
    </div>
  );
}

/* ============================================================ Divisória
   Linha vertical arrastável entre colunas (mouse/toque ou ← → no teclado;
   duplo clique volta ao padrão). */
function Divisoria({ lado, pos, onArrastar, rotulo }: { lado: 'm' | 'c'; pos: number; onArrastar: (lado: 'm' | 'c', px: number | null) => void; rotulo: string }) {
  const [ativa, setAtiva] = useState(false);
  const sentido = lado === 'm' ? 1 : -1; // a do Detalhamento cresce arrastando para a esquerda
  const mover = useRef(onArrastar); mover.current = onArrastar;
  const comecar = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, p0 = pos;
    setAtiva(true);
    document.body.classList.add('pp-resizing');
    // O fim do arraste é ouvido na janela inteira: soltar em qualquer lugar, cancelar ou trocar de janela sempre encerra.
    const onMove = (ev: PointerEvent) => mover.current(lado, p0 + sentido * (ev.clientX - x0));
    const fim = () => {
      setAtiva(false);
      document.body.classList.remove('pp-resizing');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      window.removeEventListener('blur', fim);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
    window.addEventListener('blur', fim);
  };
  useEffect(() => () => document.body.classList.remove('pp-resizing'), []);
  return (
    <div role="separator" aria-orientation="vertical" aria-label={rotulo} aria-valuenow={pos} tabIndex={0}
      className={`pp-split pp-split--${lado} ${ativa ? 'is-dragging' : ''}`}
      onPointerDown={comecar}
      onDoubleClick={() => onArrastar(lado, null)}
      onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); onArrastar(lado, pos + sentido * (e.key === 'ArrowRight' ? 24 : -24)); } }}
      title="Arraste para ajustar a largura (duplo clique volta ao padrão)">
      <span aria-hidden />
    </div>
  );
}
