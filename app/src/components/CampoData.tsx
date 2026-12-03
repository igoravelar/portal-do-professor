import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { useClickOutside } from './controls';

/* =====================================================================
   Campo de data (dd/mm/aaaa) com calendário no padrão do Design System
   - Digita só números: as barras entram sozinhas. Enter ou sair do campo confirma.
   - O botão de calendário abre um mês por vez; escolhe UMA data.
     Dias fora do intervalo permitido (min/max) ficam apagados e não clicam.
   - Teclado no calendário: setas mudam o dia, PageUp/PageDown o mês,
     Enter escolhe, Esc fecha.
   - Ações ao passar o mouse (como nos campos de nota): replicar a data.
   ===================================================================== */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEMANA_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const isoDe = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const partes = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return { y, m: m - 1, d }; };
const br = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const somaDias = (iso: string, n: number) => { const { y, m, d } = partes(iso); const t = new Date(y, m, d + n); return isoDe(t.getFullYear(), t.getMonth(), t.getDate()); };
const somaMeses = (iso: string, n: number) => { const { y, m, d } = partes(iso); const t = new Date(y, m + n, 1); const ult = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return isoDe(t.getFullYear(), t.getMonth(), Math.min(d, ult)); };
/** "061120" → "06/11/20" */
const mascara = (s: string) => { const d = s.replace(/\D/g, '').slice(0, 8); return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/'); };
const lerBr = (s: string): string | null => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s); if (!m) return null;
  const [d, mm, y] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const t = new Date(y, mm, d);
  return t.getFullYear() === y && t.getMonth() === mm && t.getDate() === d ? isoDe(y, mm, d) : null;
};

type Props = {
  valor: string; onMudar: (iso: string) => void; min: string; max: string; hoje: string;
  rotulo: string; alterada?: boolean; onReplicar?: (el: HTMLElement) => void;
};

export function CampoData({ valor, onMudar, min, max, hoje, rotulo, alterada, onReplicar }: Props) {
  const wrap = useRef<HTMLSpanElement>(null);
  const [txt, setTxt] = useState(br(valor));
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  useEffect(() => { setTxt(br(valor)); }, [valor]);
  useEffect(() => { if (!erro) return; const t = setTimeout(() => setErro(null), 2600); return () => clearTimeout(t); }, [erro]);

  const confirmar = () => {
    if (txt === br(valor)) return;
    if (!txt) { setTxt(br(valor)); return; }
    const iso = lerBr(txt);
    if (!iso) { setErro('Data inválida: use dd/mm/aaaa'); setTxt(br(valor)); return; }
    if (iso < min || iso > max) setErro(`A data precisa estar entre ${br(min)} e ${br(max)}`);
    onMudar(iso);
  };

  return (
    <span ref={wrap} className={`pp-dcampo ${alterada ? 'is-alterada' : ''} ${erro ? 'is-erro' : ''} ${aberto ? 'is-aberto' : ''} ${valor ? 'tem-valor' : ''}`}>
      <input className="pp-dcampo__input" inputMode="numeric" autoComplete="off" spellCheck={false} placeholder="dd/mm/aaaa" maxLength={10}
        aria-label={rotulo} value={txt}
        onChange={e => setTxt(mascara(e.target.value))}
        onBlur={confirmar}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); confirmar(); }
          else if (e.key === 'Escape') setTxt(br(valor));
          else if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); setAberto(true); }
        }} />
      {valor && onReplicar && (
        <span className="pp-dcampo__acoes">
          <button type="button" tabIndex={-1} className="pp-nota__btn" aria-label={`Replicar a data ${br(valor)} para outros alunos`} title="Replicar esta data para outros alunos"
            onMouseDown={e => e.preventDefault()} onClick={() => onReplicar(wrap.current!)}>
            <Icon name="replicar" size={14} />
          </button>
        </span>
      )}
      <button type="button" className="pp-dcampo__cal" aria-label={`Abrir o calendário: ${rotulo}`} aria-haspopup="dialog" aria-expanded={aberto}
        onMouseDown={e => e.preventDefault()} onClick={() => setAberto(a => !a)}>
        <Icon name="ctx-periodo" size={14} />
      </button>
      {erro && <span className="pp-nota__erro" role="alert">{erro}</span>}
      {aberto && <Calendario ancora={wrap.current!} valor={valor} min={min} max={max} hoje={hoje} rotulo={rotulo}
        onEscolher={iso => { onMudar(iso); setAberto(false); }} onFechar={() => setAberto(false)} />}
    </span>
  );
}

