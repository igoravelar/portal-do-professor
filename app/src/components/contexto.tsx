import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton, Select } from './controls';
import { Modal } from './overlays';
import { disciplinas, lotacao, periodos, turmas, unidades } from '../data/mock';

/* Contexto de trabalho (ano letivo, escola, turma, disciplina, período).
   Não fica mais na topbar: cada tela que precisa de filtro mostra a
   sequência escolhida no seu topo e um botão ⇄ que abre esta janela.   */
export type Contexto = { ano?: string; unidadeId?: string; turmaId?: string; disciplinaId?: string; periodoId?: string };
export const ANOS_LETIVOS = ['2026', '2025'];
export const curtoEscola = (nome: string) => nome.replace('Escola Municipal', 'EM');

type Passo = { k: keyof Contexto; rotulo: string; valor?: string; titulo?: string };
function passos(ctx: Contexto): Passo[] {
  const u = unidades.find(x => x.id === ctx.unidadeId);
  const t = turmas.find(x => x.id === ctx.turmaId);
  return [
    { k: 'ano', rotulo: 'Ano', valor: ctx.ano },
    { k: 'unidadeId', rotulo: 'Escola', valor: u && curtoEscola(u.nome), titulo: u?.nome },
    { k: 'turmaId', rotulo: 'Turma', valor: t && `${t.nome} · ${t.turno}` },
    { k: 'disciplinaId', rotulo: 'Disciplina', valor: disciplinas.find(x => x.id === ctx.disciplinaId)?.nome },
    { k: 'periodoId', rotulo: 'Período', valor: periodos.find(x => x.id === ctx.periodoId)?.nome.replace('BIMESTRE', 'Bimestre') },
  ];
}

/** Sequência escolhida, no topo da tela, com o botão ⇄ para trocar. */
export function ContextoPagina({ ctx, onTrocar, dica, depois }: { ctx: Contexto; onTrocar: () => void; dica?: string; depois?: ReactNode }) {
  const ps = passos(ctx);
  const falta = ps.some(p => !p.valor);
  return (
    <div className={`pp-pagectx ${falta ? 'is-incomplete' : ''}`}>
      {/* caixa dos filtros com o botão ⇄ colado à direita, na mesma altura */}
      <div className="pp-pagectx__box">
        <ol className="pp-pagectx__trail" aria-label="Contexto da tela">
          {ps.map(p => (
            <li key={p.k} className={p.valor ? '' : 'is-empty'} title={p.titulo}>
              <small>{p.rotulo}</small>
              <b>{p.valor ?? 'Escolher'}</b>
            </li>
          ))}
        </ol>
        <IconButton variant="solid" icon="swap" label="Trocar ano, escola, turma, disciplina e período" onClick={onTrocar} className="pp-pagectx__swap" />
        {dica && <div className="pp-pagectx__tip" role="note">{dica}</div>}
      </div>
      {depois}
    </div>
  );
}

/** Escolha de todas as instâncias do contexto de uma vez.
    `dentro`: aparece só sobre a área de trabalho da tela (véu preto 50%, como na Agenda);
    sem `dentro`: janela modal comum.                                              */
