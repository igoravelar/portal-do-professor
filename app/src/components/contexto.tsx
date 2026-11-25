import { useEffect, useState, type ReactNode } from 'react';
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
  useEffect(() => { if (open) setD(ctx); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open || !dentro) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.pp-select.is-open')) onClose(); };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [open, dentro, onClose]);
  if (!open) return null;
  const turmasOpts = turmas.filter(t => t.unidadeId === d.unidadeId).map(t => ({ value: t.id, label: `${t.nome} · ${t.turno}` }));
  const discOpts = d.turmaId ? disciplinas.filter(x => lotacao[d.turmaId!]?.includes(x.id)).map(x => ({ value: x.id, label: x.nome })) : [];
  const escolherTurma = (turmaId: string) => { const ds = lotacao[turmaId] ?? []; setD({ ...d, turmaId, disciplinaId: ds.length === 1 ? ds[0] : undefined }); };
  const completo = !!(d.ano && d.unidadeId && d.turmaId && d.disciplinaId && d.periodoId);
  const atalhos = turmas.flatMap(t => (lotacao[t.id] ?? []).map(dId => ({ t, disc: disciplinas.find(x => x.id === dId)! })));
  const titulo = 'Onde você quer trabalhar?';
  const sub = 'Escolha o ano letivo, a escola, a turma, a disciplina e o período.';
  const rodape = <>
    {!obrigatorio && <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>}
    <Button size="sm" disabled={!completo} onClick={() => { onAplicar(d); onClose(); }}>Aplicar</Button>
  </>;
  const corpo = <>
    <div className="pp-ctxmodal__grid">
      <Campo rotulo="Ano letivo">
        <Select label="Ano letivo" accent placeholder="Selecione o ano..." width="100%" value={d.ano}
          options={ANOS_LETIVOS.map(a => ({ value: a, label: a }))} onChange={v => setD({ ...d, ano: v })} />
      </Campo>
      <Campo rotulo="Período">
        <Select label="Período" accent icon="ctx-periodo" placeholder="Selecione o período..." width="100%" value={d.periodoId}
          options={periodos.map(p => ({ value: p.id, label: p.nome }))} onChange={v => setD({ ...d, periodoId: v })} />
      </Campo>
      <Campo rotulo="Escola" largo>
        <Select label="Escola" accent icon="ctx-unidade" placeholder="Selecione a escola..." width="100%" value={d.unidadeId}
          options={unidades.map(u => ({ value: u.id, label: u.nome }))} onChange={v => setD({ ...d, unidadeId: v, turmaId: undefined, disciplinaId: undefined })} />
      </Campo>
      <Campo rotulo="Turma">
        <Select label="Turma" accent icon="ctx-turma" placeholder={d.unidadeId ? 'Selecione a turma...' : 'Escolha a escola antes'} width="100%" disabled={!d.unidadeId}
          value={d.turmaId} options={turmasOpts} onChange={escolherTurma} />
      </Campo>
      <Campo rotulo="Disciplina">
        <Select label="Disciplina" accent icon="ctx-disciplina" placeholder={d.turmaId ? 'Selecione a disciplina...' : 'Escolha a turma antes'} width="100%" disabled={!d.turmaId}
          value={d.disciplinaId} options={discOpts} onChange={v => setD({ ...d, disciplinaId: v })} />
      </Campo>
    </div>
    <section className="pp-ctxmodal__atalhos">
      <h3>Suas turmas</h3>
      <div className="pp-switch-grid">
        {atalhos.map(({ t, disc }) => {
          const on = d.turmaId === t.id && d.disciplinaId === disc.id;
          return (
            <button key={t.id + disc.id} type="button" className={`pp-switch-card ${on ? 'is-on' : ''}`}
              onClick={() => setD({ ...d, unidadeId: t.unidadeId, turmaId: t.id, disciplinaId: disc.id, ano: d.ano ?? ANOS_LETIVOS[0], periodoId: d.periodoId ?? 'b4' })}>
              <span className="pp-switch-card__badge">{t.nome.replace(/º ANO /, '')}</span>
              <span className="pp-switch-card__txt"><b>{t.nome} · {disc.nome}</b><small>{curtoEscola(unidades.find(u => u.id === t.unidadeId)!.nome)} · {t.turno}</small></span>
            </button>
          );
        })}
      </div>
    </section>
  </>;

  if (!dentro) {
    return <Modal open onClose={onClose} title={titulo} subtitle={sub} width={600} bodyClass="pp-ctxmodal" footer={rodape}>{corpo}</Modal>;
  }
  return (
    <div className="pp-agenda__scrim pp-ctxscrim" onMouseDown={e => { if (!obrigatorio && e.target === e.currentTarget) onClose(); }}>
      <div className="pp-ctxcard" role="dialog" aria-modal="false" aria-label={titulo}>
        <header className="pp-ctxcard__head">
          <div><h2>{titulo}</h2><p>{sub}</p></div>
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
