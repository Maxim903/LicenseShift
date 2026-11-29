/**
 * "Simulate the impact" links on change pages (SPEC §5.10.4): picks the right simulator and
 * preset for a change of type price-increase, new-metric or billing-model-change.
 * Matching uses the offers the change affects; generic presets are the fallback.
 */
import type { SoftwareModule } from './software-presets.ts';

export const SIMULATABLE_TYPES = ['price-increase', 'new-metric', 'billing-model-change'] as const;

export interface ChangeLike {
  track: 'ai' | 'software';
  type: string;
  offers: string[];
  /** Single price change stated by the vendor (fraction), if any. */
  price_change_pct?: number | null;
}

export interface AiVendorRef {
  id: string;
  offer: string | null;
}

export interface SoftwarePresetRef {
  module: SoftwareModule;
  id: string;
  offers: string[];
}

export interface SimulationLink {
  /** Path relative to the site base, e.g. "simulators/ai?vendor=…". */
  path: string;
  simulator: 'ai' | 'software';
  presetId: string | null;
}

const FALLBACK: Record<string, { module: SoftwareModule; preset: string }> = {
  'price-increase': { module: 'renewal', preset: 'generic-8pct' },
  'new-metric': { module: 'metric-change', preset: 'metric-generic' },
  'billing-model-change': { module: 'metric-change', preset: 'perpetual-generic' },
};

export function simulationForChange(change: ChangeLike, ai: AiVendorRef[], software: SoftwarePresetRef[]): SimulationLink | null {
  if (!(SIMULATABLE_TYPES as readonly string[]).includes(change.type)) return null;
  if (change.track === 'ai') {
    const vendor = ai.find((v) => v.offer && change.offers.includes(v.offer));
    const id = vendor?.id ?? 'custom';
    return { path: `simulators/ai?vendor=${encodeURIComponent(id)}`, simulator: 'ai', presetId: id };
  }
  const fallback = FALLBACK[change.type];
  const preset =
    software.find((p) => p.module === fallback.module && p.offers.some((o) => change.offers.includes(o))) ??
    software.find((p) => p.module === fallback.module && p.id === fallback.preset);
  const presetId = preset?.id ?? null;
  const params = new URLSearchParams();
  if (presetId) params.set('preset', presetId);
  // A stated increase only overrides the generic preset (vendor presets already hold sourced prices).
  if (change.type === 'price-increase' && change.price_change_pct != null && presetId === fallback.preset) {
    params.set('increase', String(change.price_change_pct));
  }
  const query = params.toString();
  return {
    path: `simulators/software${query ? `?${query}` : ''}#${fallback.module}`,
    simulator: 'software',
    presetId,
  };
}
