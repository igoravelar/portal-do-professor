import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { IconButton, Select } from '../components/controls';
import { LessonCard, LessonSummaryCard, type AbaAula } from '../components/LessonCard';
import type { Contexto } from '../components/layout';
import { disciplinas, turmas, unidades } from '../data/mock';
import {
  DIAS, DIAS_CURTOS, MESES, TODAY, addDays, disciplinaDe, fromISO, minutes, sameDay, startOfWeek, statusDaAula, toISO, turmaDe, unidadeDe, type Aula,
} from '../lib/agenda';

type Visao = 'semana' | 'mes' | 'ano';
type Escopo = 'uma' | 'varias'; // uma escola (cards completos) | várias escolas (cards resumidos)

const START = 6 * 60;  // primeira linha: 06:00 (fica reduzida quando não há aula)
const END = 24 * 60;   // última linha: 23:00 (vai até 24:00)
const PX = 3.4;        // px por minuto numa hora com aula (50 min = 170px, como no Figma)
const RESPIRO = 5;     // px entre o card e as linhas da grade (e entre cards)
const HORA_VAZIA = 80; // px de uma hora sem nenhuma aula na semana (< metade de 60 × 3,4 = 204px)
const HOURS = Array.from({ length: (END - START) / 60 }, (_, i) => START / 60 + i);

/** Escala vertical da semana: horas com aula têm altura cheia; horas sem nenhum card ficam compactas. */
function escalaDaSemana(aulas: Aula[]) {
  const alturas = HOURS.map(h => aulas.some(a => minutes(a.inicio) < (h + 1) * 60 && minutes(a.fim) > h * 60) ? 60 * PX : HORA_VAZIA);
  const topos = alturas.reduce<number[]>((acc, _, i) => (acc.push(i ? acc[i - 1] + alturas[i - 1] : 0), acc), []);
  const y = (min: number) => {
    const i = Math.min(HOURS.length - 1, Math.max(0, Math.floor((min - START) / 60)));
    return topos[i] + ((min - START - i * 60) / 60) * alturas[i];
  };
  return { alturas, topos, y, total: topos[topos.length - 1] + alturas[alturas.length - 1] };
}

type Props = {
  aulasEntre: (ini: Date, fim: Date) => Aula[];
  ctx: Contexto;
  setCtx: (c: Contexto) => void;
  onOpen: (a: Aula, aba?: AbaAula) => void;
};

