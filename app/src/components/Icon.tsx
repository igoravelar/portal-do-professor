import { iconData, type IconName } from '../lib/icons';

type Props = { name: IconName; size?: number; className?: string; title?: string };

/** Ícones vetoriais extraídos do Figma. Herdam a cor via `currentColor`.
 *  `size` define a maior dimensão; a proporção original é mantida. */
export function Icon({ name, size, className, title }: Props) {
  const { viewBox, body } = iconData[name];
  const [, , w, h] = viewBox.split(' ').map(Number);
  const scale = size ? size / Math.max(w, h) : 1;
  return (
    <svg
      className={['pp-icon', className].filter(Boolean).join(' ')}
      viewBox={viewBox}
      width={+(w * scale).toFixed(2)}
      height={+(h * scale).toFixed(2)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
}

export type { IconName };
