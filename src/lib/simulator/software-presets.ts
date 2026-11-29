/**
 * Presets for the Software Cost Simulator (SPEC §5.10.3). Prices and counting rules are read from
 * src/content/pricing_rules (with source and date); volumes are illustrative assumptions.
 * The few conversions needed (monthly → yearly price, picking a price band) live here so that
 * the UI does no calculation.
 */
import type { FieldDefault } from './ai-vendors.ts';
import type { PricingParameter } from './common.ts';
import type { RenewalInputs } from './software/renewal.ts';
import type { MetricChangeInputs, PerpetualVsSubscriptionInputs } from './software/metric-change.ts';
import type { CoreInputs } from './software/cores.ts';
import type { HarvestingInputs } from './software/harvesting.ts';

export type SoftwareModule = 'renewal' | 'metric-change' | 'cores' | 'harvesting';
export type Defs = Partial<Record<string, FieldDefault>>;

export interface MetricModuleInput {
  mode: 'metric' | 'perpetual';
  change: MetricChangeInputs;
  perpetual: PerpetualVsSubscriptionInputs;
}

export interface SoftwarePreset<T> {
  id: string;
  label: string;
  description: string;
  /** Offers (src/content/offers) this preset applies to; used to pre-fill from a change page. */
  offers: string[];
  input: T;
  defs: Defs;
}

export interface SoftwarePresets {
  renewal: SoftwarePreset<RenewalInputs>[];
  'metric-change': SoftwarePreset<MetricModuleInput>[];
  cores: SoftwarePreset<CoreInputs>[];
  harvesting: SoftwarePreset<HarvestingInputs>[];
}

type Rules = Map<string, PricingParameter[]>;

/** Field default taken as is from a pricing_rules parameter. */
export function fromParam(p: PricingParameter): FieldDefault {
  return { value: p.value, label: p.label, unit: p.unit, source: p.source, as_of: p.as_of, note: p.note ?? null };
}

/** Yearly price from a monthly list price (× 12), keeping source and date. */
export function yearlyFromMonthly(p: PricingParameter): FieldDefault {
  return {
    ...fromParam(p),
    value: p.value === null ? null : p.value * 12,
    unit: p.unit ? p.unit.replace(/per month/i, 'per year') : null,
    note: p.value === null ? (p.note ?? null) : 'Monthly list price × 12.',
  };
}

/**
 * Picks the parameter whose key ends with "_<min>_<max>" and whose range contains `quantity`
 * (e.g. price_per_employee_month_3000_9999). Returns null when no band matches.
 */
export function bandParam(params: PricingParameter[], prefix: string, quantity: number): PricingParameter | null {
  for (const p of params) {
    const m = p.key.match(new RegExp(`^${prefix}_(\\d+)_(\\d+)$`));
    if (m && quantity >= Number(m[1]) && quantity <= Number(m[2])) return p;
  }
  return null;
}

const NOT_PUBLIC = (note: string): FieldDefault => ({ value: null, label: null, unit: null, source: null, as_of: null, note });

function param(rules: Rules, rule: string, key: string): PricingParameter {
  const p = rules.get(rule)?.find((x) => x.key === key);
  if (!p) throw new Error(`pricing_rules "${rule}" has no parameter "${key}"`);
  return p;
}

