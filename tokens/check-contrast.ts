import { readFileSync } from 'node:fs';

type Tokens = { [key: string]: Tokens } & { $value?: string };

const tokens: Tokens = JSON.parse(readFileSync(new URL('./tokens.json', import.meta.url), 'utf8'));

const hex = (path: string) => {
  const value = path.split('.').reduce<Tokens | undefined>((o, k) => o?.[k], tokens)?.$value;
  if (!value) throw new Error(`${path} が tokens.json に無い`);
  return value;
};

const luminance = (h: string) => {
  const clean = h.replace('#', '');
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (fg: string, bg: string) => {
  const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (l1 + 0.05) / (l2 + 0.05);
};

const cssName = (path: string) => `--p-${path.replace(/^color\./, 'dark.').replaceAll('.', '-')}`;

const PAIRS: [fg: string, bg: string, need: number, usage: string][] = [
  ['color.paper', 'color.ink', 4.5, '本文テキスト'],
  ['color.paper', 'color.carbon', 4.5, '本文テキスト（カード上）'],
  ['color.paper', 'color.panel', 4.5, '本文テキスト（部品タイル上）'],
  ['color.muted', 'color.ink', 4.5, '二次テキスト'],
  ['color.muted', 'color.carbon', 4.5, '二次テキスト（カード上）'],
  ['color.muted', 'color.panel', 4.5, '二次テキスト（部品タイル上）'],
  ['color.faint', 'color.ink', 4.5, 'システムラベル（11-12px）。テキストは --p-dark-ink 地専用'],
  ['color.faint', 'color.carbon', 3.0, 'faint を carbon 上で非テキスト装飾に使う場合（テキストは muted）'],
  ['color.signature', 'color.ink', 4.5, 'signature をテキスト・一語で使う場合'],
  ['color.signature', 'color.carbon', 4.5, 'signature テキスト（カード上）'],
  ['color.ink', 'color.signature', 4.5, 'AccentCTA（橙地に黒文字）'],
  ['color.signature', 'color.ink', 3.0, 'signature を UI 部品・フォーカスリングで使う場合'],
  ['light.paper', 'light.ink', 4.5, '明るい画面: 本文テキスト'],
  ['light.paper', 'light.carbon', 4.5, '明るい画面: 本文テキスト（カード上）'],
  ['light.paper', 'light.panel', 4.5, '明るい画面: 本文テキスト（部品タイル上）'],
  ['light.muted', 'light.ink', 4.5, '明るい画面: 二次テキスト'],
  ['light.muted', 'light.carbon', 4.5, '明るい画面: 二次テキスト（カード上）'],
  ['light.muted', 'light.panel', 4.5, '明るい画面: 二次テキスト（部品タイル上）'],
  ['light.faint', 'light.ink', 4.5, '明るい画面: システムラベル。テキストは --p-light-ink 地専用'],
  ['light.signature', 'light.ink', 3.0, '明るい画面: フォーカスリング'],
  ['color.paper', 'color.dawn.1', 4.5, '本文テキスト（空の端の上）'],
  ['color.muted', 'color.dawn.1', 4.5, '二次テキスト（空の端の上）'],
  ['light.paper', 'light.dawn.1', 4.5, '明るい画面: 本文テキスト（空の端の上）'],
  ['light.muted', 'light.dawn.1', 4.5, '明るい画面: 二次テキスト（空の端の上）'],
  ...['color', 'light'].flatMap((group) => [1, 2, 3].map((i): [string, string, number, string] => [
    'color.glow.text', `${group}.glow.${i}`, 4.5, `選んだリンクの文字（${group} の色 ${i} の上）`,
  ])),
  ...Array.from({ length: 7 }, (_, i): [string, string, number, string] => [
    `color.spectral.${i + 1}`, 'color.ink', 3.0, `SpectralBar 帯 ${i + 1}（グラフィック 1.4.11）`,
  ]),
];

let failed = 0;
for (const [fg, bg, need, usage] of PAIRS) {
  const r = ratio(hex(fg), hex(bg));
  const ok = r >= need;
  if (!ok) failed++;
  console.log(
    `${ok ? '✓' : '✗'} ${r.toFixed(2).padStart(6)} (要求 ${need}) ${cssName(fg)} on ${cssName(bg)} — ${usage}`,
  );
}

if (failed) {
  console.error(`\n${failed} 件が WCAG 基準を満たしていない`);
  process.exit(1);
}
console.log('\n全ペアが WCAG 2.1 AA を満たす');
