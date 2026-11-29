/**
 * Example scenarios for the AI Cost Simulator (SPEC §5.10.1 "Préréglages").
 * They contain usage assumptions only (users, adoption, volumes); prices always come from the
 * selected vendor's pricing_rules. Values are illustrative and editable.
 */
import type { AiInputs, UsageProfile } from './ai.ts';

export const DEFAULT_PROFILES: UsageProfile[] = [
  { id: 'light', label: 'Light', share: 0.5, actionsPerMonth: 10 },
  { id: 'medium', label: 'Medium', share: 0.3, actionsPerMonth: 40 },
  { id: 'heavy', label: 'Intensive', share: 0.2, actionsPerMonth: 100, heavy: true },
];

/** Inputs that do not depend on the vendor. */
export type ScenarioInputs = Omit<AiInputs, 'unitPrice' | 'pricePerUserMonth' | 'unitsPerAction' | 'models' | 'creditsExpire'>;

export const DEFAULT_SCENARIO: ScenarioInputs = {
  eligibleUsers: 1000,
  adoptionRate: 0.3,
  ramp: { type: 'immediate' },
  profiles: DEFAULT_PROFILES,
  agents: { count: 0, runsPerMonth: 0, actionsPerRun: 0 },
  discount: 0,
  paygMarkup: 0,
  prepaidUnitsPerYear: null,
  monthlyCap: null,
  durationMonths: 12,
  annualPriceIncrease: 0,
};

export interface AiPreset {
  id: string;
  label: string;
  description: string;
  vendor: string;
  scenario: Partial<ScenarioInputs>;
}

export const AI_PRESETS: AiPreset[] = [
  {
    id: 'm365-midsize', vendor: 'microsoft-365-copilot',
    label: 'Mid-size company, 2,000 users, 30% Copilot adoption',
    description: '2,000 eligible users, 30% adoption reached over 6 months, 3 years.',
    scenario: { eligibleUsers: 2000, adoptionRate: 0.3, ramp: { type: 'linear', months: 6 }, durationMonths: 36 },
  },
  {
    id: 'm365-pilot', vendor: 'microsoft-365-copilot',
    label: 'Copilot pilot, 200 users, 3-month ramp',
    description: '200 users all licensed by the end of month 3, 12 months.',
    scenario: { eligibleUsers: 200, adoptionRate: 1, ramp: { type: 'linear', months: 3 }, durationMonths: 12 },
  },
  {
    id: 'agentforce-service', vendor: 'salesforce-agentforce',
    label: 'Customer service: 3 Agentforce agents and 200 employees',
    description: '3 agents × 4,000 runs × 3 actions per month, 200 employees using AI, prepaid pool of 400,000 actions.',
    scenario: {
      eligibleUsers: 200, adoptionRate: 1, ramp: { type: 'immediate' },
      agents: { count: 3, runsPerMonth: 4000, actionsPerRun: 3 }, prepaidUnitsPerYear: 400_000, durationMonths: 12,
    },
  },
  {
    id: 'servicenow-itsm', vendor: 'servicenow',
    label: 'IT service desk on ServiceNow (enter your assist price)',
    description: '500 agents, 60% using Now Assist, plus 2 automated agents. Assist values are not public.',
    scenario: {
      eligibleUsers: 500, adoptionRate: 0.6, ramp: { type: 'steps', steps: [{ fromMonth: 1, share: 0.5 }, { fromMonth: 4, share: 1 }] },
      agents: { count: 2, runsPerMonth: 1500, actionsPerRun: 4 }, durationMonths: 24,
    },
  },
];
