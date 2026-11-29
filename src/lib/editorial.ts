/**
 * Editorial content of the trackers (checklists). Plain, neutral English.
 * General guidance only — not legal or procurement advice.
 */

export const AI_CONTRACT_CHECKLIST = [
  {
    title: 'Unit definition',
    detail: 'Which events consume a credit, token, action or assist, at what rate, and whether the vendor can change the rate during the term.',
  },
  {
    title: 'Overage',
    detail: 'The price of consumption above the commitment, any pay-as-you-go premium, and whether overage is billed automatically.',
  },
  {
    title: 'Expiry of prepaid units',
    detail: 'Whether unused credits expire at the end of a month or year, and whether rollover can be negotiated.',
  },
  {
    title: 'Fungibility',
    detail: 'Whether a pool of units can be used across products, agents, regions and subsidiaries, or is locked to one service.',
  },
  {
    title: 'Consumption reporting',
    detail: 'Granularity of usage reports (by user, agent, feature), export or API access, and alerts before thresholds are reached.',
  },
  {
    title: 'Caps and controls',
    detail: 'Monthly or per-user consumption caps, and whether reaching a cap stops usage or triggers billing.',
  },
  {
    title: 'Price protection',
    detail: 'Caps on price increases at renewal and protection against rate card changes during the term.',
  },
  {
    title: 'Data use and training',
    detail: 'Commitments that prompts and outputs are not used to train models, data retention periods and data residency.',
  },
  {
    title: 'IP and indemnification',
    detail: 'Ownership of generated output and the scope of the vendor’s IP indemnity for AI-generated content.',
  },
  {
    title: 'Agent access',
    detail: 'How AI agents and non-human accounts are licensed, and the terms for third-party agents that access the platform.',
  },
] as const;

export const RENEWAL_CHECKLIST = [
  {
    title: 'Price changes since the last term',
    detail: 'Compare current list prices with the prices in your contract, product by product.',
  },
  {
    title: 'Usage against entitlements',
    detail: 'Identify shelfware and inactive users before committing to the same quantities.',
  },
  {
    title: 'Metric changes',
    detail: 'Check whether the renewal moves you to a new metric (per core, per employee, subscription) and model the impact.',
  },
  {
    title: 'Price caps and indexation',
    detail: 'Negotiate a cap on increases for multi-year terms and check any automatic indexation clause.',
  },
  {
    title: 'Bundles',
    detail: 'Check whether a new bundle includes features you already pay for elsewhere or do not need.',
  },
  {
    title: 'Audit clause',
    detail: 'Notice period, frequency, scope, who performs the audit and who bears the cost if a gap is found.',
  },
  {
    title: 'Virtualization and cloud rights',
    detail: 'Licence mobility, bring-your-own-licence and virtualization rules, and whether they depend on maintenance.',
  },
  {
    title: 'Support lifecycle',
    detail: 'End-of-sale and end-of-support dates for the versions you run, and the cost of extended support.',
  },
  {
    title: 'Term and flexibility',
    detail: 'Rights to reduce quantities, swap products or terminate, and the notice needed to avoid automatic renewal.',
  },
  {
    title: 'Indirect access and non-human users',
    detail: 'How users of connected systems, bots and service accounts are counted under the contract.',
  },
] as const;
