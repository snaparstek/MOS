import type { CSSProperties } from 'react';
import { contrast, isHex, readable } from './color';

/** The MOS colors. A Mosed that has not set its own main color gets these. */
export const MOS_COLOR = '#4A0F2B';
const MOS_TINT = '#FBE6EC';
const MOS_BLUSH = '#FFB8C9';

/** The main color and the shades made from it, set together so that a preview shows them all.
 *  Buttons are filled with the color exactly as chosen. Where it is used for text, a light color is darkened until it can be read. */
export function accentVars(color: string): CSSProperties {
  if (!isHex(color)) return {};
  const mos = color.toUpperCase() === MOS_COLOR;
  const text = readable(color);
  return {
    '--accent': color,
    '--on-accent': contrast(color, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#15181E',
    '--accent-text': text,
    '--accent-dark': `color-mix(in srgb, ${text} 78%, black)`,
    '--accent-tint': mos ? MOS_TINT : `color-mix(in srgb, ${color} 10%, white)`,
    '--accent-tag': mos ? MOS_BLUSH : `color-mix(in srgb, ${color} 22%, white)`,
  } as CSSProperties;
}

/** The MOS mark: a blush tile with an M that ends in a tick. */
export function MosMark({ size = 40 }: { size?: number }) {
  return (
    <svg role="img" aria-label="MOS" width={size} height={size} viewBox="0 0 64 64" style={{ flex: 'none', display: 'block' }}>
      <rect width="64" height="64" rx="15" fill={MOS_BLUSH} />
      <polyline points="16,46 16,24 29,39 49,17" fill="none" stroke={MOS_COLOR} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** The Mosed's own logo, or the MOS mark until it has one. */
export function Logo({ src, size = 40 }: { src?: string; size?: number }) {
  return src ? <img src={src} alt="" style={{ width: size, height: size, borderRadius: 8, objectFit: 'contain', flex: 'none' }} /> : <MosMark size={size} />;
}