export function ContextoModal({ open, ctx, onClose, onAplicar, dentro, obrigatorio }: {
  open: boolean; ctx: Contexto; onClose: () => void; onAplicar: (c: Contexto) => void; dentro?: boolean; obrigatorio?: boolean;
}) {
  const [d, setD] = useState<Contexto>(ctx);
  // "Suas turmas" só é filtrada pelas combos que o usuário mexeu nesta abertura
  // (ao abrir com o contexto atual preenchido, todas as turmas continuam à mão)
  const [filtrando, setFiltrando] = useState(false);
  useEffect(() => { if (open) { setD(ctx); setFiltrando(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open || !dentro) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.pp-select.is-open')) onClose(); };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [open, dentro, onClose]);
  if (!open) return null;
  const turmasOpts = turmas.filter(t => t.unidadeId === d.unidadeId).map(t => ({ value: t.id, label: `${t.nome} · ${t.turno}` }));
  const discOpts = d.turmaId ? disciplinas.filter(x => lotacao[d.turmaId!]?.includes(x.id)).map(x => ({ value: x.id, label: x.nome })) : [];
  const escolherTurma = (turmaId: string) => { const ds = lotacao[turmaId] ?? []; setFiltrando(true); setD({ ...d, turmaId, disciplinaId: ds.length === 1 ? ds[0] : undefined }); };
  const completo = !!(d.ano && d.unidadeId && d.turmaId && d.disciplinaId && d.periodoId);
  const todos = turmas.flatMap(t => (lotacao[t.id] ?? []).map(dId => ({ t, disc: disciplinas.find(x => x.id === dId)! })));
  const atalhos = !filtrando ? todos : todos.filter(({ t, disc }) =>
    (!d.unidadeId || t.unidadeId === d.unidadeId) && (!d.turmaId || t.id === d.turmaId) && (!d.disciplinaId || disc.id === d.disciplinaId));
  const titulo = 'Onde você quer trabalhar?';
  const rodape = <>
    {!obrigatorio && <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>}
    <Button size="sm" disabled={!completo} onClick={() => { onAplicar(d); onClose(); }}>Aplicar</Button>
  </>;
  const corpo = <>
    <div className="pp-ctxmodal__grid">
      <Campo rotulo="Ano letivo">
        <Select label="Ano letivo" accent placeholder="Selecione o ano..." width="100%" value={d.ano}
          options={ANOS_LETIVOS.map(a => ({ value: a, label: a }))} onChange={v => { setFiltrando(true); setD({ ...d, ano: v }); }} />
      </Campo>
      <Campo rotulo="Período">
        <Select label="Período" accent icon="ctx-periodo" placeholder="Selecione o período..." width="100%" value={d.periodoId}
          options={periodos.map(p => ({ value: p.id, label: p.nome }))} onChange={v => { setFiltrando(true); setD({ ...d, periodoId: v }); }} />
      </Campo>
      <Campo rotulo="Escola" largo>
        <Select label="Escola" accent icon="ctx-unidade" placeholder="Selecione a escola..." width="100%" value={d.unidadeId}
          options={unidades.map(u => ({ value: u.id, label: u.nome }))} onChange={v => { setFiltrando(true); setD({ ...d, unidadeId: v, turmaId: undefined, disciplinaId: undefined }); }} />
      </Campo>
      <Campo rotulo="Turma">
        <Select label="Turma" accent icon="ctx-turma" placeholder={d.unidadeId ? 'Selecione a turma...' : 'Escolha a escola antes'} width="100%" disabled={!d.unidadeId}
          value={d.turmaId} options={turmasOpts} onChange={escolherTurma} />
      </Campo>
      <Campo rotulo="Disciplina">
        <Select label="Disciplina" accent icon="ctx-disciplina" placeholder={d.turmaId ? 'Selecione a disciplina...' : 'Escolha a turma antes'} width="100%" disabled={!d.turmaId}
          value={d.disciplinaId} options={discOpts} onChange={v => { setFiltrando(true); setD({ ...d, disciplinaId: v }); }} />
      </Campo>
    </div>
    <section className="pp-ctxmodal__atalhos">
      <h3>
        Suas turmas
        {filtrando && atalhos.length < todos.length && <>
          <span className="pp-ctxmodal__conta">{atalhos.length} de {todos.length}</span>
          <button type="button" className="pp-ctxmodal__todas" onClick={() => setFiltrando(false)}>Ver todas</button>
        </>}
      </h3>
      <GradeAnimada ordem={todos.map(({ t, disc }) => t.id + disc.id)} vazio={<p className="pp-ctxmodal__vazio">Nenhuma turma sua com essa combinação.</p>}>
        {atalhos.map(({ t, disc }) => {
          const on = d.turmaId === t.id && d.disciplinaId === disc.id;
          return (
            <button key={t.id + disc.id} type="button" className={`pp-switch-card ${on ? 'is-on' : ''}`}
              onClick={() => setD({ ...d, unidadeId: t.unidadeId, turmaId: t.id, disciplinaId: disc.id, ano: d.ano ?? ANOS_LETIVOS[0], periodoId: d.periodoId ?? 'b4' })}>
              <span className="pp-switch-card__badge">{t.curto ?? t.nome.replace(/º ANO /, '')}</span>
              <span className="pp-switch-card__txt"><b>{t.nome} · {disc.nome}</b><small>{curtoEscola(unidades.find(u => u.id === t.unidadeId)!.nome)} · {t.turno}</small></span>
            </button>
          );
        })}
      </GradeAnimada>
    </section>
  </>;

  if (!dentro) {
    return <Modal open onClose={onClose} title={titulo} width={600} bodyClass="pp-ctxmodal" footer={rodape}>{corpo}</Modal>;
  }
  return (
    <div className="pp-agenda__scrim pp-ctxscrim" onMouseDown={e => { if (!obrigatorio && e.target === e.currentTarget) onClose(); }}>
      <div className="pp-ctxcard" role="dialog" aria-modal="false" aria-label={titulo}>
        <header className="pp-ctxcard__head">
          <h2>{titulo}</h2>
          {!obrigatorio && <button type="button" className="pp-close" aria-label="Fechar" onClick={onClose}>×</button>}
        </header>
        <div className="pp-ctxcard__body pp-ctxmodal">{corpo}</div>
        <footer className="pp-ctxcard__foot">{rodape}</footer>
      </div>
    </div>
  );
}

function Campo({ rotulo, largo, children }: { rotulo: string; largo?: boolean; children: React.ReactNode }) {
  return <div className={`pp-ctxmodal__field ${largo ? 'is-wide' : ''}`}><span className="pp-field__label">{rotulo}</span>{children}</div>;
}

/* Grade com animação: os cartões que saem somem (fade + leve encolhida) e os que ficam
   deslizam para as novas posições (técnica FLIP), sempre ocupando o canto superior esquerdo. */
function GradeAnimada({ children, vazio, ordem }: { children: React.ReactElement[]; vazio: ReactNode; ordem: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useRef(new Map<string, DOMRect>());
  const altura = useRef<{ h: number; anim?: Animation }>({ h: 0 });
  const [saindo, setSaindo] = useState<React.ReactElement[]>([]);
  const chaves = children.map(c => String(c.key)).join('|');
  const [ultimo, setUltimo] = useState({ chaves, els: children });
  // quem saiu fica um instante na tela, desaparecendo, antes de a grade se reorganizar
  if (ultimo.chaves !== chaves) {
    const agora = new Set(children.map(c => String(c.key)));
    const foram = [...ultimo.els, ...saindo].filter((c, i, arr) => !agora.has(String(c.key)) && arr.findIndex(x => x.key === c.key) === i);
    setUltimo({ chaves, els: children });
    setSaindo(foram);
  }
  useEffect(() => {
    if (!saindo.length) return;
    const t = setTimeout(() => setSaindo([]), 170);
    return () => clearTimeout(t);
  }, [saindo]);

  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const novo = new Map<string, DOMRect>();
    el.querySelectorAll<HTMLElement>(':scope > [data-k]').forEach(c => {
      const k = c.dataset.k!, r = c.getBoundingClientRect();
      novo.set(k, r);
      const v = pos.current.get(k);
      if (reduz || c.classList.contains('is-saindo')) return;
      if (!v) { c.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); return; }
      const dx = v.left - r.left, dy = v.top - r.top;
      if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    pos.current = novo;
    // a lista (e com ela a janela) encolhe ou cresce com animação quando o filtro muda
    const a = altura.current;
    const mostrada = el.getBoundingClientRect().height;
    const rodando = !!a.anim;
    a.anim?.cancel(); a.anim = undefined;
    const natural = el.getBoundingClientRect().height;
    const de = rodando ? mostrada : a.h; // parte de onde está (no meio de outra animação) ou da altura anterior
    if (a.h && !reduz && Math.abs(de - natural) > 1) {
      a.anim = el.animate([{ height: `${de}px` }, { height: `${natural}px` }], { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' });
      a.anim.onfinish = () => { a.anim = undefined; };
    }
    a.h = natural;
  });

  const ix = (c: React.ReactElement) => ordem.indexOf(String(c.key));
  const itens = saindo.length ? [...children, ...saindo].sort((a, b) => ix(a) - ix(b)) : children;
  return (
    <div ref={ref} className="pp-switch-grid">
      {itens.map(c => (
        <div key={String(c.key)} data-k={String(c.key)} className={`pp-switch-grid__cel ${saindo.includes(c) ? 'is-saindo' : ''}`} aria-hidden={saindo.includes(c) || undefined}>{c}</div>
      ))}
      {!children.length && !saindo.length && vazio}
    </div>
  );
}
