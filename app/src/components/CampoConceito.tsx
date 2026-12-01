import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { Conceito } from '../lib/notas';

/* =====================================================================
   Campo de conceito (avaliação por opções pré-definidas)
   - Aparência de campo (como o select do sistema atual), mas o conceito
     escolhido aparece como uma pílula colorida (S verde, AV âmbar, ED azul, ONA vermelho).
   - Clique: abre a lista com sigla + significado. "Limpar" volta para "Selecione".
   - Atalhos com o campo em foco: a letra inicial (S, A, E, O) ou 1–4 escolhem direto;
     Backspace/Delete limpam; ↑/↓/Enter vão para o aluno de cima/baixo; ←/→ para o item ao lado.
   - Hover com conceito lançado: Replicar e Lixeira à direita (mesmo padrão do campo de nota).
   ===================================================================== */
type Props = {
  valor: number | null;
  conceitos: Conceito[];
  onMudar: (v: number | null) => void;
  rotulo: string;
  travado?: boolean;
  alterada?: boolean;
  linha?: number; col?: number;
  onReplicar?: (el: HTMLElement) => void;
  dica?: string;
};

export function Pilula({ c, mini }: { c?: Conceito; mini?: boolean }) {
  if (!c) return <span className={`pp-cpill is-vazio ${mini ? 'is-mini' : ''}`}>{mini ? '·' : '–'}</span>;
  return <span className={`pp-cpill is-${c.tom} ${mini ? 'is-mini' : ''}`} title={mini ? undefined : c.nome}>{c.sigla}</span>;
}

