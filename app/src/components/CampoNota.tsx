import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { fmtNota } from '../lib/notas';

/** Valor inteiro em unidades de 10^-casas → texto com vírgula (casas 0, 1 ou 2). */
export const fmtNum = (v: number | null | undefined, casas = 1) => {
  if (v == null) return '';
  if (casas === 1) return fmtNota(v);
  if (casas === 0) return String(v);
  const d = 10 ** casas;
  return `${Math.floor(v / d)},${String(v % d).padStart(casas, '0')}`;
};

/* =====================================================================
   Campo de nota numérica
   - Valor em décimos (7,5 → 75); sempre exibido com vírgula e 1 casa.
   - Clique: seleciona todo o texto. Digitar com tudo selecionado troca o valor.
   - Com o texto selecionado, um novo clique ou uma seta (←/→/Home/End) solta a
     seleção e põe o cursor à direita, depois do último número.
   - Digitação "de calculadora": 7 → 0,7 · 75 → 7,5 · 100 → 10,0.
     Vírgula fixa a parte inteira: 8 , → 8,0 · 8 , 5 → 8,5.
   - Fora da faixa (mín/máx) a tecla é recusada e um aviso aparece.
   - ↑/↓/Enter: campo de cima/de baixo; ←/→ (sem seleção): campo ao lado.
   - Esc: volta ao valor que o campo tinha ao receber o foco.
   - Lixeira (e Replicar) à direita: só aparecem no hover, com valor lançado.
   ===================================================================== */
type Props = {
  valor: number | null;
  onMudar: (v: number | null) => void;
  max?: number; min?: number;
  rotulo: string;
  travado?: boolean;
  baixa?: boolean;      // abaixo da média: texto vermelho
  alterada?: boolean;   // mudou e ainda não foi salva
  linha?: number; col?: number; // posição na grade (navegação por teclado)
  onReplicar?: (el: HTMLElement) => void;
  dica?: string;
  placeholder?: string;
  /** casas decimais (padrão 1, como as notas); 0 = só inteiros */
  casas?: number;
  /** nome do valor nas mensagens ("Nota", "Altura"...) e sufixo da unidade */
  nome?: string; feminino?: boolean; unidade?: string;
  largura?: number;
};

