import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { IconButton, Select, useClickOutside } from '../components/controls';
import type { Contexto } from '../components/contexto';
import type { AbaAula } from '../components/LessonCard';
import type { NavKey } from '../components/layout';
import { alunosDaTurma, disciplinas, lotacao, periodos, turmas, unidades } from '../data/mock';
import {
  DIAS, MESES, NOW, TODAY, addDays, disciplinaDe, feriado, fromISO, minutes, periodoDaData, startOfWeek, statusDaAula, toISO, turmaDe, unidadeDe, type Aula,
} from '../lib/agenda';
import { EVENTOS, TIPOS_EVENTO, eventosDoDia, type Evento } from '../lib/eventos';
import { chave, configNotas, fmtNota, mediaDe, notasIniciais, type ColNota } from '../lib/notas';
import { Pcd } from '../components/Pcd';

type Props = {
  aulasEntre: (ini: Date, fim: Date) => Aula[];
  onOpen: (a: Aula, aba?: AbaAula) => void;
  abrir: (k: NavKey, ctx?: Contexto) => void;
};

const ANO = String(TODAY.getFullYear());
const curto = (nome: string) => nome.replace(/^Escola Municipal /, 'EM ');
const diaExtenso = (iso: string) => { const d = fromISO(iso); return `${DIAS[d.getDay()].toLowerCase()}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const diasEntre = (a: string, b: string) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
/** período (bimestre) de hoje, com o ano do protótipo */
function periodoAtual() { return comAno(periodoDaData(toISO(TODAY)) ?? periodos[3]); }
function comAno(p: (typeof periodos)[number]) { return { ...p, inicio: `${ANO}${p.inicio.slice(4)}`, fim: `${ANO}${p.fim.slice(4)}` }; }

/** Botão de filtro (funil) com popover; marcador quando há filtro ativo. */
function FiltroBotao({ titulo, ativos, onLimpar, children }: { titulo: string; ativos: number; onLimpar: () => void; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [ref], []);
  useClickOutside(refs, () => setAberto(false), aberto);
  return (
    <div ref={ref} className="pp-ifiltro">
      <IconButton variant="soft" icon="filtro" label={`${titulo}${ativos ? ` (${ativos} ativo${ativos > 1 ? 's' : ''})` : ''}`}
        pressed={aberto} badge={ativos > 0} onClick={() => setAberto(v => !v)} />
      {aberto && (
        <div className="pp-ifiltro__pop" role="dialog" aria-label={titulo}>
          <b>{titulo}</b>
          {children}
          {ativos > 0 && <button type="button" className="pp-ifiltro__limpar" onClick={onLimpar}>Limpar filtros</button>}
        </div>
      )}
    </div>
  );
}

/** Linha que mostra os filtros ativos, com “Limpar”. */
function FiltrosAtivos({ itens, onLimpar }: { itens: (string | false)[]; onLimpar: () => void }) {
  const v = itens.filter(Boolean);
  if (!v.length) return null;
  return (
    <p className="pp-ifiltro__ativos">
      <Icon name="filtro" size={11} />{v.join(' · ')}
      <button type="button" onClick={onLimpar}>Limpar</button>
    </p>
  );
}

/** Painel inicial do professor: aula do momento (com as anteriores), programação, calendário, entregas do bimestre e alertas de alunos. */
export function InicioPage({ aulasEntre, onOpen, abrir }: Props) {
  const per = periodoAtual();
  const aulasBim = useMemo(() => aulasEntre(fromISO(per.inicio), fromISO(per.fim)), [aulasEntre, per.inicio, per.fim]);

  return (
    <div className="pp-page pp-inicio">
      <div className="pp-page__head pp-inicio__head">
        <h1 className="pp-page__title">Olá, Ana.</h1>
        <p className="pp-page__subtitle">Hoje é {diaExtenso(toISO(TODAY))}. Aqui está o resumo das suas aulas e turmas.</p>
      </div>
      <AulaDestaque aulasEntre={aulasEntre} onOpen={onOpen} />
      <div className="pp-inicio__grade">
        <Programacao onAgenda={() => abrir('agenda')} />
        <Calendario aulasEntre={aulasEntre} onAgenda={() => abrir('agenda')} />
        <Alertas aulasBim={aulasBim} per={per} abrir={abrir} />
        <Entregas aulasEntre={aulasEntre} abrir={abrir} />
      </div>
    </div>
  );
}

/* =============================================================== aula */
function AulaDestaque({ aulasEntre, onOpen }: Pick<Props, 'aulasEntre' | 'onOpen'>) {
  // aulas das últimas semanas até a próxima: o carrossel volta pelas anteriores
  const aulas = useMemo(() => aulasEntre(addDays(TODAY, -21), addDays(TODAY, 14)), [aulasEntre]);
  const idxAtual = useMemo(() => {
    const agora = aulas.findIndex(a => statusDaAula(a).tempo === 'agora');
    if (agora >= 0) return agora;
    const prox = aulas.findIndex(a => statusDaAula(a).tempo === 'futura');
    return prox >= 0 ? prox : aulas.length - 1;
  }, [aulas]);
  const inicioLista = Math.max(0, idxAtual - 20);
  const [pos, setPos] = useState<number | null>(null); // null = aula do momento
  const i = pos ?? idxAtual;
  const a = aulas[i];
  if (!a) return <section className="pp-panel pp-empty"><h3>Nenhuma aula encontrada</h3></section>;

  const st = statusDaAula(a);
  const disc = disciplinaDe(a), turma = turmaDe(a);
  const rotulo = st.tempo === 'agora' ? 'Aula em andamento' : st.tempo === 'futura' ? (a.data === toISO(TODAY) ? 'Próxima aula de hoje' : 'Próxima aula') : 'Aula anterior';
  const voltas = idxAtual - i;
  const plano = st.plano.plano === 'validado' ? 'Validado' : st.plano.plano === 'rejeitado' ? 'Rejeitado' : st.plano.plano === 'criado' ? 'Aguardando validação' : 'Não feito';
  const acoes: { aba: AbaAula; rotulo: string; icone: 'row-faltas' | 'row-conteudo' | 'row-plano'; estado: 'ok' | 'pendente' | 'vazio' | 'aviso'; texto: string }[] = [
    { aba: 'chamada', rotulo: 'Frequência', icone: 'row-faltas', estado: st.faltas.estado,
      texto: st.faltas.estado === 'ok' ? `Feita · ${a.chamada.faltas.length} ${a.chamada.faltas.length === 1 ? 'falta' : 'faltas'}` : st.faltas.estado === 'pendente' ? 'Chamada pendente' : 'Abre no horário da aula' },
    { aba: 'conteudo', rotulo: 'Conteúdo ministrado', icone: 'row-conteudo', estado: st.conteudo.estado,
      texto: st.conteudo.estado === 'ok' ? 'Lançado' : st.conteudo.estado === 'pendente' ? 'Lançamento pendente' : 'Lançar depois da aula' },
    { aba: 'plano', rotulo: 'Plano de aula', icone: 'row-plano', estado: st.plano.plano === 'rejeitado' ? 'aviso' : st.plano.estado, texto: plano },
  ];
  const tema = a.plano?.tema ?? a.conteudo.objetos;

  return (
    <section className={`pp-aulahero is-${st.tempo}`} aria-label="Aula em destaque" aria-roledescription="carrossel">
      <div className="pp-aulahero__topo">
        <div className="pp-aulahero__info">
          <span className={`pp-chip pp-chip--${st.tempo}`}>{rotulo}</span>
          <h2 className="pp-aulahero__titulo">{disc.nome} · {turma.nome}</h2>
          <p className="pp-aulahero__meta">
            <span><Icon name="bookmark" size={11} />{a.ordem}ª aula · {diaExtenso(a.data)}</span>
            <i className="pp-aulahero__bullet" aria-hidden>•</i>
            <span><Icon name="ctx-unidade" size={13} />{curto(unidadeDe(a).nome)}</span>
            {tema && <><i className="pp-aulahero__bullet" aria-hidden>•</i><span>Tema: {tema}</span></>}
          </p>
        </div>
        <div className="pp-aulahero__hora">
          <b>{a.inicio}<small> – {a.fim}</small></b>
        </div>
      </div>
      <div className="pp-aulahero__base">
        <div className="pp-aulahero__acoes">
          {acoes.map(x => (
            <button key={x.aba} type="button" className={`pp-aulahero__acao is-${x.estado}`} onClick={() => onOpen(a, x.aba)}>
              <Icon name={x.icone} size={15} />
              <span><b>{x.rotulo}</b><small>{x.texto}</small></span>
              <i className="pp-aulahero__sinal" aria-hidden>{x.estado === 'ok' ? <Icon name="check" size={9} /> : x.estado === 'vazio' ? null : '!'}</i>
            </button>
          ))}
        </div>
        <div className="pp-aulahero__nav">
          <span className={`pp-aulahero__pend ${st.pendencias ? 'is-pend' : 'is-ok'}`}>{st.pendencias ? `${st.pendencias} ${st.pendencias === 1 ? 'pendência' : 'pendências'}` : st.tempo === 'futura' ? 'Sem pendências' : 'Tudo em dia'}</span>
          <IconButton variant="plain" icon="seta-esq" label="Aula anterior" disabled={i <= inicioLista} onClick={() => setPos(Math.max(inicioLista, i - 1))} className="pp-aulahero__seta" />
          <span className="pp-aulahero__pos" aria-live="polite">{voltas === 0 ? 'Agora' : `${voltas} ${voltas === 1 ? 'aula' : 'aulas'} antes`}</span>
          <IconButton variant="plain" icon="seta-dir" label="Próxima aula" disabled={i >= idxAtual} onClick={() => setPos(i + 1 >= idxAtual ? null : i + 1)} className="pp-aulahero__seta" />
          {voltas > 0 && <button type="button" className="pp-aulahero__hoje" onClick={() => setPos(null)}>Voltar para agora</button>}
        </div>
      </div>
    </section>
  );
}

/* ========================================================= programação */
function Programacao({ onAgenda }: { onAgenda: () => void }) {
  const hoje = toISO(TODAY);
  const agoraMin = NOW.getHours() * 60 + NOW.getMinutes();
  let dia = hoje, lista = eventosDoDia(hoje);
  if (!lista.length) { // sem programação hoje: a próxima
    const prox = EVENTOS.filter(e => e.data > hoje).sort((a, b) => a.data.localeCompare(b.data))[0];
    if (prox) { dia = prox.data; lista = eventosDoDia(prox.data); }
  }
  return (
    <section className="pp-panel pp-icard pp-inicio__prog">
      <header className="pp-icard__head">
        <h2>{dia === hoje ? 'Programação de hoje' : 'Próxima programação'}</h2>
        <button type="button" className="pp-icard__link" onClick={onAgenda}>Agenda <Icon name="seta-dir" size={12} /></button>
      </header>
      {dia !== hoje && lista.length > 0 && <p className="pp-icard__sub">Nada programado para hoje. A próxima é {diaExtenso(dia)}.</p>}
      {lista.length === 0 ? <p className="pp-note">Nenhuma programação nos próximos dias.</p> : (
        <ul className="pp-iprog">
          {lista.map(e => {
            const passou = dia === hoje && e.fim && minutes(e.fim) <= agoraMin;
            return (
              <li key={e.id} className={`pp-iprog__item ${passou ? 'is-passou' : ''}`}>
                <span className="pp-iprog__hora">{e.inicio ? <>{e.inicio}<small>{e.fim}</small></> : <small>Dia todo</small>}</span>
                <span className={`pp-iprog__barra is-${e.tipo}`} aria-hidden />
                <span className="pp-iprog__txt">
                  <b>{e.titulo}</b>
                  <small>{e.local}</small>
                </span>
                <span className={`pp-evtag is-${e.tipo}`}>{TIPOS_EVENTO[e.tipo]}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ========================================================== calendário */
function Calendario({ aulasEntre, onAgenda }: { aulasEntre: Props['aulasEntre']; onAgenda: () => void }) {
  const [mes, setMes] = useState(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1));
  const [sel, setSel] = useState(toISO(TODAY));
  const ini = startOfWeek(mes);
  const dias = Array.from({ length: 42 }, (_, k) => addDays(ini, k));
  const semanas = dias[35].getMonth() !== mes.getMonth() ? 5 : 6;
  const comAula = useMemo(() => new Set(aulasEntre(ini, addDays(ini, 41)).map(a => a.data)), [aulasEntre, ini.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const doSel = eventosDoDia(sel);
  const mudar = (n: number) => setMes(m => new Date(m.getFullYear(), m.getMonth() + n, 1));
  return (
    <section className="pp-panel pp-icard pp-inicio__cal">
      <header className="pp-icard__head">
        <h2>{MESES[mes.getMonth()].replace(/^./, c => c.toUpperCase())} {mes.getFullYear()}</h2>
        <div className="pp-mcal__nav">
          <IconButton variant="plain" icon="seta-esq" label="Mês anterior" onClick={() => mudar(-1)} />
          <IconButton variant="plain" icon="seta-dir" label="Próximo mês" onClick={() => mudar(1)} />
          <button type="button" className="pp-icard__link" onClick={onAgenda}>Agenda <Icon name="seta-dir" size={12} /></button>
        </div>
      </header>
      <div className="pp-mcal" role="grid" aria-label="Calendário do mês">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, k) => <span key={k} className="pp-mcal__dow" aria-hidden>{d}</span>)}
        {dias.slice(0, semanas * 7).map(d => {
          const iso = toISO(d), evs = eventosDoDia(iso), fora = d.getMonth() !== mes.getMonth();
          const tipos = [...new Set(evs.map(e => e.tipo))].slice(0, 3);
          return (
            <button key={iso} type="button" role="gridcell" aria-selected={iso === sel}
              className={`pp-mcal__dia ${fora ? 'is-fora' : ''} ${iso === toISO(TODAY) ? 'is-hoje' : ''} ${iso === sel ? 'is-sel' : ''} ${feriado(iso) ? 'is-feriado' : ''} ${comAula.has(iso) ? 'tem-aula' : ''}`}
              onClick={() => setSel(iso)} title={evs.map(e => e.titulo).join(' · ') || undefined}>
              {d.getDate()}
              {tipos.length > 0 && <span className="pp-mcal__pts">{tipos.map(t => <i key={t} className={`is-${t}`} />)}</span>}
            </button>
          );
        })}
      </div>
      <div className="pp-mcal__dia-sel">
        <b>{sel === toISO(TODAY) ? 'Hoje' : diaExtenso(sel)}</b>
        {doSel.length === 0 ? <small>Sem programação neste dia.</small> : (
          <ul>{doSel.map(e => <li key={e.id}><i className={`is-${e.tipo}`} />{e.inicio ? `${e.inicio} · ` : ''}{e.titulo}</li>)}</ul>
        )}
      </div>
      <div className="pp-mcal__leg" aria-label="Legenda">
        {(['reuniao', 'evento', 'formacao', 'prazo', 'feriado'] as const).map(t => <span key={t}><i className={`is-${t}`} />{TIPOS_EVENTO[t]}</span>)}
      </div>
    </section>
  );
}

/* ============================================================ entregas */
type Per = ReturnType<typeof periodoAtual>;
function Entregas({ aulasEntre, abrir }: { aulasEntre: Props['aulasEntre']; abrir: Props['abrir'] }) {
  const hoje = toISO(TODAY);
  const atual = periodoAtual().id;
  const [perId, setPerId] = useState(atual);
  const [escola, setEscola] = useState('todas');
  const [turma, setTurma] = useState('todas');
  const per = comAno(periodos.find(p => p.id === perId)!);
  const todas = useMemo(() => aulasEntre(fromISO(per.inicio), fromISO(per.fim)), [aulasEntre, per.inicio, per.fim]);
  const aulasBim = todas.filter(a => (escola === 'todas' || turmaDe(a).unidadeId === escola) && (turma === 'todas' || a.turmaId === turma));
  const turmasOp = turmas.filter(t => lotacao[t.id] && (escola === 'todas' || t.unidadeId === escola));
  const limpar = () => { setEscola('todas'); setTurma('todas'); setPerId(atual); };
  const nFiltros = Number(escola !== 'todas') + Number(turma !== 'todas') + Number(perId !== atual);
  const dadas = aulasBim.filter(a => statusDaAula(a).tempo !== 'futura');
  const atrasada = (a: Aula) => a.data < hoje; // de dias anteriores: já devia estar lançado
  const ate7 = aulasBim.filter(a => a.data <= toISO(addDays(TODAY, 7)));
  // notas: avaliações já aplicadas no bimestre (N1 e N2) por aluno cursando das turmas com nota numérica
  const notas = useMemo(() => {
    let feitas = 0, total = 0;
    for (const [turmaId, discs] of Object.entries(lotacao)) {
      const t = turmas.find(x => x.id === turmaId)!;
      if ((escola !== 'todas' && t.unidadeId !== escola) || (turma !== 'todas' && turmaId !== turma)) continue;
      const cfg = configNotas(t.unidadeId, turmaId);
      if (cfg?.tipo !== 'numerica') continue;
      const cols: string[] = cfg.soAnual ? ['md'] : ['n1', 'n2'] satisfies ColNota[]; // só visão anual: uma nota por bimestre
      for (const d of discs) {
        const n = notasIniciais(ANO, turmaId, d);
        for (const al of alunosDaTurma(turmaId).filter(x => x.situacao === 'Cursando'))
          for (const av of cols) { total++; if (n[chave(ANO, d, al.id, per.id, av)] != null) feitas++; }
      }
    }
    return { feitas, total };
  }, [per.id, escola, turma]);
  const prazoNotas = EVENTOS.find(e => e.id === 'e9')!.data;

  const linhas = [
    { k: 'freq', rotulo: 'Frequência (chamadas)', feitas: dadas.filter(a => a.chamada.feita).length, total: dadas.length,
      atrasos: dadas.filter(a => !a.chamada.feita && atrasada(a)).length, ir: () => abrir('agenda') },
    { k: 'cont', rotulo: 'Conteúdo ministrado', feitas: dadas.filter(a => a.conteudo.ministrado).length, total: dadas.length,
      atrasos: dadas.filter(a => !a.conteudo.ministrado && atrasada(a)).length, ir: () => abrir('agenda') },
    { k: 'plano', rotulo: 'Planos de aula', feitas: ate7.filter(a => a.plano).length, total: ate7.length,
      atrasos: ate7.filter(a => !a.plano && a.data <= hoje).length, extra: aulasBim.filter(a => a.plano?.rejeicao).length, ir: () => abrir('planejamentos') },
    { k: 'notas', rotulo: 'Notas (N1 e N2)', feitas: notas.feitas, total: notas.total, atrasos: 0,
      prazo: per.id === atual ? prazoNotas : undefined, ir: () => abrir('notas') },
  ];
  // dias letivos: dias úteis do bimestre sem feriado
  const letivos = useMemo(() => {
    const r: string[] = [];
    for (let d = fromISO(per.inicio); toISO(d) <= per.fim; d = addDays(d, 1)) if (d.getDay() % 6 !== 0 && !feriado(toISO(d))) r.push(toISO(d));
    return r;
  }, [per.inicio, per.fim]);
  const diaT = letivos.length, diaN = letivos.filter(d => d <= hoje).length;
  const faltam = diasEntre(hoje, per.fim);
  const fmt = (iso: string) => `${fromISO(iso).getDate()}/${String(fromISO(iso).getMonth() + 1).padStart(2, '0')}`;
  return (
    <section className="pp-panel pp-icard pp-inicio__entregas">
      <header className="pp-icard__head">
        <h2>Entregas do {per.nome.toLowerCase().replace(/^./, c => c.toUpperCase())}</h2>
        <FiltroBotao titulo="Filtrar entregas" ativos={nFiltros} onLimpar={limpar}>
          <Select label="Escola" placeholder="Escola" icon="ctx-unidade" width="100%" value={escola}
            onChange={v => { setEscola(v); setTurma('todas'); }} options={[{ value: 'todas', label: 'Todas as escolas' }, ...unidades.map(u => ({ value: u.id, label: curto(u.nome) }))]} />
          <Select label="Turma" placeholder="Turma" icon="ctx-turma" width="100%" value={turma} onChange={setTurma}
            options={[{ value: 'todas', label: 'Todas as turmas' }, ...turmasOp.map(t => ({ value: t.id, label: t.nome }))]} />
          <Select label="Período" placeholder="Período" icon="ctx-periodo" width="100%" value={perId} onChange={setPerId}
            options={periodos.map(p => ({ value: p.id, label: p.nome.toLowerCase().replace(/^./, c => c.toUpperCase()) + (p.id === atual ? ' (atual)' : '') }))} />
        </FiltroBotao>
      </header>
      <FiltrosAtivos onLimpar={limpar} itens={[
        escola !== 'todas' && curto(unidades.find(u => u.id === escola)!.nome),
        turma !== 'todas' && turmas.find(t => t.id === turma)!.nome,
        perId !== atual && per.nome.toLowerCase().replace(/^./, c => c.toUpperCase()),
      ]} />
      <div className="pp-bimdias" tabIndex={0} aria-label={`${diaN} de ${diaT} dias letivos do bimestre`}>
        <span className="pp-bimdias__barra"><span style={{ width: `${(diaN / Math.max(1, diaT)) * 100}%` }} /><small>{diaN} de {diaT} Dias Letivos</small></span>
        <span className="pp-entregas__tip" role="tooltip">
          <b>{faltam > 0 ? (hoje < per.inicio ? `Começa em ${fmt(per.inicio)}` : `Faltam ${faltam} dias para o encerramento`) : 'Bimestre encerrado'}</b><br />
          {fmt(per.inicio)} a {fmt(per.fim)}
        </span>
      </div>
      <ul className="pp-entregas">
        {linhas.map(l => {
          const pct = l.total ? Math.round((l.feitas / l.total) * 100) : 100;
          const tom = l.atrasos > 0 ? 'atraso' : pct >= 95 ? 'ok' : 'andamento';
          return (
            <li key={l.k}>
              <button type="button" className="pp-entregas__linha" onClick={l.ir}>
                <span className="pp-entregas__topo">
                  <b>{l.rotulo}</b>
                  {l.atrasos > 0 && <span className="pp-entregas__tag is-atraso">{l.atrasos} {l.atrasos === 1 ? 'em atraso' : 'em atraso'}</span>}
                  {'extra' in l && l.extra ? <span className="pp-entregas__tag is-aviso">{l.extra} {l.extra === 1 ? 'devolvido' : 'devolvidos'}</span> : null}
                  {'prazo' in l && l.prazo && <span className="pp-entregas__tag">prazo {fmt(l.prazo)}</span>}
                  <span className="pp-entregas__num"><b>{pct}%</b></span>
                </span>
                <span className="pp-entregas__barwrap">
                  <span className={`pp-entregas__barra is-${tom}`}>
                    <span style={{ width: `${pct}%` }} />
                    {l.atrasos > 0 && <span className="is-atraso" style={{ width: `${(l.atrasos / Math.max(1, l.total)) * 100}%` }} />}
                  </span>
                  <span className="pp-entregas__tip" role="tooltip">
                    <b>{l.feitas} de {l.total}</b> {l.k === 'notas' ? 'notas lançadas' : l.k === 'plano' ? 'aulas com plano' : 'aulas lançadas'}
                    {l.atrasos > 0 && <><br /><span>{l.atrasos} em atraso</span></>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="pp-entregas__leg"><i className="is-ok" />Concluído <i className="is-andamento" />Em andamento <i className="is-atraso" />Em atraso (aulas de dias anteriores sem lançamento)</p>
    </section>
  );
}

/* ============================================================= alertas */
type Alerta = { id: string; alunoId: string; nome: string; turmaId: string; disciplinaId: string; unidadeId: string; tipo: 'faltas' | 'nota'; grave: boolean; selo: string; texto: string; peso: number };

function Alertas({ aulasBim, per, abrir }: { aulasBim: Aula[]; per: Per; abrir: Props['abrir'] }) {
  const [tipo, setTipo] = useState<'todos' | 'faltas' | 'nota'>('todos');
  const [escola, setEscola] = useState('todas');
  const [turma, setTurma] = useState('todas');
  const [tudo, setTudo] = useState(false);
  const limpar = () => { setEscola('todas'); setTurma('todas'); };
  const nFiltros = Number(escola !== 'todas') + Number(turma !== 'todas');
  const alertas = useMemo(() => {
    const out: Alerta[] = [];
    const dadas = aulasBim.filter(a => a.chamada.feita && !a.chamada.naoMinistrada && a.data <= toISO(TODAY));
    for (const [turmaId, discs] of Object.entries(lotacao)) {
      const t = turmas.find(x => x.id === turmaId)!;
      const alunos = alunosDaTurma(turmaId).filter(x => x.situacao === 'Cursando');
      // faltas no bimestre (todas as disciplinas do professor na turma)
      const daTurma = dadas.filter(a => a.turmaId === turmaId);
      for (const al of alunos) {
        const f = daTurma.filter(a => a.chamada.faltas.includes(al.id));
        if (!daTurma.length || f.length < 3) continue;
        const freq = Math.round(((daTurma.length - f.length) / daTurma.length) * 100);
        const seguidas = (() => { let s = 0, m = 0; for (const a of daTurma) { s = a.chamada.faltas.includes(al.id) ? s + 1 : 0; m = Math.max(m, s); } return m; })();
        // alerta: frequência abaixo de 85% (grave abaixo de 75%, o mínimo legal) ou 3+ faltas seguidas
        if (freq >= 85 && seguidas < 3) continue;
        out.push({ id: `f-${al.id}`, alunoId: al.id, nome: al.nome, turmaId, disciplinaId: discs[0], unidadeId: t.unidadeId, tipo: 'faltas', grave: freq < 75,
          selo: `${f.length} faltas`, texto: `Frequência de ${freq}% no bimestre${seguidas >= 2 ? ` · ${seguidas} faltas seguidas` : ''}.`, peso: 100 - freq });
      }
      // notas: média parcial do bimestre abaixo de 6,0 (turmas com nota numérica)
      const cfgN = configNotas(t.unidadeId, turmaId);
      if (cfgN?.tipo !== 'numerica') continue;
      for (const d of discs) {
        const n = notasIniciais(ANO, turmaId, d);
        for (const al of alunos) {
          const vals = (cfgN.soAnual ? ['md'] : ['n1', 'n2']).map(av => n[chave(ANO, d, al.id, per.id, av)]).filter((v): v is number => v != null);
          const m = mediaDe(vals);
          if (m == null || m >= 60) continue;
          out.push({ id: `n-${al.id}-${d}`, alunoId: al.id, nome: al.nome, turmaId, disciplinaId: d, unidadeId: t.unidadeId, tipo: 'nota', grave: m < 45,
            selo: `Média ${fmtNota(m)}`, texto: `Abaixo da média em ${disciplinas.find(x => x.id === d)!.nome} ${cfgN.soAnual ? 'no bimestre' : `(parcial: ${vals.length === 1 ? 'N1' : 'N1 e N2'})`}.`, peso: 60 - m });
        }
      }
    }
    return out.sort((a, b) => Number(b.grave) - Number(a.grave) || b.peso - a.peso);
  }, [aulasBim, per.id]);

  const turmasOp = turmas.filter(t => lotacao[t.id] && (escola === 'todas' || t.unidadeId === escola));
  const porFiltro = alertas.filter(a => (escola === 'todas' || a.unidadeId === escola) && (turma === 'todas' || a.turmaId === turma));
  const lista = porFiltro.filter(a => tipo === 'todos' || a.tipo === tipo);
  const cont = { todos: porFiltro.length, faltas: porFiltro.filter(a => a.tipo === 'faltas').length, nota: porFiltro.filter(a => a.tipo === 'nota').length };
  const vis = tudo ? lista : lista.slice(0, 6);
  const iniciais = (n: string) => n.split(' ').filter(p => p.length > 2).slice(0, 2).map(p => p[0]).join('');
  return (
    <section className="pp-panel pp-icard pp-inicio__alertas">
      <header className="pp-icard__head">
        <h2>Alertas de alunos</h2>
        <div className="pp-alertas__acoes">
          <span className="pp-icard__count">{cont.todos}</span>
          <FiltroBotao titulo="Filtrar alertas" ativos={nFiltros} onLimpar={limpar}>
            <Select label="Escola" placeholder="Escola" icon="ctx-unidade" width="100%" value={escola}
              onChange={v => { setEscola(v); setTurma('todas'); }} options={[{ value: 'todas', label: 'Todas as escolas' }, ...unidades.map(u => ({ value: u.id, label: curto(u.nome) }))]} />
            <Select label="Turma" placeholder="Turma" icon="ctx-turma" width="100%" value={turma} onChange={setTurma}
              options={[{ value: 'todas', label: 'Todas as turmas' }, ...turmasOp.map(t => ({ value: t.id, label: t.nome }))]} />
          </FiltroBotao>
        </div>
      </header>
      <FiltrosAtivos onLimpar={limpar} itens={[escola !== 'todas' && curto(unidades.find(u => u.id === escola)!.nome), turma !== 'todas' && turmas.find(t => t.id === turma)!.nome]} />
      <div className="pp-alertas__filtros">
        <div className="pp-alertas__chips" role="radiogroup" aria-label="Tipo de alerta">
          {([['todos', 'Todos'], ['faltas', 'Faltas'], ['nota', 'Notas']] as const).map(([v, r]) => (
            <button key={v} type="button" role="radio" aria-checked={tipo === v} className={tipo === v ? 'is-on' : ''} onClick={() => setTipo(v)}>{r} <small>{cont[v]}</small></button>
          ))}
        </div>
      </div>
      {lista.length === 0 ? <p className="pp-alertas__vazio"><Icon name="check" size={14} />Nenhum aluno em alerta com estes filtros.</p> : (
        <ul className="pp-alertas">
          {vis.map(a => {
            const t = turmas.find(x => x.id === a.turmaId)!;
            return (
              <li key={a.id}>
                <button type="button" className="pp-alertas__item" title="Abrir na tela de Notas e conceitos"
                  onClick={() => abrir('notas', { ano: ANO, unidadeId: a.unidadeId, turmaId: a.turmaId, disciplinaId: a.disciplinaId, periodoId: per.id })}>
                  <span className={`pp-alertas__av is-${a.tipo}`} aria-hidden>{iniciais(a.nome)}</span>
                  <span className="pp-alertas__txt">
                    <span className="pp-alertas__nome"><b>{a.nome}<Pcd id={a.alunoId} /></b><span className={`pp-alertas__selo is-${a.tipo} ${a.grave ? 'is-grave' : ''}`}>{a.selo}</span></span>
                    <small>{a.texto}</small>
                    <small className="pp-alertas__onde">{t.nome} · {curto(unidades.find(u => u.id === a.unidadeId)!.nome)}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {lista.length > 6 && <button type="button" className="pp-alertas__mais" onClick={() => setTudo(v => !v)}>{tudo ? 'Mostrar menos' : `Ver todos os ${lista.length} alertas`}</button>}
    </section>
  );
}

export type { Evento };
