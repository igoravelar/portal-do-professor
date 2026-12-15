import { Pcd } from '../components/Pcd';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Button, Select } from '../components/controls';
import { Drawer, Modal, useToast } from '../components/overlays';
import { ContextoModal, ContextoPagina, type Contexto } from '../components/contexto';
import { CampoPeriodo } from '../components/CampoPeriodo';
import { alunosDaTurma, disciplinas, lotacao, periodos, turmas, type Aluno } from '../data/mock';
import { MESES, pad, TODAY, toISO, startOfWeek, addDays } from '../lib/agenda';
import {
  CAMPOS_ESP, alunosEspeciais, marcaDe, matriculaDe, preenchidosIniciais, relDef, rotulosMarca,
  type CampoEsp, type CampoRel, type Preenchimento, type RelDef, type RelKey, type Vals,
} from '../lib/relatorios';

/* =====================================================================
   Relatórios — uma tela por relatório (aberta pelo submenu Relatórios)
   - Topo: título, descrição e o contexto (ano, escola, turma, disciplina, período).
   - Corpo: o formulário dos parâmetros (linhas rótulo · controle) e, ao lado,
     o resumo "Vai sair assim" com as regras do relatório.
   - Rodapé: barra de ações com Limpar (volta aos padrões) e Gerar.
   - Educação Integrativa: a lista mostra só os alunos do público do relatório,
     com o que já foi preenchido em cada bimestre, e o botão Preencher/Editar
     abre o lançamento (RA-02) num painel lateral.
   O PDF de cada relatório será desenhado na próxima etapa.
   ===================================================================== */
const HOJE = toISO(TODAY);
const brCurto = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const nomePer = (id?: string) => periodos.find(p => p.id === id)?.nome.replace('BIMESTRE', 'bimestre') ?? '';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const comAno = (ano: string, mmdd: string) => `${ano}${mmdd.slice(4)}`;

/** Meses do ano letivo (do início do 1º ao fim do último bimestre). */
function mesesDoAno(ano: string) {
  const ini = Number(periodos[0].inicio.slice(5, 7)) - 1, fim = Number(periodos[periodos.length - 1].fim.slice(5, 7)) - 1;
  return Array.from({ length: fim - ini + 1 }, (_, i) => {
    const m = ini + i, primeiro = `${ano}-${pad(m + 1)}-01`, ultimo = toISO(new Date(Number(ano), m + 1, 0));
    const de = primeiro < comAno(ano, periodos[0].inicio) ? comAno(ano, periodos[0].inicio) : primeiro;
    const ate = ultimo > comAno(ano, periodos[periodos.length - 1].fim) ? comAno(ano, periodos[periodos.length - 1].fim) : ultimo;
    return { value: String(m + 1), label: cap(MESES[m]), hint: `${brCurto(de)} a ${brCurto(ate)}` };
  });
}
function mesPadrao(ctx: Contexto) {
  const ano = ctx.ano ?? '2026', p = periodos.find(x => x.id === ctx.periodoId) ?? periodos[periodos.length - 1];
  const [ini, fim] = [comAno(ano, p.inicio), comAno(ano, p.fim)];
  const ref = HOJE >= ini && HOJE <= fim ? HOJE : ini;
  return String(Number(ref.slice(5, 7)));
}
/** Mês inteiro (0–11), limitado ao ano letivo. */
function mesInteiro(ano: string, m: number) {
  const a = comAno(ano, periodos[0].inicio), z = comAno(ano, periodos[periodos.length - 1].fim);
  const ini = `${ano}-${pad(m + 1)}-01`, fim = toISO(new Date(Number(ano), m + 1, 0));
  return { ini: ini < a ? a : ini, fim: fim > z ? z : fim };
}
/** Semana atual (segunda a sexta), dentro do ano letivo. */
function semanaAtual() {
  const seg = addDays(startOfWeek(TODAY), 1);
  return { ini: toISO(seg), fim: toISO(addDays(seg, 4)) };
}