export function CampoNota({ valor, onMudar, max = 100, min = 0, rotulo, travado, baixa, alterada, linha, col, onReplicar, dica, placeholder = '–', casas = 1, nome = 'Nota', feminino = true, unidade = '', largura }: Props) {
  const fmt = (v: number | null) => fmtNum(v, casas);
  const maxDig = String(max).length;
  const msgMax = `${nome} ${feminino ? 'máxima' : 'máximo'}: ${fmt(max)}${unidade ? ` ${unidade}` : ''}`;
  const msgMin = `${nome} ${feminino ? 'mínima' : 'mínimo'}: ${fmt(min)}${unidade ? ` ${unidade}` : ''}`;
  const inp = useRef<HTMLInputElement>(null);
  const raw = useRef<string | null>(null);   // sequência digitada nesta edição
  const orig = useRef<number | null>(null);  // valor ao receber o foco (Esc)
  const tudo = useRef(false);                // deve ficar todo selecionado após renderizar
  const [erro, setErro] = useState<string | null>(null);
  const tErro = useRef<number>(0);
  const txt = fmt(valor);

  useLayoutEffect(() => { // após cada mudança, cursor no fim (ou tudo selecionado)
    const el = inp.current;
    if (!el || document.activeElement !== el) return;
    if (tudo.current) el.setSelectionRange(0, el.value.length);
    else el.setSelectionRange(el.value.length, el.value.length);
  }, [txt]);

  const avisar = (m: string) => { setErro(m); clearTimeout(tErro.current); tErro.current = window.setTimeout(() => setErro(null), 1600); };
  const todoSelecionado = () => { const el = inp.current!; return el.value.length > 0 && el.selectionStart === 0 && el.selectionEnd === el.value.length; };
  const fimCursor = () => { const el = inp.current!; tudo.current = false; el.setSelectionRange(el.value.length, el.value.length); };
  const selecionarTudo = () => { const el = inp.current!; tudo.current = true; el.setSelectionRange(0, el.value.length); };
  const deRaw = (r: string): number | null => {
    if (!r) return null;
    const i = r.indexOf(',');
    if (i < 0) return parseInt(r.slice(-maxDig), 10);
    const d = 10 ** casas;
    return parseInt(r.slice(0, i) || '0', 10) * d + parseInt((r.slice(i + 1, i + 1 + casas) || '0').padEnd(casas, '0'), 10);
  };
  const aplicar = (r: string) => {
    const v = deRaw(r);
    if (v != null && v > max) { avisar(msgMax); return; }
    if (v != null && v < min) { avisar(msgMin); return; }
    raw.current = r; tudo.current = false; setErro(null);
    if (v !== valor) onMudar(v); else fimCursor();
  };
  const atual = () => (raw.current ?? (valor == null ? '' : String(valor)));

  const mover = (dl: number, dc: number) => {
    const el = inp.current!;
    const grade = el.closest('[data-grade]');
    if (!grade || linha == null || col == null) return false;
    const todos = [...grade.querySelectorAll<HTMLInputElement>('input[data-l]:not([readonly])')];
    const alvo = dl
      ? todos.filter(x => Number(x.dataset.c) === col && Math.sign(Number(x.dataset.l) - linha) === dl).sort((a, b) => dl * (Number(a.dataset.l) - Number(b.dataset.l)))[0]
      : todos.filter(x => Number(x.dataset.l) === linha && Math.sign(Number(x.dataset.c) - col) === dc).sort((a, b) => dc * (Number(a.dataset.c) - Number(b.dataset.c)))[0];
    if (alvo) { alvo.focus(); alvo.closest('tr')?.scrollIntoView({ block: 'nearest' }); }
    return !!alvo;
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (travado) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return; // copiar/colar e atalhos do navegador
    const k = e.key;
    const sel = todoSelecionado();
    if (/^\d$/.test(k)) {
      e.preventDefault();
      const r = sel ? '' : atual();
      const i = r.indexOf(',');
      if (i >= 0 && r.length > i + casas) { avisar(casas === 1 ? 'Apenas 1 casa decimal' : `Apenas ${casas} casas decimais`); return; }
      const n = (r + k).replace(/^0+(?=\d)/, '');
      if (i < 0 && n.length > maxDig) { avisar(msgMax); return; }
      aplicar(n);
    } else if (k === ',' || k === '.') {
      e.preventDefault();
      if (casas === 0) { avisar('Digite um número inteiro'); return; }
      const r = sel ? '' : atual();
      if (r.includes(',')) return;
      aplicar((r || '0') + ',');
    } else if (k === 'Backspace') {
      e.preventDefault();
      if (sel) { aplicar(''); return; }
      aplicar(atual().slice(0, -1));
    } else if (k === 'Delete') {
      e.preventDefault(); aplicar('');
    } else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
      e.preventDefault();
      if (sel || k === 'Home' || k === 'End') fimCursor();
      else mover(0, k === 'ArrowLeft' ? -1 : 1);
    } else if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter') {
      e.preventDefault();
      mover(k === 'ArrowUp' || (k === 'Enter' && e.shiftKey) ? -1 : 1, 0);
    } else if (k === 'Escape') {
      if (valor !== orig.current) { e.preventDefault(); e.stopPropagation(); raw.current = null; tudo.current = true; onMudar(orig.current); }
    } else if (k.length === 1) {
      e.preventDefault(); avisar('Digite apenas números');
    }
  };

  // Teclados virtuais (celular) não mandam a tecla no keydown: interpreta o texto.
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const s = e.target.value;
    if (casas > 0 && s.includes(',') && s.split(',')[1]?.length <= casas && !/[^\d,]/.test(s)) { aplicar(s); return; }
    aplicar(s.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(-maxDig));
  };
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const t = e.clipboardData.getData('text').trim().replace('.', ',');
    const ok = casas === 0 ? /^\d+$/.test(t) : new RegExp(`^\\d{1,${Math.max(1, maxDig - casas)}}(,\\d{1,${casas}})?$`).test(t);
    if (!ok) { avisar(`Valor colado não é ${feminino ? 'uma' : 'um'} ${nome.toLowerCase()} válid${feminino ? 'a' : 'o'}`); return; }
    aplicar(casas === 0 || t.includes(',') ? t : `${t},`);
  };

  return (
    <span style={largura ? { width: largura } : undefined} className={`pp-nota ${travado ? 'is-travada' : ''} ${baixa ? 'is-baixa' : ''} ${alterada ? 'is-alterada' : ''} ${erro ? 'is-erro' : ''} ${valor != null ? 'tem-valor' : ''}`} title={dica}>
      <input ref={inp} className="pp-nota__input" inputMode="decimal" autoComplete="off" spellCheck={false}
        aria-label={rotulo} value={txt} placeholder={placeholder} readOnly={travado}
        data-l={travado ? undefined : linha} data-c={travado ? undefined : col}
        onFocus={() => { raw.current = null; orig.current = valor; if (!travado) selecionarTudo(); }}
        onBlur={() => { raw.current = null; tudo.current = false; setErro(null); }}
        onMouseDown={e => {
          if (travado) return;
          const el = inp.current!;
          e.preventDefault();
          if (document.activeElement !== el) { el.focus(); return; } // o foco já seleciona tudo
          if (todoSelecionado()) fimCursor(); else selecionarTudo();
        }}
        onKeyDown={onKey} onChange={onChange} onPaste={onPaste} />
      {!travado && valor != null && (
        <span className="pp-nota__acoes">
          {onReplicar && (
            <button type="button" tabIndex={-1} className="pp-nota__btn" aria-label={`Replicar ${txt} para outros alunos`} title="Replicar esta nota para outros alunos"
              onMouseDown={e => e.preventDefault()} onClick={e => onReplicar(e.currentTarget.closest('.pp-nota') as HTMLElement)}>
              <Icon name="replicar" size={14} />
            </button>
          )}
          <button type="button" tabIndex={-1} className="pp-nota__btn is-lixeira" aria-label={`Apagar ${feminino ? 'a' : 'o'} ${nome.toLowerCase()} ${txt}`} title={`Apagar ${feminino ? 'a' : 'o'} ${nome.toLowerCase()}`}
            onMouseDown={e => e.preventDefault()} onClick={() => { raw.current = null; onMudar(null); }}>
            <Icon name="lixeira" size={14} />
          </button>
        </span>
      )}
      {erro && <span className="pp-nota__erro" role="alert">{erro}</span>}
    </span>
  );
}
