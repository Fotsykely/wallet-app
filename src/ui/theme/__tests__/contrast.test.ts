import { accentColors, darkColors, lightColors, type ColorToken } from '../tokens';

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const textColors: ColorToken[] = [
  'text',
  'textMuted',
  'primary',
  'income',
  'expense',
  'warning',
  'locked',
];
const backgrounds: ColorToken[] = ['background', 'surface'];

describe.each([
  ['dark', darkColors],
  ['light', lightColors],
])('%s theme contrast (WCAG AA, 4.5:1)', (_name, colors) => {
  it.each(textColors.flatMap((fg) => backgrounds.map((bg) => [fg, bg] as const)))(
    '%s on %s',
    (foreground, background) => {
      expect(contrast(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('onPrimary on primary', () => {
    expect(contrast(colors.onPrimary, colors.primary)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('envelope colors (icons, 3:1)', () => {
  it.each(Object.entries(accentColors))('%s', (_name, { dark, light }) => {
    expect(contrast(dark, darkColors.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(light, lightColors.surface)).toBeGreaterThanOrEqual(3);
  });
});
