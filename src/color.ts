// Color arithmetic for the Mosed's main color: reading it from a logo, and keeping text readable on it.

type RGB = [number, number, number];

export const isHex = (c: string) => /^#[0-9a-fA-F]{6}$/.test(c);
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (rgb: number[]) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast between two colors, from 1 (none) to 21. Text needs 4.5. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The same color, darkened only as far as it takes to be read on white. */
export function readable(hex: string, target = 4.6) {
  if (contrast(hex, '#FFFFFF') >= target) return hex;
  const rgb = toRgb(hex).map((v) => v / 255);
  const max = Math.max(...rgb), min = Math.min(...rgb), light = (max + min) / 2, d = max - min;
  const sat = d ? d / (1 - Math.abs(2 * light - 1)) : 0;
  for (let l = light; l > 0; l -= 0.01) {
    const chroma = (1 - Math.abs(2 * l - 1)) * sat, low = l - chroma / 2;
    const c = toHex(rgb.map((v) => (low + (d ? ((v - min) / d) * chroma : 0)) * 255));
    if (contrast(c, '#FFFFFF') >= target) return c;
  }
  return '#15181E';
}

const hue = ([r, g, b]: RGB) => {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return (h * 60 + 360) % 360;
};
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** The one to three main colors of a picture, strongest first. White, gray and see-through parts do not count. */
export function mainColors(data: Uint8ClampedArray | number[]): string[] {
  let vivid: Array<{ rgb: RGB; h: number; chroma: number }> = [];
  const dark: RGB[] = [];
  let seen = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    seen++;
    const rgb: RGB = [data[i], data[i + 1], data[i + 2]];
    const max = Math.max(...rgb), chroma = max - Math.min(...rgb);
    if (chroma >= 36) vivid.push({ rgb, h: hue(rgb), chroma });
    else if (max < 90) dark.push(rgb);
  }
  const mean = (list: RGB[]) => toHex([0, 1, 2].map((k) => list.reduce((s, c) => s + c[k], 0) / list.length));
  const out: string[] = [];
  let strongest = 0;
  while (vivid.length && out.length < 3) {
    const bins = new Array(36).fill(0);
    for (const p of vivid) bins[Math.floor(p.h / 10) % 36] += p.chroma;
    const near = bins.map((v, i) => v + bins[(i + 1) % 36] + bins[(i + 35) % 36]);
    const peak = near.indexOf(Math.max(...near)) * 10 + 5;
    const group = vivid.filter((p) => apart(p.h, peak) <= 20);
    const weight = group.reduce((s, p) => s + p.chroma, 0);
    strongest ||= weight;
    if (group.length < seen * 0.004 || weight < strongest * 0.12) break;
    // Soft edges blend into the background, so the color is read from the purest part of the group.
    const cut = group.map((p) => p.chroma).sort((a, b) => b - a)[Math.floor(group.length * 0.25)];
    out.push(mean(group.filter((p) => p.chroma >= cut).map((p) => p.rgb)));
    vivid = vivid.filter((p) => apart(p.h, peak) > 30);
  }
  if (!out.length && dark.length > seen * 0.01) out.push(mean(dark));
  return out;
}
