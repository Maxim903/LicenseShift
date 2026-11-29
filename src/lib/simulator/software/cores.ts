/**
 * Core-based licensing (SPEC §5.10.3, module 3). Pure functions.
 *
 * Homogeneous hosts: H hosts × P processors × C cores, with V virtual machines per host of
 * N vCPUs each. Rules come from pricing_rules / metrics (null = not confirmed → user input).
 *
 * Option A — license the whole host:
 *   cores per processor = max(C, min per processor)
 *   cores per host      = max(P × cores per processor, min per server)
 *   licences per host   = ceil(cores per host × core factor)          (core factor defaults to 1)
 *   packs per host      = ceil(licences / pack size) × ceil(V / VMs per host licence)
 *                         (the last factor applies when one host licence only covers a limited
 *                          number of VMs, e.g. 2 for Windows Server Standard; null = unlimited)
 * Option B — license each VM:
 *   licences per VM = max(N, min per VM); packs per VM = ceil(licences per VM / pack size)
 * Cost = packs × price per pack. The cheapest computed option is reported.
 */
import { missingKeys, n, type Maybe, type Result } from '../common.ts';

export interface CoreRules {
  minCoresPerProcessor: Maybe;
  minCoresPerServer: Maybe;
  packSize: Maybe;
  pricePerPack: Maybe;
  /** Optional core factor (Oracle); null or undefined = 1. */
  coreFactor?: number | null;
  /** Minimum licences per VM; null = per-VM licensing not available or not confirmed. */
  minCoresPerVm: Maybe;
  /** VMs covered by one fully licensed host; null = unlimited. */
  vmsPerHostLicence: number | null;
}

export interface CoreInputs {
  hosts: number;
  processorsPerHost: number;
  coresPerProcessor: number;
  vmsPerHost: number;
  vcpusPerVm: number;
  rules: CoreRules;
  /** Which options to compute. */
  options: ('host' | 'vm')[];
}

export interface CoreOption {
  licences: number;
  packs: number;
  cost: number;
}

export interface CoreResult {
  host?: Result<CoreOption & { licencesPerHost: number; packsPerHost: number }>;
  vm?: Result<CoreOption & { licencesPerVm: number; packsPerVm: number }>;
  cheapest: 'host' | 'vm' | null;
}

const ceilSafe = (x: number) => Math.ceil(x - 1e-9);

export function hostOption(input: CoreInputs): NonNullable<CoreResult['host']> {
  const r = input.rules;
  const missing = missingKeys({
    minCoresPerProcessor: r.minCoresPerProcessor,
    minCoresPerServer: r.minCoresPerServer,
    packSize: r.packSize,
    pricePerPack: r.pricePerPack,
  });
  if (missing.length) return { status: 'missing', missing };
  const factor = r.coreFactor ?? 1;
  const coresPerProc = Math.max(input.coresPerProcessor, n(r.minCoresPerProcessor));
  const coresPerHost = Math.max(input.processorsPerHost * coresPerProc, n(r.minCoresPerServer));
  const licencesPerHost = ceilSafe(coresPerHost * factor);
  const vmMultiplier = r.vmsPerHostLicence ? Math.max(1, Math.ceil(input.vmsPerHost / r.vmsPerHostLicence)) : 1;
  const packsPerHost = Math.ceil(licencesPerHost / n(r.packSize)) * vmMultiplier;
  const packs = input.hosts * packsPerHost;
  return {
    status: 'ok',
    licencesPerHost: licencesPerHost * vmMultiplier,
    packsPerHost,
    licences: input.hosts * licencesPerHost * vmMultiplier,
    packs,
    cost: packs * n(r.pricePerPack),
  };
}

export function vmOption(input: CoreInputs): NonNullable<CoreResult['vm']> {
  const r = input.rules;
  const missing = missingKeys({ minCoresPerVm: r.minCoresPerVm, packSize: r.packSize, pricePerPack: r.pricePerPack });
  if (missing.length) return { status: 'missing', missing };
  const licencesPerVm = Math.max(input.vcpusPerVm, n(r.minCoresPerVm));
  const packsPerVm = Math.ceil(licencesPerVm / n(r.packSize));
  const vms = input.hosts * input.vmsPerHost;
  return {
    status: 'ok',
    licencesPerVm,
    packsPerVm,
    licences: vms * licencesPerVm,
    packs: vms * packsPerVm,
    cost: vms * packsPerVm * n(r.pricePerPack),
  };
}

export function simulateCores(input: CoreInputs): CoreResult {
  const result: CoreResult = { cheapest: null };
  if (input.options.includes('host')) result.host = hostOption(input);
  if (input.options.includes('vm')) result.vm = vmOption(input);
  const candidates = (['host', 'vm'] as const).flatMap((k) => {
    const o = result[k];
    return o && o.status === 'ok' ? [[k, o.cost] as const] : [];
  });
  if (candidates.length) result.cheapest = candidates.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  return result;
}