export function AgendaPage({ aulasEntre, ctx, setCtx, onOpen }: Props) {
  const [visao, setVisao] = useState<Visao>('semana');
  const [escopo, setEscopo] = useState<Escopo>('varias');
  // Animação de revelação ao escolher a escola: revKey remonta a área (reinicia a animação); revelando liga a classe.
  const [revKey, setRevKey] = useState(0);
  const [revelando, setRevelando] = useState(false);
  const revelar = () => { setRevKey(k => k + 1); setRevelando(true); };
  useEffect(() => { if (!revelando) return; const t = setTimeout(() => setRevelando(false), 1500); return () => clearTimeout(t); }, [revelando, revKey]);
  const [ref, setRef] = useState<Date>(TODAY);

  // Ao escolher uma escola no topo, a agenda passa para "uma escola" e revela as aulas.
  const lastUnidade = useRef(ctx.unidadeId);
  useEffect(() => {
    if (ctx.unidadeId && ctx.unidadeId !== lastUnidade.current) { setEscopo('uma'); revelar(); }
    lastUnidade.current = ctx.unidadeId;
  }, [ctx.unidadeId]);
  const [trocandoEscola, setTrocandoEscola] = useState(false); // janela aberta pela badge da escola
  const escolherEscola = (id: string) => {
    setTrocandoEscola(false);
    if (id !== ctx.unidadeId) setCtx({ unidadeId: id, periodoId: ctx.periodoId });
  };
  useEffect(() => {
    if (!trocandoEscola) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="listbox"]')) setTrocandoEscola(false); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [trocandoEscola]);

  const range = useMemo(() => {
    if (visao === 'ano') return [new Date(ref.getFullYear(), 0, 1), new Date(ref.getFullYear(), 11, 31)] as const;
    if (visao === 'semana') { const s = startOfWeek(ref); return [s, addDays(s, 6)] as const; }
    const first = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const s = startOfWeek(first);
    return [s, addDays(s, 41)] as const;
  }, [visao, ref]);

  const precisaEscola = escopo === 'uma' && !ctx.unidadeId;
  const aulas = precisaEscola ? [] : aulasEntre(range[0], range[1]).filter(a => escopo === 'varias' || (
    a.unidadeId === ctx.unidadeId && (!ctx.turmaId || a.turmaId === ctx.turmaId) && (!ctx.disciplinaId || a.disciplinaId === ctx.disciplinaId)));

  const step = (dir: -1 | 1) => setRef(r => visao === 'semana' ? addDays(r, 7 * dir) : visao === 'mes' ? new Date(r.getFullYear(), r.getMonth() + dir, 1) : new Date(r.getFullYear() + dir, 0, 1));
  const label = (() => {
    if (visao === 'ano') return `Ano de ${ref.getFullYear()}`;
    if (visao === 'semana') {
      const [a, b] = range;
      return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} de ${MESES[b.getMonth()]} de ${b.getFullYear()}` : `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`;
    }
    return `${MESES[ref.getMonth()].charAt(0).toUpperCase() + MESES[ref.getMonth()].slice(1)} de ${ref.getFullYear()}`;
  })();
  const isCurrent = visao === 'semana' ? sameDay(startOfWeek(ref), startOfWeek(TODAY))
    : visao === 'mes' ? ref.getMonth() === TODAY.getMonth() && ref.getFullYear() === TODAY.getFullYear()
    : ref.getFullYear() === TODAY.getFullYear();
  const verSemana = (d: Date) => { setRef(d); setVisao('semana'); };
  const verMes = (d: Date) => { setRef(d); setVisao('mes'); };

  const pend = aulas.reduce((n, a) => n + statusDaAula(a).pendencias, 0);
  const turmaSel = turmas.find(t => t.id === ctx.turmaId);
  const discSel = disciplinas.find(d => d.id === ctx.disciplinaId);
  const escolaSel = unidades.find(u => u.id === ctx.unidadeId);
  const tag = escopo === 'varias' ? 'Todas as minhas escolas'
    : !escolaSel ? 'Nenhuma escola selecionada'
    : [escolaSel.nome.replace(/^Escola Municipal /, 'EM '), turmaSel?.nome, discSel?.nome].filter(Boolean).join(' · ');

  return (
    <div className="pp-page pp-agenda">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Agenda</h1>
          <p className="pp-page__subtitle">Acompanhe toda a grade de aulas, lance presença e conteúdos.</p>
        </div>
        <div className="pp-agenda__tools">
          <div className="pp-datenav" role="group" aria-label="Navegar no calendário">
            <button type="button" className="pp-datenav__btn" aria-label="Anterior" onClick={() => step(-1)}>‹</button>
            <span className="pp-datenav__label" aria-live="polite">{label}</span>
            <button type="button" className="pp-datenav__btn" aria-label="Próximo" onClick={() => step(1)}>›</button>
            <button type="button" className="pp-datenav__today" disabled={isCurrent} onClick={() => setRef(TODAY)}>Hoje</button>
          </div>
          <Select label="Visualização" icon="calendar" placeholder="Semana" width={129} value={visao}
            options={[{ value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }, { value: 'ano', label: 'Ano' }]}
            onChange={v => setVisao(v as Visao)} />
          <div className="pp-toggle-pair" role="group" aria-label="Escolas exibidas">
            <IconButton variant="toggle" icon="home" label={escolaSel ? `Uma escola (${escolaSel.nome})` : 'Uma escola'} pressed={escopo === 'uma'} disabled={escopo === 'uma'}
              onClick={() => { setEscopo('uma'); if (ctx.unidadeId) revelar(); }} className="pp-toggle-pair__a" />
            <IconButton variant="toggle" icon="home-user" label="Várias escolas" pressed={escopo === 'varias'} disabled={escopo === 'varias'}
              onClick={() => { setEscopo('varias'); revelar(); }} className="pp-toggle-pair__b" />
          </div>
        </div>
      </div>

      <div className="pp-panel pp-agenda__panel">
        <div className={`pp-agenda__stage ${revelando ? 'is-revealing' : ''}`} key={revKey}>
          {visao === 'ano' ? (
            <YearView year={ref.getFullYear()} aulas={aulas} onPickDay={verSemana} onPickMonth={verMes} />
          ) : visao === 'mes' ? (
            <MonthView ref0={ref} start={range[0]} aulas={aulas} onOpen={onOpen} onPickDay={verSemana} />
          ) : (
            <TimeGrid days={Array.from({ length: 7 }, (_, i) => addDays(range[0], i))} aulas={aulas} onOpen={onOpen} resumido={escopo === 'varias'} />
          )}
          {(precisaEscola || trocandoEscola) && (
            <div className="pp-agenda__scrim" onClick={e => { if (trocandoEscola && e.target === e.currentTarget) setTrocandoEscola(false); }}>
              <div className="pp-pickschool" role="dialog" aria-modal="false" aria-labelledby="pp-pickschool-t">
                {trocandoEscola && !precisaEscola && <IconButton variant="plain" icon="plus" label="Fechar" className="pp-pickschool__close" onClick={() => setTrocandoEscola(false)} />}
                <h2 id="pp-pickschool-t">Escolha a escola:</h2>
                <p>A agenda mostrará as aulas e programações apenas desta escola.</p>
                <Select label="Escola" icon="ctx-unidade" accent placeholder="Selecione a escola..." value={trocandoEscola ? ctx.unidadeId : undefined}
                  options={unidades.map(u => ({ value: u.id, label: u.nome }))} onChange={escolherEscola} />
              </div>
            </div>
          )}
        </div>
        <AgendaBar tag={tag} aulas={aulas.length} pendencias={pend} comPendencia={visao !== 'semana' || escopo === 'varias'}
          onTrocarEscola={escopo === 'uma' && escolaSel ? () => setTrocandoEscola(true) : undefined} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------- AgendaBar */
/** Rodapé fixo do painel: resumo à esquerda, legenda de cores à direita. */
export function AgendaBar({ tag, aulas, pendencias, comPendencia, onTrocarEscola }: { tag: string; aulas: number; pendencias: number; comPendencia: boolean; onTrocarEscola?: () => void }) {
  return (
    <footer className="pp-agenda__bar">
      <div className="pp-agenda__summary" aria-live="polite">
        {onTrocarEscola ? (
          <button type="button" className="pp-tag pp-tag--escola" onClick={onTrocarEscola} aria-label={`${tag}. Trocar a escola`} title="Trocar a escola">
            {tag}<Icon name="swap" size={11} />
          </button>
        ) : <span className="pp-tag">{tag}</span>}
        <span>{aulas} aula{aulas === 1 ? '' : 's'}</span>
        {pendencias > 0 ? <span className="pp-tag pp-tag--danger">{pendencias} pendência{pendencias === 1 ? '' : 's'}</span> : aulas > 0 && <span className="pp-tag pp-tag--ok">Tudo em dia</span>}
      </div>
      <div className="pp-agenda__legend" aria-label="Legenda de cores">
        <span className="pp-agenda__legend-title">Legenda:</span>
        <span className="pp-agenda__legend-item"><i className="pp-legend pp-legend--realizada" />Realizada</span>
        <span className="pp-agenda__legend-item"><i className="pp-legend pp-legend--agora" />Agora</span>
        <span className="pp-agenda__legend-item"><i className="pp-legend pp-legend--futura" />Próxima</span>
        {comPendencia && <span className="pp-agenda__legend-item"><i className="pp-dot pp-dot--pendente" />Com pendência</span>}
      </div>
    </footer>
  );
}

/* ---------------------------------------------------------- TimeGrid */
function TimeGrid({ days, aulas, onOpen, resumido }: { days: Date[]; aulas: Aula[]; onOpen: Props['onOpen']; resumido: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  const esc = useMemo(() => escalaDaSemana(aulas), [aulas]);
  const first = aulas.length ? Math.min(...aulas.map(a => minutes(a.inicio))) : START;
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, esc.y(first) - 74);
  }, [first, days[0]?.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  const cols = '78px minmax(64px,.56fr) repeat(5, minmax(140px,1fr)) minmax(64px,.56fr)';
  const height = esc.total;

  return (
    <div className="pp-grid" ref={scroller}>
      <div className="pp-grid__head" style={{ gridTemplateColumns: cols }}>
        <div className="pp-grid__corner" />
        {days.map(d => {
          const isToday = sameDay(d, TODAY);
          const weekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div key={d.toISOString()} className={`pp-grid__day ${isToday ? 'is-today' : ''} ${weekend ? 'is-weekend' : ''}`}>
              <span className="pp-grid__dow">{DIAS[d.getDay()]}</span>
              <span className="pp-grid__date">{d.getDate()}</span>
            </div>
          );
        })}
      </div>
      <div className="pp-grid__body" style={{ gridTemplateColumns: cols, height }}>
        <div className="pp-grid__times">
          {HOURS.map((h, i) => (
            <div key={h} className={`pp-grid__hour ${esc.alturas[i] === HORA_VAZIA ? 'is-empty' : ''}`} style={{ height: esc.alturas[i] }}><span>{String(h).padStart(2, '0')}:00</span></div>
          ))}
        </div>
        {days.map((d, di) => {
          const iso = toISO(d);
          const weekend = d.getDay() === 0 || d.getDay() === 6;
          const list = aulas.filter(a => a.data === iso);
          return (
            <div key={iso} className={`pp-grid__col ${weekend ? 'is-weekend' : ''}`} aria-label={`${DIAS[d.getDay()]} ${d.getDate()}: ${list.length} aula(s)`}>
              {HOURS.map((h, i) => <div key={h} className="pp-grid__line" style={{ top: esc.topos[i] }} />)}
              <div className="pp-grid__cards pp-reveal" style={{ '--i': di } as CSSProperties}>
                {list.map(a => {
                  // Respiro de 5px até as linhas da grade; entre aulas consecutivas, 5px no total.
                  const encostada = list.some(o => o.fim === a.inicio);
                  const top = esc.y(minutes(a.inicio)) + (encostada ? 0 : RESPIRO);
                  const style = { top, height: esc.y(minutes(a.fim)) - RESPIRO - top };
                  return resumido ? (
                  <LessonSummaryCard key={a.id} aula={a} onOpen={onOpen} style={style} />
                ) : (
                  <LessonCard key={a.id} aula={a} onOpen={onOpen} layout="stack" style={style} />
                );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* --------------------------------------------------------- MonthView */
function MonthView({ ref0, start, aulas, onOpen, onPickDay }: { ref0: Date; start: Date; aulas: Aula[]; onOpen: Props['onOpen']; onPickDay: (d: Date) => void }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const [tip, setTip] = useState<{ aula: Aula; rect: DOMRect } | null>(null);
  const mostrar = (aula: Aula) => (e: { currentTarget: HTMLElement }) => setTip({ aula, rect: e.currentTarget.getBoundingClientRect() });
  return (
    <div className="pp-month" onScroll={() => setTip(null)}>
      {tip && <AulaTooltip aula={tip.aula} rect={tip.rect} />}
      <div className="pp-month__head">{DIAS_CURTOS.map(d => <span key={d}>{d}</span>)}</div>
      <div className="pp-month__grid">
        {days.map((d, i) => {
          const iso = toISO(d);
          const list = aulas.filter(a => a.data === iso);
          const out = d.getMonth() !== ref0.getMonth();
          const pend = list.some(a => statusDaAula(a).pendencias > 0);
          return (
            <div key={iso} style={{ '--i': i / 4 } as CSSProperties} className={`pp-reveal pp-month__cell ${out ? 'is-out' : ''} ${sameDay(d, TODAY) ? 'is-today' : ''} ${d.getDay() === 0 || d.getDay() === 6 ? 'is-weekend' : ''}`}>
              <button type="button" className="pp-month__date" onClick={() => onPickDay(d)} aria-label={`Ver a semana de ${d.getDate()} de ${MESES[d.getMonth()]}`}>
                {d.getDate()}{pend && <span className="pp-dot pp-dot--pendente" />}
              </button>
              {list.slice(0, 4).map(a => {
                const st = statusDaAula(a);
                return (
                  <button key={a.id} type="button" className={`pp-month__chip pp-month__chip--${st.tempo} ${st.pendencias ? 'has-pend' : ''}`} onClick={() => { setTip(null); onOpen(a); }}
                    onMouseEnter={mostrar(a)} onMouseLeave={() => setTip(null)} onFocus={mostrar(a)} onBlur={() => setTip(null)}
                    aria-label={`${a.ordem}ª aula, ${a.inicio} às ${a.fim}, ${disciplinaDe(a).nome}, ${turmaDe(a).nome}${st.pendencias ? `, ${st.pendencias} pendência(s)` : ''}. Abrir a aula.`}>
                    <b>{a.inicio}</b> {turmaDe(a).nome.replace('º ANO ', 'º ')}
                  </button>
                );
              })}
              {list.length > 4 && <button type="button" className="pp-month__more" onClick={() => onPickDay(fromISO(iso))}>+{list.length - 4} aulas</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------- AulaTooltip */
const TEMPO_LABEL = { realizada: 'Realizada', agora: 'Agora', futura: 'Próxima' } as const;

/** Tooltip da visão Mês: resumo da aula ao passar o mouse (ou focar) no chip. */
function AulaTooltip({ aula, rect }: { aula: Aula; rect: DOMRect }) {
  const st = statusDaAula(aula);
  const W = 272;
  const left = Math.min(Math.max(8, rect.left + rect.width / 2 - W / 2), innerWidth - W - 8);
  const abaixo = rect.bottom + 230 < innerHeight;
  const style: CSSProperties = abaixo ? { left, top: rect.bottom + 6, width: W } : { left, top: rect.top - 6, width: W, transform: 'translateY(-100%)' };
  const plano = st.plano.plano === 'validado' ? ['ok', 'Validado pelo coordenador'] : st.plano.plano === 'rejeitado' ? ['rej', 'Rejeitado · ver observação'] : st.plano.plano === 'criado' ? ['neutro', 'Criado · aguardando validação'] : ['pend', 'Não criado'];
  const conteudo = st.conteudo.estado === 'ok' ? ['ok', 'Lançado'] : st.conteudo.estado === 'pendente' ? ['pend', 'Pendente'] : ['neutro', 'Ainda não lançado'];
  const faltas = st.faltas.estado === 'ok' ? ['ok', `${aula.chamada.faltas.length} falta${aula.chamada.faltas.length === 1 ? '' : 's'}`] : st.faltas.estado === 'pendente' ? ['pend', 'Chamada pendente'] : ['neutro', 'Ainda não lançada'];
  return (
    <div className="pp-tooltip" role="tooltip" style={style}>
      <p className="pp-tooltip__school"><Icon name="ctx-unidade" size={11} />{unidadeDe(aula).nome}</p>
      <p className="pp-tooltip__meta">{aula.ordem}ª Aula · {aula.inicio} – {aula.fim}<span className={`pp-tooltip__tempo is-${st.tempo}`}>{TEMPO_LABEL[st.tempo]}</span></p>
      <p className="pp-tooltip__title">{disciplinaDe(aula).nome}</p>
      <p className="pp-tooltip__sub">{turmaDe(aula).nome} · {turmaDe(aula).turno}</p>
      <dl className="pp-tooltip__rows">
        {([['Plano', plano], ['Conteúdo', conteudo], ['Faltas', faltas]] as const).map(([k, [tom, txt]]) => (
          <div key={k}><dt>{k}</dt><dd className={`is-${tom}`}>{txt}</dd></div>
        ))}
      </dl>
      {st.pendencias > 0 && <p className="pp-tooltip__pend">{st.pendencias} pendência{st.pendencias === 1 ? '' : 's'}</p>}
    </div>
  );
}

/* ---------------------------------------------------------- YearView */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** 12 meses em miniatura. Cada dia com aula recebe a cor do estado (realizada / agora / próxima)
 *  e um ponto vermelho se tiver pendência. Dia → semana; nome do mês → visão Mês. */
export function YearView({ year, aulas, onPickDay, onPickMonth }: { year: number; aulas: Aula[]; onPickDay: (d: Date) => void; onPickMonth: (d: Date) => void }) {
  const porDia = useMemo(() => {
    const m = new Map<string, Aula[]>();
    aulas.forEach(a => { const l = m.get(a.data); if (l) l.push(a); else m.set(a.data, [a]); });
    return m;
  }, [aulas]);

  return (
    <div className="pp-year">
      {MESES.map((nome, mi) => {
        const first = new Date(year, mi, 1);
        const start = startOfWeek(first);
        const total = new Date(year, mi + 1, 0).getDate();
        const cells = Math.ceil((first.getDay() + total) / 7) * 7;
        const doMes = aulas.filter(a => fromISO(a.data).getMonth() === mi);
        const pendMes = doMes.reduce((n, a) => n + statusDaAula(a).pendencias, 0);
        const atual = year === TODAY.getFullYear() && mi === TODAY.getMonth();
        return (
          <section key={nome} style={{ '--i': mi / 2 } as CSSProperties} className={`pp-reveal pp-year__month ${atual ? 'is-current' : ''}`} aria-label={`${cap(nome)} de ${year}`}>
            <header className="pp-year__head">
              <button type="button" className="pp-year__name" onClick={() => onPickMonth(first)}>{cap(nome)}</button>
              <span className="pp-year__count">
                {doMes.length ? `${doMes.length} aula${doMes.length === 1 ? '' : 's'}` : 'Sem aulas'}
                {pendMes > 0 && <span className="pp-year__pend">{pendMes}</span>}
              </span>
            </header>
            <div className="pp-year__dow">{DIAS_CURTOS.map(d => <span key={d}>{d.charAt(0).toUpperCase()}</span>)}</div>
            <div className="pp-year__grid">
              {Array.from({ length: cells }, (_, i) => {
                const d = addDays(start, i);
                if (d.getMonth() !== mi) return <span key={i} className="pp-year__day is-out" aria-hidden />;
                const list = porDia.get(toISO(d)) ?? [];
                const st = list.map(a => statusDaAula(a));
                const tempo = !list.length ? '' : st.some(s => s.tempo === 'agora') || sameDay(d, TODAY) ? 'agora' : st.every(s => s.tempo === 'realizada') ? 'realizada' : 'futura';
                const pend = st.some(s => s.pendencias > 0);
                return (
                  <button key={i} type="button" onClick={() => onPickDay(d)}
                    className={`pp-year__day ${tempo ? `is-${tempo}` : ''} ${sameDay(d, TODAY) ? 'is-today' : ''}`}
                    aria-label={`${d.getDate()} de ${nome}: ${list.length ? `${list.length} aula${list.length === 1 ? '' : 's'}` : 'sem aulas'}${pend ? ', com pendência' : ''}. Ver a semana.`}>
                    {d.getDate()}{pend && <i className="pp-year__dot" />}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
