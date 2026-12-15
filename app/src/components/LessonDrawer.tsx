import { useEffect, useMemo, useState } from 'react';
import { Drawer, Modal, useToast } from './overlays';
import { Button, SearchField, Segmented, Switch, TextField } from './controls';
import { Icon } from './Icon';
import { DoubleCheck, type AbaAula } from './LessonCard';
import { alunosDaTurma } from '../data/mock';
import { DIAS, MESES, disciplinaDe, fromISO, statusDaAula, turmaDe, unidadeDe, type Aula } from '../lib/agenda';
import { CONFIG_ESCOLA, matrizDa, rascunhoDe, type Matriz } from '../lib/planejamento';
import { Pcd } from './Pcd';

/** Regra por cliente: exige plano de aula antes de liberar a chamada. */
const EXIGE_PLANEJAMENTO = true;

type Props = { aula: Aula | null; aba: AbaAula; onClose: () => void; onSave: (a: Aula) => void; onChangeAba: (a: AbaAula) => void; onEditarPlano?: (a: Aula) => void };

export function LessonDrawer({ aula, aba, onClose, onSave, onChangeAba, onEditarPlano }: Props) {
  const toast = useToast();
  const [draft, setDraft] = useState<Aula | null>(aula);
  const [dirty, setDirty] = useState(false);
  const [busca, setBusca] = useState('');
  const [soFaltas, setSoFaltas] = useState<'todos' | 'faltas'>('todos');
  const [confirmarNM, setConfirmarNM] = useState(false); // confirmação de “aula não ministrada”

  useEffect(() => { setDraft(aula); setDirty(false); setBusca(''); setSoFaltas('todos'); }, [aula]);

  const alunos = useMemo(() => (aula ? alunosDaTurma(aula.turmaId) : []), [aula]);
  if (!aula || !draft) return null;

  const st = statusDaAula(aula);
  const disc = disciplinaDe(aula);
  const turma = turmaDe(aula);
  const d = fromISO(aula.data);
  const update = (fn: (a: Aula) => Aula) => { setDraft(x => (x ? fn(x) : x)); setDirty(true); };
  const close = () => { if (dirty && !window.confirm('Há alterações não salvas. Deseja sair sem salvar?')) return; onClose(); };

  const salvar = () => {
    let next = draft;
    if (aba === 'chamada') next = { ...draft, chamada: { ...draft.chamada, feita: true } };
    onSave(next);
    setDirty(false);
    toast(aba === 'plano' ? 'Plano de aula salvo.' : aba === 'conteudo' ? 'Conteúdo ministrado salvo.' : `Chamada salva: ${next.chamada.naoMinistrada ? 'aula não ministrada' : `${next.chamada.faltas.length} falta(s)`}.`);
  };

  const matriculados = alunos.filter(a => a.situacao === 'Cursando');
  const presentes = matriculados.length - draft.chamada.faltas.length;
  const chamadaBloqueio = st.tempo === 'futura' ? 'futura' : EXIGE_PLANEJAMENTO && !draft.plano ? 'sem-plano' : null;
  const lista = alunos.filter(a => (!busca || a.nome.toLowerCase().includes(busca.toLowerCase())) && (soFaltas === 'todos' || draft.chamada.faltas.includes(a.id)));

  const tabs: { key: AbaAula; label: string; estado: 'ok' | 'pendente' | 'vazio' }[] = [
    { key: 'plano', label: 'Plano de aula', estado: st.plano.estado },
    { key: 'conteudo', label: 'Conteúdo ministrado', estado: st.conteudo.estado },
    { key: 'chamada', label: 'Chamada', estado: st.faltas.estado },
  ];

  const plano = draft.plano;
  const footer = aba === 'plano' ? (
    <>
      {plano && (
        <p className={`pp-plan-state pp-plan-state--foot ${plano.rejeicao ? 'is-rejeitado' : plano.validado ? 'is-validado' : ''}`}>
          {plano.rejeicao
            ? <><span className="is-reject"><DoubleCheck /></span><span><b>Plano rejeitado pelo coordenador.</b> {plano.rejeicao.obs}</span></>
            : plano.validado ? <><span className="is-ok"><DoubleCheck /></span>Plano validado pelo coordenador.</> : <><Icon name="check" size={14} />Plano criado. Aguardando validação do coordenador.</>}
        </p>
      )}
      <span style={{ flex: 1 }} />
      <Button variant="ghost" onClick={close}>Cancelar</Button>
      {onEditarPlano && <Button icon="pencil" onClick={() => onEditarPlano(draft)}>{plano ? 'Editar plano' : 'Criar plano'}</Button>}
    </>
  ) : (aba === 'chamada' && chamadaBloqueio) ? null : (
    <>
      {aba === 'chamada' && !draft.chamada.naoMinistrada && <span className="pp-drawer__count"><b>{presentes}</b> de {matriculados.length} presentes</span>}
      <span style={{ flex: 1 }} />
      <Button variant="ghost" onClick={close}>Cancelar</Button>
      <Button onClick={salvar} disabled={!dirty && !(aba === 'chamada' && !aula.chamada.feita)}>
        {aba === 'chamada' ? 'Salvar chamada' : 'Salvar conteúdo'}
      </Button>
    </>
  );

  const nFaltas = draft.chamada.faltas.length;
  return (
    <>
    <Drawer open onClose={close} footer={footer} header={
      <>
        <div className={`pp-chip pp-chip--${st.tempo}`}>{st.tempo === 'agora' ? 'Aula em andamento' : st.tempo === 'realizada' ? 'Aula realizada' : 'Próxima aula'}</div>
        <h2 className="pp-drawer__title">{disc.nome} · {turma.nome}</h2>
        <p className="pp-drawer__meta">
          <span className="pp-drawer__meta-item"><Icon name="bookmark" size={11} />{aula.ordem}ª aula · {aula.inicio}–{aula.fim} · {DIAS[d.getDay()].toLowerCase()}, {d.getDate()} de {MESES[d.getMonth()]}</span>
          <span className="pp-drawer__meta-item is-escola" title={unidadeDe(aula).nome}><Icon name="ctx-unidade" size={13} /><span>{unidadeDe(aula).nome.replace(/^Escola Municipal /, 'EM ')}</span></span>
        </p>
      </>
    }>
      <div className="pp-tabs" role="tablist" aria-label="Seções da aula">
        {tabs.map(t => (
          <button key={t.key} role="tab" type="button" aria-selected={aba === t.key} className={`pp-tabs__tab ${aba === t.key ? 'is-on' : ''}`} onClick={() => onChangeAba(t.key)}>
            {t.label}
            {t.estado !== 'vazio' && <span className={`pp-dot pp-dot--${t.estado}`} aria-label={t.estado === 'ok' ? 'concluído' : 'pendente'} />}
          </button>
        ))}
      </div>

      {aba === 'plano' && <PlanoLeitura aula={draft} />}

      {aba === 'conteudo' && (
        <div className="pp-form">
          {st.tempo === 'futura' && <div className="pp-callout pp-callout--info">Esta aula ainda não aconteceu. Você pode deixar o conteúdo preenchido e marcar como ministrado depois.</div>}
          <TextField label="Objetos de conhecimento / Campos de experiência" multiline value={draft.conteudo.objetos} onChange={v => update(a => ({ ...a, conteudo: { ...a.conteudo, objetos: v } }))} />
          <TextField label="Habilidades / Objetivos de aprendizagem" multiline value={draft.conteudo.habilidades} onChange={v => update(a => ({ ...a, conteudo: { ...a.conteudo, habilidades: v } }))} />
          <Switch label="Conteúdo ministrado" checked={draft.conteudo.ministrado} onChange={v => update(a => ({ ...a, conteudo: { ...a.conteudo, ministrado: v } }))} />
        </div>
      )}

      {aba === 'chamada' && chamadaBloqueio === 'futura' && (
        <div className="pp-empty">
          <Icon name="calendar" size={28} />
          <h3>A chamada abre no dia da aula</h3>
          <p>Enquanto isso, você já pode preparar o plano de aula.</p>
          <Button variant="secondary" onClick={() => onChangeAba('plano')}>Ir para o plano de aula</Button>
        </div>
      )}
      {aba === 'chamada' && chamadaBloqueio === 'sem-plano' && (
        <div className="pp-empty">
          <Icon name="row-plano" size={28} />
          <h3>Planeje para liberar a chamada</h3>
          <p>Esta rede exige o plano de aula antes de registrar a frequência.</p>
          <Button onClick={() => onChangeAba('plano')}>Fazer o plano de aula</Button>
        </div>
      )}
      {aba === 'chamada' && !chamadaBloqueio && (
        <div className="pp-roll">
          <Switch label="Aula prevista e não ministrada" checked={draft.chamada.naoMinistrada}
            onChange={v => (v ? setConfirmarNM(true) : update(a => ({ ...a, chamada: { ...a.chamada, naoMinistrada: false } })))} />
          {!draft.chamada.naoMinistrada && (
            <>
              <div className="pp-roll__tools">
                <SearchField value={busca} onChange={setBusca} placeholder="Buscar aluno..." label="Buscar aluno" />
                <Segmented label="Mostrar" value={soFaltas} onChange={setSoFaltas} options={[{ value: 'todos', label: 'Todos' }, { value: 'faltas', label: `Faltas (${draft.chamada.faltas.length})`, tone: 'danger' }]} />
              </div>
              <p className="pp-note">Todos começam como presentes. Marque só quem faltou e salve uma vez no final.</p>
              <ul className="pp-roll__list">
                {lista.map(al => {
                  const faltou = draft.chamada.faltas.includes(al.id);
                  const inativo = al.situacao !== 'Cursando';
                  return (
                    <li key={al.id} className={`pp-roll__item ${faltou ? 'is-absent' : ''} ${inativo ? 'is-inactive' : ''}`}>
                      <span className="pp-roll__num">{String(al.numero).padStart(2, '0')}</span>
                      <span className="pp-roll__avatar" aria-hidden>{al.nome.split(' ').map(p => p[0]).slice(0, 2).join('')}</span>
                      <span className="pp-roll__name"><span>{al.nome}<Pcd id={al.id} /></span>{inativo && <small>{al.situacao}</small>}</span>
                      {!inativo && (
                        <Segmented label={`Frequência de ${al.nome}`} value={faltou ? 'f' : 'p'}
                          onChange={v => update(a => ({ ...a, chamada: { ...a.chamada, faltas: v === 'f' ? [...a.chamada.faltas, al.id] : a.chamada.faltas.filter(x => x !== al.id) } }))}
                          options={[{ value: 'p', label: 'Presente' }, { value: 'f', label: 'Faltou', tone: 'danger' }]} />
                      )}
                    </li>
                  );
                })}
                {lista.length === 0 && <li className="pp-note">Nenhum aluno encontrado.</li>}
              </ul>
            </>
          )}
        </div>
      )}
    </Drawer>
    {confirmarNM && (
      <Modal open onClose={() => setConfirmarNM(false)} title="Marcar como aula não ministrada?" width={480}
        footer={<>
          <Button variant="secondary" size="sm" onClick={() => setConfirmarNM(false)}>Voltar</Button>
          <Button variant="danger" size="sm" onClick={() => { update(a => ({ ...a, chamada: { ...a.chamada, naoMinistrada: true, faltas: [] } })); setConfirmarNM(false); }}>
            {nFaltas ? `Apagar ${nFaltas} ${nFaltas === 1 ? 'falta' : 'faltas'} e continuar` : 'Marcar como não ministrada'}
          </Button>
        </>}>
        <div className="pp-confirma">
          <span className="pp-confirma__icone" aria-hidden><Icon name="question" size={16} /></span>
          <p className="pp-plan__modal-txt">
            {nFaltas
              ? <>Esta chamada tem <b>{nFaltas} {nFaltas === 1 ? 'falta registrada' : 'faltas registradas'}</b>. Se você prosseguir, <b>todos os registros de faltas desta aula serão apagados</b> e a aula ficará sem chamada. Essa ação vale quando você salvar.</>
              : <>A aula ficará registrada como prevista e não ministrada, sem chamada. Nenhuma falta foi registrada nesta aula, então nada será apagado.</>}
          </p>
        </div>
      </Modal>
    )}
    </>
  );
}


