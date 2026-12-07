import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icon, type IconName } from './Icon';

/* ------------------------------------------------------------ hooks */
export function useClickOutside(refs: RefObject<HTMLElement | null>[], onOutside: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const h = (e: MouseEvent) => {
      if (refs.every(r => r.current && !r.current.contains(e.target as Node))) onOutside();
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [active, onOutside, refs]);
}

/* ------------------------------------------------------------ Button */
type ButtonProps = {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  icon?: IconName;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
};
export function Button({ variant = 'primary', size = 'md', icon, children, className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`pp-btn pp-btn--${variant} pp-btn--${size} ${className ?? ''}`} {...rest}>
      {icon && <Icon name={icon} size={14} />}
      <span>{children}</span>
    </button>
  );
}

/* -------------------------------------------------------- IconButton
   Variantes vistas no Figma:
   - solid   : botão "Trocar" (fundo brand-500, ícone branco)
   - soft    : notificação / mais opções (círculo brand-75)
   - toggle  : par de visões da agenda (quadrado, ativo em brand-75)
   - mini    : ação da linha de status (18px, borda brand-500)        */
type IconButtonProps = {
  icon: IconName;
  label: string;
  variant?: 'solid' | 'soft' | 'toggle' | 'mini' | 'plain';
  shape?: 'square' | 'round';
  pressed?: boolean;
  badge?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  iconSize?: number;
  className?: string;
  disabled?: boolean;
};
export function IconButton({ icon, label, variant = 'soft', shape = 'square', pressed, badge, onClick, iconSize, className, disabled }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`pp-iconbtn pp-iconbtn--${variant} pp-iconbtn--${shape} ${className ?? ''}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} size={iconSize ?? (variant === 'mini' ? 10 : 14)} />
      {badge && <span className="pp-iconbtn__badge" aria-hidden />}
    </button>
  );
}

/* --------------------------------------------------------- TextField */
type TextFieldProps = {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  rows?: number;
  hint?: string;
  disabled?: boolean;
};
export function TextField({ label, placeholder = 'Escreva...', value, onChange, multiline, rows = 3, hint, disabled }: TextFieldProps) {
  const id = useId();
  return (
    <div className="pp-field">
      {label && <label className="pp-field__label" htmlFor={id}>{label}</label>}
      {multiline ? (
        <textarea id={id} className="pp-field__control pp-field__control--area" rows={rows} placeholder={placeholder} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} />
      ) : (
        <input id={id} className="pp-field__control" placeholder={placeholder} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} />
      )}
      {hint && <span className="pp-field__hint">{hint}</span>}
    </div>
  );
}

/* ------------------------------------------------------- SearchField */
export function SearchField({ value, onChange, placeholder = 'Filtrar...', label = 'Filtrar', size = 'md' }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string; size?: 'md' | 'sm' }) {
  return (
    <div className={`pp-search ${size === 'sm' ? 'pp-search--sm' : ''}`}>
      <input className="pp-search__input" aria-label={label} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
      {value ? (
        <button type="button" className="pp-search__clear" aria-label="Limpar filtro" onClick={() => onChange('')}>×</button>
      ) : (
        <Icon name="search" size={14} className="pp-search__icon" />
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Switch */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="pp-switch">
      <input type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className="pp-switch__track" aria-hidden><span className="pp-switch__thumb" /></span>
      <span className="pp-switch__label">{label}</span>
    </label>
  );
}

/* ------------------------------------------------------------ Radio
   [derivado] Bolinha branca com borda neutra; marcado = miolo verde.
   Hover: borda brand-500 e fundo brand-75.                          */
export function RadioGroup<T extends string>({ value, onChange, options, label, disabled }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; disabled?: boolean }) {
  const nome = useId();
  return (
    <div className="pp-radios" role="radiogroup" aria-label={label}>
      {options.map(o => (
        <label key={o.value} className={`pp-radio ${disabled ? 'is-disabled' : ''}`}>
          <input type="radio" name={nome} checked={value === o.value} disabled={disabled} onChange={() => onChange(o.value)} />
          <span className="pp-radio__dot" aria-hidden />
          <span className="pp-radio__label">{o.label}</span>
        </label>
      ))}
    </div>
  );
}

/* ------------------------------------------------------- Segmented */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; tone?: 'ok' | 'danger' }[]; label: string }) {
  return (
    <div className="pp-seg" role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value}
          className={`pp-seg__opt ${value === o.value ? `is-on pp-seg__opt--${o.tone ?? 'ok'}` : ''}`}
          onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ Select
   Select do Figma: 34px, borda neutral-250, raio 4, chevron brand-600.
   `accent` adiciona o filete lima à esquerda (selects de contexto).   */
export type SelectOption = { value: string; label: string; hint?: string; group?: string; badge?: string }; // badge: caixinha antes do texto (ex.: N1)
type SelectProps = {
  value: string | undefined;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder: string;
  icon?: IconName;
  accent?: boolean;
  disabled?: boolean;
  label: string;
  width?: number | string;
  emptyText?: string;
  /** abre a lista para cima (ex.: perto do rodapé de uma modal) */
  up?: boolean;
};
export function Select({ value, onChange, options, placeholder, icon, accent, disabled, label, width, emptyText = 'Nenhuma opção', up }: SelectProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const listId = useId();
  const refs = useMemo(() => [btn, pop], []);
  useClickOutside(refs, () => setOpen(false), open);
  const selected = options.find(o => o.value === value);
  const searchable = options.length > 6;
  const filtered = options.filter(o => !q || o.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => { if (open) { setQ(''); setActive(Math.max(0, options.findIndex(o => o.value === value))); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // abrindo para cima: a lista para 15px antes do topo da área visível (corpo da modal ou janela)
  // perto do rodapé da área visível: se a lista não couber embaixo e houver mais espaço em cima, abre para cima sozinha
  const [virou, setVirou] = useState(false);
  const paraCima = up || virou;
  const AREA = '.pp-modal__body, .pp-drawer__body, .pp-content';
  useLayoutEffect(() => {
    if (!open) { setVirou(false); return; }
    if (up || !btn.current || !pop.current) return;
    const area = btn.current.closest(AREA)?.getBoundingClientRect();
    const fundo = Math.min(area ? area.bottom : window.innerHeight, window.innerHeight);
    const topo = Math.max(area ? area.top : 0, 0);
    const b = btn.current.getBoundingClientRect(), alt = pop.current.getBoundingClientRect().height;
    if (b.bottom + 6 + alt > fundo - 8 && b.top - topo > fundo - b.bottom) setVirou(true);
  }, [open, up]);
  const [alturaMax, setAlturaMax] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!open || !paraCima || !btn.current) return;
    const area = btn.current.closest(AREA);
    const topo = area ? Math.max(0, area.getBoundingClientRect().top) : 0;
    setAlturaMax(Math.max(120, btn.current.getBoundingClientRect().top - topo - 6 - 15));
  }, [open, paraCima]);

  const choose = (o: SelectOption) => { onChange(o.value); setOpen(false); btn.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btn.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(filtered.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (filtered[active]) choose(filtered[active]); }
  };

  let lastGroup: string | undefined;
  return (
    <div className={`pp-select ${paraCima ? 'pp-select--up' : ''} ${accent ? 'pp-select--accent' : ''} ${selected?.badge ? 'has-badge' : ''} ${open ? 'is-open' : ''}`} style={{ width }} onKeyDown={onKey}>
      <button ref={btn} type="button" className="pp-select__trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={`${label}: ${selected?.label ?? placeholder}`} onClick={() => setOpen(o => !o)}>
        {icon && <Icon name={icon} size={15} className="pp-select__icon" />}
        {selected?.badge && <span className="pp-select__badge">{selected.badge}</span>}
        <span className={`pp-select__value ${selected ? '' : 'is-placeholder'}`}>{selected?.label ?? placeholder}</span>
        <Icon name="chevron-down" size={9} className="pp-select__chevron" />
      </button>
      {open && (
        <div ref={pop} className="pp-select__pop" role="presentation" style={paraCima && alturaMax ? { maxHeight: alturaMax } : undefined}>
          {searchable && (
            <input autoFocus className="pp-select__search" placeholder="Buscar..." value={q} onChange={e => { setQ(e.target.value); setActive(0); }} aria-label={`Buscar em ${label}`} />
          )}
          <ul id={listId} role="listbox" aria-label={label} className="pp-select__list">
            {filtered.length === 0 && <li className="pp-select__empty">{emptyText}</li>}
            {filtered.map((o, i) => {
              const header = o.group && o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              return (
                <li key={o.value} role="none">
                  {header && <div className="pp-select__group">{header}</div>}
                  <div role="option" aria-selected={o.value === value} className={`pp-select__opt ${i === active ? 'is-active' : ''} ${o.value === value ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActive(i)} onClick={() => choose(o)}>
                    <span>{o.badge && <span className="pp-select__badge">{o.badge}</span>}{o.label}</span>
                    {o.hint && <small>{o.hint}</small>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
