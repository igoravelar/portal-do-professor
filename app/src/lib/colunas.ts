import { useEffect, type RefObject } from 'react';

/* =====================================================================
   Colunas redimensionáveis das grids de Notas e conceitos
   - Cada cabeçalho (exceto Nº) ganha uma alça na borda direita: arrastar ajusta a largura,
     duplo clique volta ao tamanho padrão. Também funciona com o teclado (foco na alça + ←/→).
   - A largura fica guardada por tipo de grid + posição da coluna, no navegador de quem usa.
   - A coluna não fica menor que o conteúdo mínimo (campo de nota, conceito etc.).
   ===================================================================== */
const CHAVE = 'pp-notas-colunas';
const MIN = 56;
let larguras: Record<string, number> = {};
try { larguras = JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch { /* sem storage */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(larguras)); } catch { /* sem storage */ } };

const tipoDa = (t: HTMLTableElement) => [...t.classList].filter(c => c.startsWith('pp-grid--')).sort().join('.') || 'pp-grid';
const chaveDo = (th: HTMLTableCellElement) => `${tipoDa(th.closest('table')!)}:${th.cellIndex}`;

function aplicar(th: HTMLTableCellElement, w: number | undefined) {
  const v = w == null ? '' : `${w}px`;
  th.style.width = v; th.style.minWidth = v; th.style.maxWidth = v;
}

export function useColunasRedimensionaveis(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;

    const preparar = () => {
      raiz.querySelectorAll<HTMLTableCellElement>('table.pp-grid:not(.is-fantasma) thead th').forEach(th => {
        if (th.classList.contains('is-num')) return;
        const k = chaveDo(th);
        if (th.dataset.redim !== k) { th.dataset.redim = k; aplicar(th, larguras[k]); }
        if (th.querySelector(':scope > .pp-redim')) return;
        const alca = document.createElement('span');
        alca.className = 'pp-redim';
        alca.tabIndex = 0;
        alca.setAttribute('role', 'separator');
        alca.setAttribute('aria-orientation', 'vertical');
        alca.setAttribute('aria-label', 'Ajustar a largura da coluna');
        alca.title = 'Arraste para ajustar a largura · duplo clique volta ao padrão';
        th.appendChild(alca);
      });
    };

    const definir = (th: HTMLTableCellElement, w: number) => {
      const k = th.dataset.redim!;
      aplicar(th, Math.max(th.classList.contains('is-nome') ? 140 : MIN, Math.round(w)));
      larguras[k] = Math.round(th.getBoundingClientRect().width); // a coluna não encolhe além do conteúdo
      aplicar(th, larguras[k]);
    };

    const onDown = (e: PointerEvent) => {
      const alca = (e.target as HTMLElement).closest<HTMLElement>('.pp-redim');
      if (!alca || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const th = alca.parentElement as HTMLTableCellElement;
      const x0 = e.clientX, w0 = th.getBoundingClientRect().width;
      document.body.classList.add('pp-redimensionando'); alca.classList.add('is-ativa');
      const mover = (ev: PointerEvent) => definir(th, w0 + ev.clientX - x0);
      const soltar = () => {
        document.body.classList.remove('pp-redimensionando'); alca.classList.remove('is-ativa');
        removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); guardar();
      };
      addEventListener('pointermove', mover); addEventListener('pointerup', soltar);
    };
    const onDbl = (e: MouseEvent) => {
      const alca = (e.target as HTMLElement).closest<HTMLElement>('.pp-redim');
      if (!alca) return;
      const th = alca.parentElement as HTMLTableCellElement;
      delete larguras[th.dataset.redim!]; aplicar(th, undefined); guardar();
    };
    const onKey = (e: KeyboardEvent) => {
      const alca = (e.target as HTMLElement).closest<HTMLElement>('.pp-redim');
      if (!alca || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault(); e.stopPropagation();
      const th = alca.parentElement as HTMLTableCellElement;
      definir(th, th.getBoundingClientRect().width + (e.key === 'ArrowRight' ? 16 : -16)); guardar();
    };
    const parar = (e: Event) => { if ((e.target as HTMLElement).closest?.('.pp-redim')) e.stopPropagation(); };

    // colunas presas à direita: Avaliados fica encostada em Faltas, seja qual for a largura de Faltas
    const ro = new ResizeObserver(ents => ents.forEach(en => {
      const th = en.target as HTMLElement;
      th.closest('table')?.style.setProperty('--pp-faltas-w', `${th.getBoundingClientRect().width}px`);
    }));
    const vigiar = () => raiz.querySelectorAll<HTMLElement>('table.pp-grid thead th.is-faltas').forEach(th => {
      if (th.dataset.vigiada) return; th.dataset.vigiada = '1'; ro.observe(th);
    });

    preparar(); vigiar();
    const obs = new MutationObserver(() => { preparar(); vigiar(); });
    obs.observe(raiz, { childList: true, subtree: true });
    raiz.addEventListener('pointerdown', onDown);
    raiz.addEventListener('dblclick', onDbl);
    raiz.addEventListener('keydown', onKey);
    raiz.addEventListener('click', parar, true);
    return () => {
      obs.disconnect(); ro.disconnect();
      raiz.querySelectorAll<HTMLElement>('th[data-vigiada]').forEach(th => delete th.dataset.vigiada);
      raiz.removeEventListener('pointerdown', onDown);
      raiz.removeEventListener('dblclick', onDbl);
      raiz.removeEventListener('keydown', onKey);
      raiz.removeEventListener('click', parar, true);
    };
  }, [ref]);
}