function padroes(def: RelDef, ctx: Contexto): Vals {
  const turma = turmas.find(t => t.id === ctx.turmaId);
  const v: Vals = {};
  for (const c of def.campos) {
    if (c.tipo === 'seg' || c.tipo === 'select') v[c.id] = c.id === 'avaliacao' && turma?.etapa === 'infantil' ? 'conceitual'
      : c.padrao === 'periodo' && !c.opcoes.some(o => o.value === 'periodo') ? (c.opcoes.some(o => o.value === ctx.periodoId) ? ctx.periodoId! : c.opcoes[0].value) // bimestres nas opções: vem o do filtro
      : c.padrao;
    else if (c.tipo === 'mes') v.mes = mesPadrao(ctx);
    else if (c.tipo === 'datas') {
      const ano = ctx.ano ?? '2026';
      const s = c.inicial === 'mes' ? mesInteiro(ano, Number(mesPadrao(ctx)) - 1) : semanaAtual();
      v.dataIni = s.ini; v.dataFim = s.fim;
    }
    else if (c.tipo === 'disciplinas') v.disciplinas = ctx.disciplinaId ? [ctx.disciplinaId] : [];
    else if (c.tipo === 'alunos') v.alunos = !turma ? [] : def.especial ? [] /* definido com os preenchimentos */ : alunosDaTurma(turma.id).filter(a => a.situacao === 'Cursando').map(a => a.id);
  }
  return v;
}
const iguais = (a: Vals, b: Vals) => JSON.stringify(a) === JSON.stringify(b);

type Props = { rel: RelKey; ctx: Contexto; setCtx: (c: Contexto) => void };

