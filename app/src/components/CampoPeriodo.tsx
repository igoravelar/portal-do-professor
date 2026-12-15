import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { useClickOutside } from './controls';
import { MESES, TODAY, addDays, feriado, fromISO, startOfWeek, toISO } from '../lib/agenda';

const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export type AtalhoPeriodo = { r: string; ini: string; fim: string };

/** Período de datas (início e fim) num calendário só: 1º clique marca o início, 2º o fim — pode atravessar meses.
    O nome do mês no topo escolhe o mês inteiro; os atalhos embaixo trazem períodos prontos (mês, bimestre…). */
export function CampoPeriodo({ ini, fim, min, max, onMudar, atalhos = [], disabled, rotulo = 'Período' }: {
  ini: string; fim: string; min: string; max: string; onMudar: (ini: string, fim: string) => void;
  atalhos?: AtalhoPeriodo[]; disabled?: boolean; rotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [wrap], []);
  useClickOutside(refs, () => setAberto(false), aberto);
  const [mes, setMes] = useState(() => { const d = fromISO(ini || toISO(TODAY)); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [inicio, setInicio] = useState<string | null>(null); // início marcado, esperando o fim
  const [sobre, setSobre] = useState<string | null>(null);   // dia sob o mouse (prévia do período)
  useEffect(() => {
    if (!aberto) return;
    const d = fromISO(ini || toISO(TODAY)); setMes(new Date(d.getFullYear(), d.getMonth(), 1)); setInicio(null); setSobre(null);
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

  const aplicar = (a: string, b: string) => { onMudar(a < min ? min : a, b > max ? max : b); setInicio(null); setAberto(false); };
  const clicar = (iso: string) => {
    if (!inicio || iso < inicio) { setInicio(iso); return; }
    aplicar(inicio, iso);
  };
  // período desenhado: o salvo, ou a prévia enquanto escolhe o fim
  const [a, b] = inicio ? [inicio, sobre && sobre >= inicio ? sobre : inicio] : [ini, fim];
  const primeiroMes = fromISO(min), ultimoMes = fromISO(max);
  const podeVoltar = mes > new Date(primeiroMes.getFullYear(), primeiroMes.getMonth(), 1);
  const podeAvancar = mes < new Date(ultimoMes.getFullYear(), ultimoMes.getMonth(), 1);
  const s0 = startOfWeek(mes);
  const dias = Array.from({ length: 42 }, (_, i) => addDays(s0, i));
  const nomeMes = `${cap(MESES[mes.getMonth()])} de ${mes.getFullYear()}`;
  const mesInteiro = { ini: toISO(mes), fim: toISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0)) };
  const nDias = ini && fim ? Math.round((fromISO(fim).getTime() - fromISO(ini).getTime()) / 864e5) + 1 : 0;

  return (
    <div ref={wrap} className="pp-periodo">
      <button type="button" className={`pp-select__trigger pp-periodo__btn ${aberto ? 'is-open' : ''}`} disabled={disabled} aria-haspopup="dialog" aria-expanded={aberto}
        aria-label={`${rotulo}: ${ini && fim ? `de ${br(ini)} a ${br(fim)}` : 'não escolhido'}. Abrir o calendário`} onClick={() => setAberto(o => !o)}>
        <Icon name="calendar" size={15} className="pp-select__icon" />
        <span className="pp-select__value">{ini && fim ? <>{br(ini)} <i>a</i> {br(fim)}</> : 'Escolha o período...'}</span>
        {nDias > 0 && <small className="pp-periodo__n">{nDias} {nDias === 1 ? 'dia' : 'dias'}</small>}
        <Icon name="chevron-down" size={9} className={`pp-dpick__chev ${aberto ? 'is-open' : ''}`} />
      </button>
      {aberto && (
        <div className="pp-dpick__pop pp-periodo__pop" role="dialog" aria-label={`${rotulo}: escolher no calendário`}>
          <p className="pp-periodo__passo" aria-live="polite">{inicio ? <>Início em <b>{br(inicio)}</b>. Agora clique na data final.</> : 'Clique na data inicial e depois na final.'}</p>
          <div className="pp-dpick__nav">
            <button type="button" className="pp-datenav__btn" aria-label="Mês anterior" disabled={!podeVoltar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>‹</button>
            <button type="button" className="pp-periodo__mes" title="Escolher o mês inteiro" onClick={() => aplicar(mesInteiro.ini, mesInteiro.fim)}>{nomeMes}</button>
            <button type="button" className="pp-datenav__btn" aria-label="Próximo mês" disabled={!podeAvancar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="pp-dpick__grid" onMouseLeave={() => setSobre(null)}>
            {DIAS.map((d, i) => <span key={i} className="pp-dpick__dow" aria-hidden>{d}</span>)}
            {dias.map(d => {
              const iso = toISO(d);
              if (d.getMonth() !== mes.getMonth()) return <span key={iso} className="pp-dpick__day is-out" />;
              const fora = iso < min || iso > max;
              const fds = d.getDay() === 0 || d.getDay() === 6;
              const fer = feriado(iso);
              const pos = a && b && iso >= a && iso <= b ? (iso === a || iso === b ? 'is-ponta' : 'is-entre') : '';
              return (
                <button key={iso} type="button" disabled={fora}
                  className={`pp-dpick__day pp-periodo__dia ${fds ? 'is-fds' : fer ? 'is-feriado' : 'is-livre'} ${pos} ${iso === a ? 'is-ini' : ''} ${iso === b ? 'is-fim' : ''} ${iso === toISO(TODAY) ? 'is-today' : ''}`}
                  title={fer} aria-pressed={!!pos} aria-label={`${br(iso)}${fer ? ` (feriado: ${fer})` : ''}`}
                  onMouseEnter={() => setSobre(iso)} onClick={() => clicar(iso)}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          <div className="pp-periodo__atalhos">
            <button type="button" onClick={() => aplicar(mesInteiro.ini, mesInteiro.fim)}>{cap(MESES[mes.getMonth()])} inteiro</button>
            {atalhos.map(x => <button key={x.r} type="button" className={ini === x.ini && fim === x.fim ? 'is-on' : ''} onClick={() => aplicar(x.ini, x.fim)}>{x.r}</button>)}
          </div>
          <p className="pp-dpick__legend"><span><i className="pp-periodo__k is-ponta" />Início e fim</span><span><i className="pp-periodo__k" />Dias do período</span><span><i className="pp-dpick__k is-feriado" />Feriado</span></p>
        </div>
      )}
    </div>
  );
}