export function CampoConceito({ valor, conceitos, onMudar, rotulo, travado, alterada, linha, col, onReplicar, dica }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState<null | { left: number; top: number; up: boolean }>(null);
  const [ativo, setAtivo] = useState(0);
  const atual = conceitos.find(c => c.v === valor);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!lista.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setAberto(null); };
    const rolou = () => setAberto(null);
    document.addEventListener('mousedown', fora);
    const sc = btn.current?.closest('.pp-notas__scroll');
    sc?.addEventListener('scroll', rolou); addEventListener('resize', rolou);
    return () => { document.removeEventListener('mousedown', fora); sc?.removeEventListener('scroll', rolou); removeEventListener('resize', rolou); };
  }, [aberto]);

  const abrir = () => {
    const r = btn.current!.getBoundingClientRect();
    const alt = 44 + conceitos.length * 38 + (valor != null ? 40 : 0);
    const up = r.bottom + alt + 8 > innerHeight;
    setAtivo(Math.max(0, conceitos.findIndex(c => c.v === valor)));
    setAberto({ left: Math.min(r.left, innerWidth - 252), top: up ? r.top - 6 : r.bottom + 6, up });
  };
  const escolher = (v: number | null) => { if (v !== valor) onMudar(v); setAberto(null); btn.current?.focus(); };

  const mover = (dl: number, dc: number) => {
    const grade = btn.current?.closest('[data-grade]');
    if (!grade || linha == null || col == null) return;
    const todos = [...grade.querySelectorAll<HTMLButtonElement>('button[data-l]')];
    const alvo = dl
      ? todos.filter(x => Number(x.dataset.c) === col && Math.sign(Number(x.dataset.l) - linha) === dl).sort((a, b) => dl * (Number(a.dataset.l) - Number(b.dataset.l)))[0]
      : todos.filter(x => Number(x.dataset.l) === linha && Math.sign(Number(x.dataset.c) - col) === dc).sort((a, b) => dc * (Number(a.dataset.c) - Number(b.dataset.c)))[0];
    if (alvo) { alvo.focus(); alvo.closest('tr')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  };
  const porTecla = (k: string) => {
    const n = Number(k);
    if (n >= 1 && n <= conceitos.length) return conceitos[n - 1];
    return conceitos.find(c => c.sigla[0].toLowerCase() === k.toLowerCase());
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (travado || e.metaKey || e.ctrlKey || e.altKey && e.key !== 'ArrowDown') return;
    const k = e.key;
    const c = k.length === 1 ? porTecla(k) : undefined;
    if (aberto) {
      if (k === 'ArrowDown') { e.preventDefault(); setAtivo(a => Math.min(conceitos.length - 1, a + 1)); }
      else if (k === 'ArrowUp') { e.preventDefault(); setAtivo(a => Math.max(0, a - 1)); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); escolher(conceitos[ativo].v); }
      else if (k === 'Escape' || k === 'Tab') { if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); } setAberto(null); }
      else if (c) { e.preventDefault(); escolher(c.v); }
      return;
    }
    if (c) { e.preventDefault(); escolher(c.v); }
    else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); escolher(null); }
    else if (k === 'ArrowDown' && e.altKey) { e.preventDefault(); abrir(); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); mover(k === 'ArrowUp' ? -1 : 1, 0); }
    else if (k === 'Enter') { e.preventDefault(); mover(e.shiftKey ? -1 : 1, 0); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); mover(0, k === 'ArrowLeft' ? -1 : 1); }
  };

  if (travado) return <span className="pp-conc is-travada" title={dica}><Pilula c={atual} /></span>;
  return (
    <span className={`pp-conc ${alterada ? 'is-alterada' : ''} ${atual ? 'tem-valor' : ''} ${aberto ? 'is-aberto' : ''}`} title={dica}>
      <button ref={btn} type="button" className="pp-conc__btn" data-l={linha} data-c={col} aria-label={`${rotulo}: ${atual ? `${atual.sigla}, ${atual.nome}` : 'sem conceito'}`}
        aria-haspopup="listbox" aria-expanded={!!aberto} onClick={() => (aberto ? setAberto(null) : abrir())} onKeyDown={onKey}>
        {atual ? <Pilula c={atual} /> : <span className="pp-conc__ph">Selecione</span>}
        <Icon name="chevron-down" size={8} className="pp-conc__chev" />
      </button>
      {atual && (
        <span className="pp-nota__acoes pp-conc__acoes">
          {onReplicar && (
            <button type="button" tabIndex={-1} className="pp-nota__btn" aria-label={`Replicar ${atual.sigla} para outros alunos`} title="Replicar este conceito"
              onMouseDown={e => e.preventDefault()} onClick={e => onReplicar(e.currentTarget.closest('.pp-conc') as HTMLElement)}>
              <Icon name="replicar" size={14} />
            </button>
          )}
          <button type="button" tabIndex={-1} className="pp-nota__btn is-lixeira" aria-label={`Limpar o conceito ${atual.sigla}`} title="Limpar o conceito"
            onMouseDown={e => e.preventDefault()} onClick={() => escolher(null)}>
            <Icon name="lixeira" size={14} />
          </button>
        </span>
      )}
      {aberto && (
        <div ref={lista} className={`pp-conc__pop ${aberto.up ? 'is-up' : ''}`} role="listbox" aria-label={rotulo}
          style={{ position: 'fixed', left: aberto.left, ...(aberto.up ? { bottom: innerHeight - aberto.top } : { top: aberto.top }) }}>
          {conceitos.map((c, i) => (
            <div key={c.v} role="option" aria-selected={c.v === valor} className={`pp-conc__opt ${i === ativo ? 'is-ativo' : ''} ${c.v === valor ? 'is-sel' : ''}`}
              onMouseEnter={() => setAtivo(i)} onMouseDown={e => e.preventDefault()} onClick={() => escolher(c.v)}>
              <Pilula c={c} /><span>{c.nome}</span><kbd>{c.sigla[0]}</kbd>
            </div>
          ))}
          {valor != null && (
            <div role="option" aria-selected={false} className="pp-conc__opt is-limpar" onMouseDown={e => e.preventDefault()} onClick={() => escolher(null)}>
              <Icon name="lixeira" size={13} /><span>Limpar (Selecione)</span><kbd>⌫</kbd>
            </div>
          )}
        </div>
      )}
    </span>
  );
}