export function RelatorioPage({ rel, ctx, setCtx }: Props) {
  const def = relDef(rel)!;
  const esp = def.especial;
  const toast = useToast();
  const [trocando, setTrocando] = useState(false);
  const turma = turmas.find(t => t.id === ctx.turmaId && t.unidadeId === ctx.unidadeId);
  const disc = disciplinas.find(d => d.id === ctx.disciplinaId);
  const pronto = !!(ctx.ano && turma && disc && ctx.periodoId);
  const ano = ctx.ano ?? '2026';

  /* ---------- educação especial: bimestre, preenchimentos e público */
  const [bim, setBim] = useState(ctx.periodoId ?? 'b4');
  useEffect(() => { if (ctx.periodoId) setBim(ctx.periodoId); }, [ctx.periodoId]);
  // preenchimentos por turma: calculados na hora (sem esperar um efeito), para a seleção inicial já sair certa
  const [porTurma, setPorTurma] = useState<Record<string, Record<string, Preenchimento>>>({});
  const preench = useMemo(() => (turma ? porTurma[turma.id] ?? preenchidosIniciais(turma.id) : {}), [turma, porTurma]);
  const gravarPreench = (k: string, p: Preenchimento) => { if (turma) setPorTurma(x => ({ ...x, [turma.id]: { ...preench, [k]: p } })); };
  const chaveP = (a: Aluno, b = bim) => `${rel}|${a.id}|${esp?.periodicidade === 'anual' ? 'ano' : b}`;
  const publico = useMemo(() => (turma && esp ? alunosEspeciais(turma.id, def) : []), [turma, esp, def]);
  const podeEmitir = (a: Aluno) => !esp?.exigePreenchido || !!preench[chaveP(a)];

  /* ---------- valores do formulário */
  const base = useMemo(() => {
    const v = padroes(def, ctx);
    if (esp) v.alunos = publico.filter(a => !esp.exigePreenchido || preench[chaveP(a)]).map(a => a.id);
    return v;
  }, [def, ctx.ano, ctx.turmaId, ctx.periodoId, ctx.disciplinaId, publico, bim, preench]); // eslint-disable-line react-hooks/exhaustive-deps
  const [v, setV] = useState<Vals>(base);
  useEffect(() => { setV(base); }, [ctx.ano, ctx.turmaId, ctx.periodoId, ctx.disciplinaId, bim]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (id: string, val: string | string[]) => setV(x => ({ ...x, [id]: val }));
  const visivel = (c: CampoRel) => !c.quando || c.quando(v);

  /* ---------- listas */
  const alunos = useMemo(() => (turma ? (esp ? publico : alunosDaTurma(turma.id)) : []), [turma, esp, publico]);
  const discDaTurma = turma ? disciplinas.filter(d => lotacao[turma.id]?.includes(d.id)) : [];
  const meses = mesesDoAno(ano);
  const marcados = (v.alunos as string[] | undefined) ?? [];

  /* ---------- validação */
  const erros: string[] = [];
  if (pronto) {
    if (def.campos.some(c => c.tipo === 'datas')) {
      const [i, f] = [v.dataIni as string, v.dataFim as string];
      if (!i || !f) erros.push('Informe a data inicial e a final.');
      else if (f < i) erros.push('A data final é anterior à inicial.');
    }
    if (def.campos.some(c => c.tipo === 'alunos') && !marcados.length) erros.push(esp && !alunos.length ? `Não há ${esp.publico} nesta turma.` : 'Marque pelo menos um aluno.');
    if (def.campos.some(c => c.tipo === 'disciplinas' && visivel(c)) && !(v.disciplinas as string[]).length) erros.push('Marque pelo menos uma disciplina.');
  }
  const alterado = !iguais(v, base);

  const limpar = () => setV(base);
  const gerar = () => {
    toast(`${def.titulo}: relatório gerado. O PDF será montado na próxima etapa do protótipo.`, 'info');
  };

  /* ---------- painel de preenchimento (educação especial) */
  const [editando, setEditando] = useState<{ a: Aluno; b: string } | null>(null);

  return (
    <div className="pp-page pp-rel">
      <div className="pp-page__head">
        <div>
          {/* título padrão de todas as telas de relatório; o nome do relatório fica na barra do container */}
          <h1 className="pp-page__title">Relatórios</h1>
          <p className="pp-page__subtitle">Escolha os parâmetros e clique em Gerar para emitir o relatório.</p>
        </div>
        <ContextoPagina ctx={ctx} onTrocar={() => setTrocando(true)}
          dica={trocando || pronto ? undefined : 'Clique aqui para escolher\nescola, turma e disciplina.'} />
      </div>

      <div className="pp-panel pp-rel__box">
        <h2 className="pp-rel__titulo" title={def.desc}>{def.titulo}</h2>
        <div className="pp-rel__corpo">
          <form className={`pp-rel__form ${pronto ? '' : 'is-locked'}`} aria-label={`Parâmetros do relatório: ${def.titulo}`} onSubmit={e => { e.preventDefault(); if (pronto && !erros.length) gerar(); }}>
            {esp && (
              <Linha rotulo={esp.periodicidade === 'anual' ? 'Ano letivo' : 'Bimestre'} dica={esp.periodicidade === 'anual' ? 'O PEI é anual: sai o plano do ano inteiro.' : 'O relatório é bimestral: escolha qual bimestre emitir.'}>
                {esp.periodicidade === 'anual'
                  ? <span className="pp-rel__fixo"><Icon name="calendar" size={13} />{ano}</span>
                  : <Seg valor={bim} onMudar={setBim} opcoes={periodos.map(p => ({ value: p.id, label: p.nome.replace(' BIMESTRE', ' bim.') }))} rotulo="Bimestre" disabled={!pronto} />}
              </Linha>
            )}
            {def.campos.filter(visivel).map(c => {
              if (c.tipo === 'seg') return (
                <Linha key={c.id} rotulo={c.rotulo} dica={c.dica}>
                  <Seg valor={v[c.id] as string} onMudar={x => set(c.id, x)} opcoes={c.opcoes} rotulo={c.rotulo} disabled={!pronto}
                    dicaOpcao={c.id === 'abrangencia' && v.abrangencia === 'periodo' ? `${nomePer(ctx.periodoId)}` : undefined} />
                </Linha>
              );
              if (c.tipo === 'select') return (
                <Linha key={c.id} rotulo={c.rotulo} dica={c.dica}>
                  <Select label={c.rotulo} placeholder="Selecione..." width={300} value={v[c.id] as string} disabled={!pronto} options={c.opcoes} onChange={x => set(c.id, x)} />
                </Linha>
              );
              if (c.tipo === 'mes') return (
                <Linha key={c.id} rotulo={c.rotulo} dica={`Meses do ano letivo de ${ano}.`}>
                  <Select label="Mês" icon="calendar" placeholder="Selecione o mês..." width={300} value={v.mes as string} disabled={!pronto} options={meses} onChange={x => set('mes', x)} />
                </Linha>
              );
              if (c.tipo === 'datas') {
                const min = comAno(ano, periodos[0].inicio), max = comAno(ano, periodos[periodos.length - 1].fim);
                const p = periodos.find(x => x.id === ctx.periodoId);
                const atalhos = [
                  { r: 'Esta semana', ...semanaAtual() },
                  { r: 'Este mês', ...mesInteiro(ano, TODAY.getMonth()) },
                  ...(p ? [{ r: cap(nomePer(p.id)), ini: comAno(ano, p.inicio), fim: comAno(ano, p.fim) }] : []),
                ];
                return (
                  <Linha key={c.id} rotulo={c.rotulo} dica={c.dica ?? 'De quando até quando saem os planos.'}>
                    <CampoPeriodo ini={v.dataIni as string} fim={v.dataFim as string} min={min} max={max} disabled={!pronto} rotulo={c.rotulo} atalhos={atalhos}
                      onMudar={(i, f) => setV(x => ({ ...x, dataIni: i, dataFim: f }))} />
                  </Linha>
                );
              }
              if (c.tipo === 'disciplinas') {
                const sel = v.disciplinas as string[];
                const uma = discDaTurma.length <= 1;
                return (
                  <Linha key={c.id} rotulo={c.rotulo} dica={uma ? `Você leciona só ${disc?.nome ?? 'uma disciplina'} nesta turma.` : 'As disciplinas que você leciona nesta turma.'}>
                    <div className="pp-rel__chips">
                      {(pronto ? discDaTurma : []).map(d => {
                        const on = sel.includes(d.id);
                        return (
                          <label key={d.id} className={`pp-rel__chip ${on ? 'is-on' : ''} ${uma ? 'is-fixo' : ''}`}>
                            <input type="checkbox" checked={on} disabled={uma} onChange={() => set('disciplinas', on ? sel.filter(x => x !== d.id) : [...sel, d.id])} />
                            <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>{d.nome}
                          </label>
                        );
                      })}
                      {!pronto && <span className="pp-rel__vazio">Escolha a turma no filtro.</span>}
                    </div>
                  </Linha>
                );
              }
              if (c.tipo === 'alunos') return (
                <ListaAlunos key={c.id} alunos={alunos} sel={marcados} onMudar={ids => set('alunos', ids)} pronto={pronto} dica={c.dica}
                  rotuloVazio={esp ? `Não há ${esp.publico} nesta turma.` : 'Nenhum aluno na turma.'}
                  especial={esp ? {
                    rel, bim, anual: esp.periodicidade === 'anual', exige: esp.exigePreenchido, semCampos: CAMPOS_ESP[rel]?.length === 0,
                    status: (a, b) => preench[chaveP(a, b)], podeEmitir, onPreencher: (a, b) => setEditando({ a, b }),
                  } : undefined} />
              );
              return null;
            })}
          </form>

        </div>

        <footer className="pp-notas__actions pp-rel__acoes" aria-label="Ações do relatório">
          <div className="pp-notas__btns">
            <Button variant="secondary" size="sm" icon="limpar" disabled={!pronto || !alterado} onClick={limpar}>Limpar</Button>
            <span title={!pronto ? 'Complete o filtro para gerar.' : erros[0]}><Button size="sm" icon="imprimir" disabled={!pronto || erros.length > 0} onClick={gerar}>Gerar</Button></span>{/* sem instrução no rodapé: o motivo de Gerar estar desabilitado fica só ao passar o mouse */}
          </div>
        </footer>
        <ContextoModal dentro open={trocando} ctx={ctx} onClose={() => setTrocando(false)} onAplicar={c => setCtx(c)} />
      </div>

      {editando && CAMPOS_ESP[rel] && (() => {
        const k = chaveP(editando.a, editando.b), al = editando.a;
        return (
          <PreencherDrawer def={def} campos={CAMPOS_ESP[rel]!} aluno={al} quando={esp?.periodicidade === 'anual' ? `Ano letivo ${ano}` : `${cap(nomePer(editando.b))} de ${ano}`}
            atual={preench[k]} onClose={() => setEditando(null)}
            onSalvar={vals => {
              gravarPreench(k, { em: HOJE, vals });
              // preencher o bimestre que vai ser emitido já libera e marca o aluno
              if ((esp?.periodicidade === 'anual' || editando.b === bim) && !marcados.includes(al.id)) set('alunos', [...marcados, al.id]);
              toast(`${def.titulo} de ${al.nome.split(' ')[0]} salvo.`);
              setEditando(null);
            }} />
        );
      })()}
    </div>
  );
}

/* ============================================================ peças */
function Linha({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <div className="pp-rel__linha">
      <div className="pp-rel__rot" title={dica}><b>{rotulo}</b></div>{/* sem descrição embaixo do título: a dica fica só ao passar o mouse */}
      <div className="pp-rel__ctl">{children}</div>
    </div>
  );
}

function Seg({ valor, onMudar, opcoes, rotulo, disabled, dicaOpcao }: { valor: string; onMudar: (v: string) => void; opcoes: { value: string; label: string }[]; rotulo: string; disabled?: boolean; dicaOpcao?: string }) {
  return (
    <span className="pp-rel__segw">
      <span className={`pp-seg ${disabled ? 'is-disabled' : ''}`} role="radiogroup" aria-label={rotulo}>
        {opcoes.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={valor === o.value} disabled={disabled}
            className={`pp-seg__opt ${valor === o.value ? 'is-on pp-seg__opt--ok' : ''}`} onClick={() => onMudar(o.value)}>{o.label}</button>
        ))}
      </span>
      {dicaOpcao && <small className="pp-rel__dicaop">{dicaOpcao}</small>}
    </span>
  );
}