function Calendario({ ancora, valor, min, max, hoje, rotulo, onEscolher, onFechar }: {
  ancora: HTMLElement; valor: string; min: string; max: string; hoje: string; rotulo: string; onEscolher: (iso: string) => void; onFechar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [ref, { current: ancora }], [ancora]);
  useClickOutside(refs, onFechar);
  const inicial = valor || (hoje < min ? min : hoje > max ? max : hoje);
  const [foco, setFoco] = useState(inicial);
  const { y, m } = partes(foco);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => { // abaixo do campo; acima quando não cabe
    const r = ancora.getBoundingClientRect(), el = ref.current!;
    const w = el.offsetWidth, h = el.offsetHeight;
    setPos({ left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), top: r.bottom + h + 8 > innerHeight ? r.top - h - 6 : r.bottom + 6 });
  }, [ancora]);
  useEffect(() => { // foco no dia ao abrir (depois de posicionado) e ao navegar
    if (pos) ref.current?.querySelector<HTMLButtonElement>(`[data-iso="${foco}"]`)?.focus({ preventScroll: true });
  }, [foco, pos]);
  useEffect(() => {
    const scr = () => onFechar();
    const sc = ancora.closest('.pp-notas__scroll'); sc?.addEventListener('scroll', scr);
    return () => sc?.removeEventListener('scroll', scr);
  }, [ancora, onFechar]);

  const ok = (iso: string) => iso >= min && iso <= max;
  const primeiro = new Date(y, m, 1).getDay(), ult = new Date(y, m + 1, 0).getDate();
  const celulas: (string | null)[] = [...Array(primeiro).fill(null), ...Array.from({ length: ult }, (_, i) => isoDe(y, m, i + 1))];
  while (celulas.length % 7) celulas.push(null);
  const mesAntOk = isoDe(y, m, 1) > min, mesSegOk = isoDe(y, m, ult) < max;
  const irMes = (n: number) => { let f = somaMeses(foco, n); if (f < min) f = min; if (f > max) f = max; setFoco(f); };

  const onKey = (e: React.KeyboardEvent) => {
    const mov: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in mov) { e.preventDefault(); const f = somaDias(foco, mov[e.key]); if (ok(f)) setFoco(f); }
    else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); irMes(e.key === 'PageUp' ? -1 : 1); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const f = somaDias(foco, e.key === 'Home' ? -partes(foco).d + 1 : ult - partes(foco).d); setFoco(f < min ? min : f > max ? max : f); }
    else if (e.key === 'Escape') { e.preventDefault(); onFechar(); (ancora.querySelector('input') as HTMLInputElement | null)?.focus(); }
  };
  const hojeOk = ok(hoje);

  return createPortal(
    <div ref={ref} className="pp-cal" role="dialog" aria-label={`Calendário: ${rotulo}`} style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }} onKeyDown={onKey}>
      <header className="pp-cal__head">
        <button type="button" className="pp-cal__nav" aria-label="Mês anterior" disabled={!mesAntOk} onClick={() => irMes(-1)}><Icon name="seta-esq" size={14} /></button>
        <b aria-live="polite">{MESES[m][0].toUpperCase() + MESES[m].slice(1)} de {y}</b>
        <button type="button" className="pp-cal__nav" aria-label="Próximo mês" disabled={!mesSegOk} onClick={() => irMes(1)}><Icon name="seta-dir" size={14} /></button>
      </header>
      <div className="pp-cal__grade" role="grid" aria-label={`${MESES[m]} de ${y}`}>
        {SEMANA.map((s, i) => <span key={i} className="pp-cal__sem" role="columnheader" aria-label={SEMANA_NOME[i]}>{s}</span>)}
        {celulas.map((iso, i) => iso ? (
          <button key={iso} type="button" role="gridcell" data-iso={iso} tabIndex={iso === foco ? 0 : -1} disabled={!ok(iso)}
            aria-selected={iso === valor} aria-current={iso === hoje ? 'date' : undefined} aria-label={`${partes(iso).d} de ${MESES[m]} de ${y}`}
            className={`pp-cal__dia ${iso === valor ? 'is-sel' : ''} ${iso === hoje ? 'is-hoje' : ''}`}
            onClick={() => onEscolher(iso)}>{partes(iso).d}</button>
        ) : <span key={`v${i}`} aria-hidden />)}
      </div>
      <footer className="pp-cal__foot">
        <small>Entre {br(min)} e {br(max)}</small>
        <button type="button" className="pp-cal__hoje" disabled={!hojeOk} onClick={() => onEscolher(hoje)}>Hoje</button>
      </footer>
    </div>,
    document.body,
  );
}
