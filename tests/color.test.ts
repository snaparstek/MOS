import { describe, expect, it } from 'vitest';
import { contrast, mainColors, readable } from '../src/color';
import { accentVars } from '../src/brand';

const px = (hex: string, n: number, a = 255) => Array.from({ length: n }, () => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(a)).flat();

describe('the color taken from a logo', () => {
  it('is the ink of the logo, not its white background or its soft edges', () => {
    expect(mainColors([...px('#FFFFFF', 9000), ...px('#29BDEF', 600), ...px('#A9E5F9', 200), ...px('#B8BCC8', 100)])).toEqual(['#29BDEF']);
  });
  it('gives each main color once, strongest first', () => {
    expect(mainColors([...px('#1B3A8A', 5000), ...px('#F2B705', 900), ...px('#1B3A8A', 100)])).toEqual(['#1B3A8A', '#F2B705']);
  });
  it('falls back to the dark ink of a black logo, and ignores see-through parts', () => {
    expect(mainColors([...px('#FFFFFF', 1000), ...px('#111111', 200), ...px('#FF0000', 500, 0)])).toEqual(['#111111']);
    expect(mainColors(px('#FFFFFF', 100))).toEqual([]);
  });
});

describe('the main color in use', () => {
  it('keeps text readable whatever color is chosen', () => {
    for (const c of ['#29BDEF', '#F2B705', '#FFFFFF', '#4A0F2B', '#0B7285', '#FF69B4', '#000000']) {
      const v = accentVars(c) as Record<string, string>;
      expect(v['--accent']).toBe(c);
      expect(contrast(v['--on-accent'], c)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['--accent-text'], '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    }
    expect(readable('#4A0F2B')).toBe('#4A0F2B');
  });
});