type Especial = {
  rel: RelKey; bim: string; anual: boolean; exige: boolean; semCampos: boolean;
  status: (a: Aluno, bim?: string) => Preenchimento | undefined; podeEmitir: (a: Aluno) => boolean; onPreencher: (a: Aluno, bim: string) => void;
};
function ListaAlunos({ alunos, sel, onMudar, pronto, dica, rotuloVazio, especial }: {
  alunos: Aluno[]; sel: string[]; onMudar: (ids: string[]) => void; pronto: boolean; dica?: string; rotuloVazio: string; especial?: Especial;
}) {
  const habilitados = alunos.filter(a => !especial || especial.podeEmitir(a));
  const cursando = habilitados.filter(a => a.situacao === 'Cursando');
  const alternar = (id: string) => onMudar(sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]);
  const preenchidos = especial ? alunos.filter(a => especial.status(a)).length : 0;
  return (
    <div className="pp-rel__alunos">
      <div className="pp-rel__alhead">
        <div className="pp-rel__rot" title={especial ? (especial.exige ? 'Só dá para emitir para quem já tem o relatório preenchido.' : 'Quem não tem o relatório preenchido sai com os campos em branco.') : dica}>
          <b>Alunos</b>
        </div>
        {pronto && alunos.length > 0 && (
          <div className="pp-rep__acoes pp-rel__selacoes">
            <span>Marcados <b>{sel.length}</b> de {alunos.length}</span>
            {especial && <span className="pp-rel__prog">· {preenchidos} {preenchidos === 1 ? 'preenchido' : 'preenchidos'}{especial.anual ? '' : ' no bimestre'}</span>}
            {!especial && cursando.length < habilitados.length && <button type="button" onClick={() => onMudar(cursando.map(a => a.id))}>Só cursando</button>}
            <button type="button" onClick={() => onMudar(habilitados.map(a => a.id))}>Todos</button>
            <button type="button" onClick={() => onMudar([])}>Nenhum</button>
          </div>
        )}
      </div>
      {!pronto ? <div className="pp-rel__alvazio">A lista aparece depois de escolher a turma no filtro.</div>
        : alunos.length === 0 ? <div className="pp-rel__alvazio"><Icon name="search" size={16} />{rotuloVazio}</div>
        : especial ? <GradeEspecial alunos={alunos} sel={sel} alternar={alternar} especial={especial} />
        : (
          <ul className="pp-rep__lista pp-rel__lista">
            {alunos.map(a => {
              const on = sel.includes(a.id);
              return (
                <li key={a.id}>
                  <label className={`pp-chk ${on ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={() => alternar(a.id)} />
                    <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                    <span className="pp-chk__n">{pad(a.numero)}</span>
                    <span className="pp-chk__nome">{a.nome}<Pcd id={a.id} /></span>
                    {a.situacao !== 'Cursando' && <span className="pp-chk__atual is-vazia">{a.situacao}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}

/* Educação Integrativa: grade com os alunos do público e um acesso por bimestre (ou um só, no PEI).
   Lápis = relatório já preenchido (editar); + = ainda não existe (criar do zero).
   A coluna do bimestre que vai ser emitido fica destacada; a caixinha marca quem entra na emissão. */
function GradeEspecial({ alunos, sel, alternar, especial }: { alunos: Aluno[]; sel: string[]; alternar: (id: string) => void; especial: Especial }) {
  const colunas = especial.anual ? [{ id: 'ano', rotulo: 'PEI do ano' }] : periodos.map(p => ({ id: p.id, rotulo: `${p.id.slice(1)}º bim.` }));
  const todos = alunos.filter(especial.podeEmitir);
  const tudo = todos.length > 0 && todos.every(a => sel.includes(a.id));
  return (
    <div className="pp-relg">
      <table className="pp-relg__tab">
        <thead>
          <tr>
            <th className="is-chk">
              <label className={`pp-chk pp-relg__chk ${tudo ? 'is-on' : ''}`} title="Marcar todos para emitir">
                <input type="checkbox" checked={tudo} disabled={!todos.length} onChange={() => (tudo ? todos.forEach(a => sel.includes(a.id) && alternar(a.id)) : todos.forEach(a => !sel.includes(a.id) && alternar(a.id)))} aria-label="Marcar todos para emitir" />
                <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
              </label>
            </th>
            <th className="is-num">Nº</th>
            <th className="is-nome">Nome</th>
            <th>Matrícula</th>
            {colunas.map(c => <th key={c.id} className={`is-bim ${!especial.anual && c.id === especial.bim ? 'is-atual' : ''}`}>{c.rotulo}</th>)}
          </tr>
        </thead>
        <tbody>
          {alunos.map(a => {
            const on = sel.includes(a.id), pode = especial.podeEmitir(a);
            return (
              <tr key={a.id} className={on ? 'is-sel' : ''}>
                <td className="is-chk">
                  <label className={`pp-chk pp-relg__chk ${on ? 'is-on' : ''} ${pode ? '' : 'is-off'}`} title={pode ? 'Emitir para este aluno' : 'Preencha o relatório deste bimestre para poder emitir.'}>
                    <input type="checkbox" checked={on} disabled={!pode} onChange={() => alternar(a.id)} aria-label={`Emitir para ${a.nome}`} />
                    <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                  </label>
                </td>
                <td className="is-num">{pad(a.numero)}</td>
                <td className="is-nome">
                  <b>{a.nome}<Pcd id={a.id} /></b>
                  <span className="pp-relg__marcas">{rotulosMarca(marcaDe(a)).map(m => <em key={m} className="pp-rel__marca">{m}</em>)}{a.situacao !== 'Cursando' && <small>{a.situacao}</small>}</span>
                </td>
                <td className="is-mat">{matriculaDe(a)}</td>
                {colunas.map(c => {
                  const st = especial.status(a, c.id);
                  const nome = especial.anual ? 'PEI' : `${c.id.slice(1)}º bimestre`;
                  return (
                    <td key={c.id} className={`is-bim ${!especial.anual && c.id === especial.bim ? 'is-atual' : ''}`}>
                      <button type="button" className={`pp-relg__acao ${st ? 'is-ok' : ''}`} onClick={() => especial.onPreencher(a, c.id)}
                        aria-label={`${st ? 'Editar' : 'Criar'} ${nome} de ${a.nome}`} title={st ? `Editar · preenchido em ${brCurto(st.em)}` : 'Criar o relatório'}>
                        <Icon name={st ? 'pencil' : 'plus'} size={st ? 13 : 12} />
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="pp-relg__leg"><span className="pp-relg__acao is-ok is-mini"><Icon name="pencil" size={10} /></span>preenchido, clique para editar <span className="pp-relg__acao is-mini"><Icon name="plus" size={9} /></span>ainda não existe, clique para criar{!especial.anual && <> · em destaque, o bimestre que vai ser emitido</>}</p>
      {especial.semCampos && (
        <p className="pp-relg__aviso" role="note"><Icon name="question" size={13} />A Secretaria de Educação ainda não configurou os campos deste relatório para a turma. Dá para emitir, mas ele sai só com o cabeçalho e os dados do aluno.</p>
      )}
    </div>
  );
}

/* --------------------------------------------- lançamento do relatório (RA-02) */
type ValsEsp = Preenchimento['vals'];
function PreencherDrawer({ def, campos, aluno, quando, atual, onClose, onSalvar }: {
  def: RelDef; campos: CampoEsp[]; aluno: Aluno; quando: string; atual?: Preenchimento; onClose: () => void; onSalvar: (v: ValsEsp) => void;
}) {
  const inicial = useMemo<ValsEsp>(() => atual?.vals ?? {}, [atual]);
  const [vals, setVals] = useState<ValsEsp>(inicial);
  const [tentou, setTentou] = useState(false);
  const [sair, setSair] = useState(false);
  const sujo = JSON.stringify(vals) !== JSON.stringify(inicial);
  const vazio = (c: CampoEsp) => {
    const x = vals[c.id];
    if (c.tipo === 'texto') return !String(x ?? '').trim();
    if (c.tipo === 'multipla') return !(x as string[] | undefined)?.length;
    return !x;
  };
  const faltam = campos.filter(c => c.tipo !== 'unica' && c.obrig && vazio(c));
  const fechar = () => (sujo ? setSair(true) : onClose());
  const salvar = () => { setTentou(true); if (!faltam.length) onSalvar(vals); };

  return (
    <>
      <Drawer open onClose={fechar} header={<>
        <span className="pp-desc__eyebrow">{def.titulo} · {quando}</span>
        <h2 className="pp-drawer__title">{pad(aluno.numero)} · {aluno.nome}</h2>
        <div className="pp-rel__dmarcas">{rotulosMarca(marcaDe(aluno)).map(m => <em key={m} className="pp-rel__marca">{m}</em>)}</div>
      </>} footer={<>
        {campos.length === 0 ? null
          : tentou && faltam.length > 0
          ? <span className="pp-rel__dfalta" role="alert">{faltam.length === 1 ? 'Falta 1 campo obrigatório' : `Faltam ${faltam.length} campos obrigatórios`}, marcados em vermelho.</span>
          : <span className="pp-rel__dfalta is-dica">Campos com * são obrigatórios.</span>}
        <span style={{ flex: 1 }} />
        <Button variant="secondary" size="sm" onClick={fechar}>{campos.length === 0 ? 'Voltar' : 'Cancelar'}</Button>
        {campos.length > 0 && <Button size="sm" icon="salvar" disabled={!sujo} onClick={salvar}>Salvar</Button>}
      </>}>
        {campos.length === 0 ? (
          <div className="pp-rel__semconf" role="status">
            <span className="pp-rel__semconf-ico" aria-hidden><Icon name="nav-relatorios" size={26} /></span>
            <h3>Este relatório ainda não tem campos para preencher</h3>
            <p>A Secretaria de Educação ainda não configurou os campos do <b>{def.titulo}</b> para esta turma. Quando configurar, eles aparecem aqui.</p>
            <p className="pp-rel__semconf-dica">Se precisar lançar agora, procure a coordenação da escola.</p>
          </div>
        ) : (
        <div className="pp-rel__campos">
          {campos.map(c => {
            const erro = tentou && c.tipo !== 'unica' && c.obrig && vazio(c);
            const rot = <span className="pp-rel__crot">{c.rotulo}{c.tipo !== 'unica' && c.obrig && <i aria-hidden> *</i>}</span>;
            if (c.tipo === 'texto') { // texto simples (sem editor de formatação)
              const v = String(vals[c.id] ?? '');
              return (
                <label key={c.id} className={`pp-rel__campo ${erro ? 'is-erro' : ''}`}>
                  {rot}
                  <textarea className="pp-field__control pp-field__control--area pp-rel__texto" rows={3} maxLength={2000} placeholder="Escreva aqui..."
                    value={v} onChange={e => setVals(x => ({ ...x, [c.id]: e.target.value }))} />
                  <small className="pp-rel__conta">{v.length}/2.000</small>
                </label>
              );
            }
            if (c.tipo === 'conceitual') return (
              <div key={c.id} className={`pp-rel__campo ${erro ? 'is-erro' : ''}`}>
                {rot}
                <Seg valor={String(vals[c.id] ?? '')} onMudar={x => setVals(y => ({ ...y, [c.id]: x }))} opcoes={c.opcoes.map(o => ({ value: o, label: o }))} rotulo={c.rotulo} />
              </div>
            );
            if (c.tipo === 'multipla') {
              const sel = (vals[c.id] as string[] | undefined) ?? [];
              return (
                <div key={c.id} className={`pp-rel__campo ${erro ? 'is-erro' : ''}`}>
                  {rot}
                  <div className="pp-rel__chips">
                    {c.opcoes.map(o => {
                      const on = sel.includes(o);
                      return (
                        <label key={o} className={`pp-rel__chip ${on ? 'is-on' : ''}`}>
                          <input type="checkbox" checked={on} onChange={() => setVals(x => ({ ...x, [c.id]: on ? sel.filter(y => y !== o) : o === c.exclusiva ? [o] : [...sel.filter(y => y !== c.exclusiva), o] }))} />
                          <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>{o}
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            }
            return (
              <label key={c.id} className={`pp-chk pp-rel__unica ${vals[c.id] ? 'is-on' : ''}`}>
                <input type="checkbox" checked={!!vals[c.id]} onChange={e => setVals(x => ({ ...x, [c.id]: e.target.checked }))} />
                <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>{c.rotulo}
              </label>
            );
          })}
        </div>
        )}
      </Drawer>
      {sair && (
        <Modal open onClose={() => setSair(false)} title="Descartar o que foi preenchido?" width={460}
          footer={<>
            <Button variant="secondary" size="sm" onClick={() => setSair(false)}>Voltar</Button>
            <Button variant="secondary" size="sm" onClick={() => { setSair(false); onClose(); }}>Descartar e fechar</Button>
            <Button size="sm" icon="salvar" onClick={() => { setSair(false); salvar(); }}>Salvar</Button>
          </>}>
          <p className="pp-plan__modal-txt">Há alterações no {def.menu.toLowerCase().startsWith('pei') ? 'PEI' : def.menu.toLowerCase()} de {aluno.nome.split(' ')[0]} que ainda não foram salvas.</p>
        </Modal>
      )}
    </>
  );
}