export function buildSoftwarePresets(rules: Rules): SoftwarePresets {
  const e3Now = yearlyFromMonthly(param(rules, 'microsoft-365-e3', 'current_price_per_user_month'));
  const e3New = yearlyFromMonthly(param(rules, 'microsoft-365-e3', 'new_price_per_user_month'));
  const e5 = yearlyFromMonthly(param(rules, 'microsoft-365-e5', 'price_per_user_month'));
  const javaEmployees = 3000;
  const javaBand = bandParam(rules.get('oracle-java-se-universal-subscription') ?? [], 'price_per_employee_month', javaEmployees);
  if (!javaBand) throw new Error('No Java SE price band for the preset employee count');
  const java = yearlyFromMonthly(javaBand);
  const oraLic = fromParam(param(rules, 'oracle-database-enterprise-edition', 'processor_licence'));
  const oraSupport = fromParam(param(rules, 'oracle-database-enterprise-edition', 'processor_support_per_year'));
  const oraSub = fromParam(param(rules, 'oracle-database-enterprise-edition', 'subscription_per_processor_year'));
  const ws = (k: string) => fromParam(param(rules, 'windows-server-2025', k));
  const sql = (k: string) => fromParam(param(rules, 'sql-server-2022', k));

  const wsBase = (price: FieldDefault, vmsPerHostLicence: FieldDefault | null): SoftwarePreset<CoreInputs>['input'] => ({
    hosts: 2, processorsPerHost: 2, coresPerProcessor: 8, vmsPerHost: 6, vcpusPerVm: 4,
    rules: {
      minCoresPerProcessor: ws('min_cores_per_processor').value,
      minCoresPerServer: ws('min_cores_per_server').value,
      packSize: ws('core_pack_size').value,
      pricePerPack: price.value,
      coreFactor: null,
      minCoresPerVm: null,
      vmsPerHostLicence: vmsPerHostLicence?.value ?? null,
    },
    options: ['host'],
  });
  const wsDefs = (price: FieldDefault, vms: FieldDefault | null): Defs => ({
    minCoresPerProcessor: ws('min_cores_per_processor'),
    minCoresPerServer: ws('min_cores_per_server'),
    packSize: ws('core_pack_size'),
    pricePerPack: price,
    minCoresPerVm: NOT_PUBLIC('Windows Server is licensed on the physical cores of the host.'),
    ...(vms ? { vmsPerHostLicence: vms } : {}),
  });

  return {
    renewal: [
      {
        id: 'm365-e3', label: 'Microsoft 365 E3 renewal after the July 2026 increase',
        offers: ['microsoft-365-e3', 'microsoft-365-e5', 'microsoft-365-business-standard'],
        description: '1,000 users, list prices before and after July 1, 2026, 5% fewer users, 3 years, 3% indexation, 2% cap.',
        input: {
          quantity: 1000, currentUnitPrice: e3Now.value, increase: { type: 'newPrice', value: e3New.value },
          volumeChange: -0.05, discount: 0, termYears: 3, annualIndexation: 0.03, increaseCap: 0.02,
        },
        defs: { currentUnitPrice: e3Now, newUnitPrice: e3New },
      },
      {
        id: 'generic-8pct', label: 'Any renewal with a price increase (enter your price)',
        offers: [],
        description: '500 licences, example increase of 8% (or the increase announced in the change), 1-year term. Enter your current unit price.',
        input: {
          quantity: 500, currentUnitPrice: null, increase: { type: 'percent', value: 0.08 },
          volumeChange: 0, discount: 0, termYears: 1, annualIndexation: 0, increaseCap: null,
        },
        defs: { currentUnitPrice: NOT_PUBLIC('Enter the unit price per year from your current contract.') },
      },
    ],
    'metric-change': [
      {
        id: 'java-employee', label: 'Oracle Java: from users to employee count',
        offers: ['oracle-java-se-universal-subscription'],
        description: `500 Java users today vs ${javaEmployees.toLocaleString('en-US')} employees under the Java SE Universal Subscription.`,
        input: {
          mode: 'metric',
          change: {
            before: { metric: 'named-user', quantity: 500, unitPrice: null },
            after: { metric: 'oracle-java-employee', quantity: javaEmployees, unitPrice: java.value },
          },
          perpetual: { licenceCost: null, annualMaintenance: null, maintenanceIncrease: 0, annualSubscription: null, subscriptionIncrease: 0, horizonYears: 10 },
        },
        defs: { beforeUnitPrice: NOT_PUBLIC('Enter your current price per user per year.'), afterUnitPrice: java },
      },
      {
        id: 'oracle-perpetual-subscription', label: 'Oracle Database: perpetual + support vs subscription (1 Processor)',
        offers: ['oracle-database-enterprise-edition', 'oracle-database-standard-edition-2'],
        description: 'One Processor licence with annual support, compared with a subscription price from your quote, over 10 years.',
        input: {
          mode: 'perpetual',
          change: { before: { quantity: 1, unitPrice: null }, after: { quantity: 1, unitPrice: null } },
          perpetual: {
            licenceCost: oraLic.value, annualMaintenance: oraSupport.value, maintenanceIncrease: 0,
            annualSubscription: oraSub.value, subscriptionIncrease: 0, horizonYears: 10,
          },
        },
        defs: { licenceCost: oraLic, annualMaintenance: oraSupport, annualSubscription: oraSub },
      },
      {
        id: 'metric-generic', label: 'Any change of licensing metric (enter your figures)',
        offers: [],
        description: 'Quantities and prices on the current and the new metric, from your contract and quote.',
        input: {
          mode: 'metric',
          change: { before: { metric: null, quantity: 0, unitPrice: null }, after: { metric: null, quantity: 0, unitPrice: null } },
          perpetual: { licenceCost: null, annualMaintenance: null, maintenanceIncrease: 0, annualSubscription: null, subscriptionIncrease: 0, horizonYears: 10 },
        },
        defs: {
          beforeUnitPrice: NOT_PUBLIC('Enter the current price per unit per year.'),
          afterUnitPrice: NOT_PUBLIC('Enter the new price per unit per year from your quote.'),
        },
      },
      {
        id: 'perpetual-generic', label: 'Any move from perpetual licences to subscription (enter your figures)',
        offers: [],
        description: 'Licence cost (0 if already owned), annual maintenance and the subscription price from your quote.',
        input: {
          mode: 'perpetual',
          change: { before: { quantity: 0, unitPrice: null }, after: { quantity: 0, unitPrice: null } },
          perpetual: { licenceCost: 0, annualMaintenance: null, maintenanceIncrease: 0, annualSubscription: null, subscriptionIncrease: 0, horizonYears: 10 },
        },
        defs: {
          annualMaintenance: NOT_PUBLIC('Enter your current annual maintenance.'),
          annualSubscription: NOT_PUBLIC('Enter the annual subscription price from your quote.'),
        },
      },
    ],
    cores: [
      {
        id: 'ws-standard', label: 'Windows Server 2025 Standard, 2 hosts with 6 VMs each',
        offers: ['windows-server-2025'],
        description: '2 hosts × 2 processors × 8 cores; Standard covers 2 VMs per fully licensed host.',
        input: wsBase(ws('standard_price_per_16_cores'), ws('standard_vms_per_licensed_server')),
        defs: wsDefs(ws('standard_price_per_16_cores'), ws('standard_vms_per_licensed_server')),
      },
      {
        id: 'ws-datacenter', label: 'Windows Server 2025 Datacenter, same hosts',
        offers: ['windows-server-2025'],
        description: 'Same 2 hosts; Datacenter allows unlimited VMs on a fully licensed host.',
        input: wsBase(ws('datacenter_price_per_16_cores'), null),
        defs: wsDefs(ws('datacenter_price_per_16_cores'), null),
      },
      {
        id: 'sql-enterprise', label: 'SQL Server 2022 Enterprise: license hosts or VMs?',
        offers: ['sql-server-2022'],
        description: '2 hosts × 2 processors × 12 cores, 5 VMs of 4 vCPUs per host.',
        input: {
          hosts: 2, processorsPerHost: 2, coresPerProcessor: 12, vmsPerHost: 5, vcpusPerVm: 4,
          rules: {
            minCoresPerProcessor: sql('min_cores_per_processor').value, minCoresPerServer: 0,
            packSize: sql('core_pack_size').value, pricePerPack: sql('enterprise_price_per_2_cores').value,
            coreFactor: null, minCoresPerVm: sql('min_cores_per_vm').value, vmsPerHostLicence: null,
          },
          options: ['host', 'vm'],
        },
        defs: {
          minCoresPerProcessor: sql('min_cores_per_processor'),
          minCoresPerServer: NOT_PUBLIC('SQL Server has no per-server minimum; 0 is used.'),
          packSize: sql('core_pack_size'),
          pricePerPack: sql('enterprise_price_per_2_cores'),
          minCoresPerVm: sql('min_cores_per_vm'),
        },
      },
    ],
    harvesting: [
      {
        id: 'm365-e5', label: 'Microsoft 365 E5: reclaim unused and inactive licences',
        offers: ['microsoft-365-e5'],
        description: '1,200 licences owned, 1,100 assigned, 10% inactive for 90 days, 80% recoverable.',
        input: {
          owned: 1200, assigned: 1100, inactive: { type: 'percent', value: 0.1 }, inactiveThresholdDays: 90,
          unitPrice: e5.value, recoverableShare: 0.8, reassignmentDelayMonths: 1, annualPriceIncrease: 0,
        },
        defs: { unitPrice: e5 },
      },
    ],
  };
}