/* ------------------------------------------------- Plano (só leitura) */
/** Plano da aula em cascata: tópicos da Matriz (nível a nível) e o Detalhamento da aula. Situação e Editar plano ficam no rodapé. */
function PlanoLeitura({ aula }: { aula: Aula }) {
  const cfg = CONFIG_ESCOLA[aula.unidadeId];
  const matriz = useMemo(() => matrizDa(aula.unidadeId, aula.turmaId, aula.disciplinaId).matriz, [aula.unidadeId, aula.turmaId, aula.disciplinaId]);
  const r = useMemo(() => (cfg ? rascunhoDe(aula, cfg, matriz) : null), [aula, cfg, matriz]);
  const p = aula.plano;

  if (!p || !r) return (
    <div className="pp-empty">
      <Icon name="row-plano" size={28} />
      <h3>Esta aula ainda não tem plano</h3>
      <p>O plano é feito na tela de Planejamentos, com a Matriz Curricular e o detalhamento da aula. Use <b>Criar plano</b>, no rodapé.</p>
    </div>
  );
  const sel = new Set(r.topicos);
  const campos = (cfg?.campos ?? []).filter(c => r.campos[c.id]?.trim());
  return (
    <div className="pp-planview">
      {matriz && sel.size > 0 && (
        <section className="pp-planview__sec">
          <h3 className="pp-planview__h">{matriz.nome} · {matriz.descricao}</h3>
          <Cascata matriz={matriz} pai={null} sel={sel} />
        </section>
      )}
      <section className="pp-planview__sec">
        <h3 className="pp-planview__h">Detalhamento da aula</h3>
        {campos.length ? (
          <dl className="pp-planview__campos">
            {campos.map(c => <div key={c.id}><dt>{c.label}</dt><dd>{r.campos[c.id]}</dd></div>)}
          </dl>
        ) : <p className="pp-note">Nenhum detalhamento preenchido.</p>}
      </section>
    </div>
  );
}

function Cascata({ matriz, pai, sel }: { matriz: Matriz; pai: string | null; sel: Set<string> }) {
  const itens = (matriz.filhos.get(pai) ?? []).filter(t => sel.has(t.id));
  if (!itens.length) return null;
  return (
    <ul className={`pp-cascata ${pai ? '' : 'is-raiz'}`}>
      {itens.map(t => (
        <li key={t.id} className={`pp-cascata__item is-n${t.nivel}`}>
          <small className="pp-cascata__nivel">{matriz.niveis[t.nivel - 1]}</small>
          <p className="pp-cascata__txt">{t.codigo && <b className="pp-cascata__cod">{t.codigo}</b>}{t.texto}</p>
          <Cascata matriz={matriz} pai={t.id} sel={sel} />
        </li>
      ))}
    </ul>
  );
}
