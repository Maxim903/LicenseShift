/**
 * OpenGraph images (1200×630 PNG) generated at build time with satori + resvg.
 * No vendor logos: text only.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const font = (weight: 400 | 700) =>
  readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`));

let fonts: { name: string; data: Buffer; weight: 400 | 700; style: 'normal' }[] | undefined;

type Node = { type: string; props: Record<string, unknown> & { children?: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

export interface OgCard {
  eyebrow: string;
  title: string;
  meta: string;
  accent: 'ai' | 'software' | 'neutral';
  badge?: string;
}

const ACCENTS = { ai: '#3252a0', software: '#475569', neutral: '#334155' } as const;

export async function ogSvg(card: OgCard, siteName: string, tagline: string): Promise<string> {
  fonts ??= [
    { name: 'Inter', data: font(400), weight: 400, style: 'normal' },
    { name: 'Inter', data: font(700), weight: 700, style: 'normal' },
  ];
  const accent = ACCENTS[card.accent];
  const title = card.title.length > 120 ? `${card.title.slice(0, 117)}…` : card.title;
  const tree = h(
    'div',
    // satori sizes boxes content-box: inner size = 1200×630 minus padding (64) and top border (16).
    { width: 1200 - 128, height: 630 - 128 - 16, display: 'flex', flexDirection: 'column', padding: 64, background: '#ffffff', borderTop: `16px solid ${accent}`, fontFamily: 'Inter' },
    [
      h('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
        h('div', { fontSize: 26, fontWeight: 700, color: accent, textTransform: 'uppercase', letterSpacing: 2 }, card.eyebrow),
        ...(card.badge ? [h('div', { fontSize: 22, fontWeight: 700, color: '#991b1b', background: '#fee2e2', borderRadius: 999, padding: '6px 18px' }, card.badge)] : []),
      ]),
      h('div', { display: 'flex', flexGrow: 1, alignItems: 'center', fontSize: title.length > 70 ? 54 : 64, fontWeight: 700, color: '#0f172a', lineHeight: 1.15 }, title),
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        h('div', { fontSize: 28, color: '#334155' }, card.meta),
        h('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }, [
          h('div', { fontSize: 30, fontWeight: 700, color: '#0f172a' }, siteName),
          h('div', { fontSize: 20, color: '#64748b' }, tagline),
        ]),
      ]),
    ],
  );
  return satori(tree as never, { width: 1200, height: 630, fonts });
}

export async function renderOg(card: OgCard, siteName: string, tagline: string): Promise<Buffer> {
  const svg = await ogSvg(card, siteName, tagline);
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
