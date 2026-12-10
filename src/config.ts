/**
 * Site-wide settings editable by the author.
 * Change the name, tagline and links here; nothing else needs to be touched.
 */

export const SITE = {
  name: 'LicenseShift',
  tagline: 'AI & Software Licensing Tracker',
  promise:
    'Every licensing change that affects your software and AI spend — dated, sourced, explained for buyers. And what it will cost you.',
  description:
    'LicenseShift tracks licensing and pricing changes from major software and AI vendors, with dated public sources, buyer impact and cost simulators.',
  locale: 'en-US',
  /** Default currency for simulators. Users enter their own prices; no conversion is applied. */
  defaultCurrency: 'USD',
  currencies: ['USD', 'EUR'] as const,
} as const;

export const AUTHOR = {
  name: 'Maxime DJONDO',
  role: 'Software Contract Manager',
  bio: 'Software Contract Manager. I follow how vendors license software and AI, and what it means for the people who buy it.',
  /** Initials shown in the author badge; set `photo` to a file in public/ to show a portrait instead. */
  initials: 'MD',
  photo: 'maxime-djondo.jpg',
  /** Leave empty strings to hide a link. */
  linkedin: 'https://www.linkedin.com/in/maxime-djondo-55a670221/',
  website: 'https://maximedjondo.com/',
} as const;

export const LINKS = {
  repository: 'https://github.com/Maxim903/LicenseShift',
  /** Where readers report an error in the data. */
  reportIssue: 'https://github.com/Maxim903/LicenseShift/issues/new',
  /** External newsletter (LinkedIn newsletter, Substack…). Empty string hides the subscribe link. */
  newsletter: '',
} as const;

export const DISCLAIMER =
  'Not legal or procurement advice. Public list prices only. Trademarks belong to their owners.';

export const SIMULATOR_DISCLAIMER =
  'Indicative estimate based on public list prices and your assumptions. Not a quote. Verify with your vendor or reseller.';

export const DATA_LICENSE = {
  name: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
} as const;

/** Main navigation, in display order (SPEC §5.1). Paths are relative to the site base. */
export const NAV = [
  { label: 'AI Licensing', href: 'ai', accent: 'ai' },
  {
    label: 'Simulators',
    href: 'simulators',
    children: [
      { label: 'AI Cost Simulator', href: 'simulators/ai', accent: 'ai' },
      { label: 'Software Cost Simulator', href: 'simulators/software', accent: 'software' },
      { label: 'How the simulators work', href: 'simulators/methodology' },
    ],
  },
  { label: 'Software Licensing', href: 'software', accent: 'software' },
  { label: 'Metrics', href: 'metrics' },
  { label: 'Blog', href: 'blog' },
  {
    label: 'Resources',
    href: 'glossary',
    children: [
      { label: 'Price history', href: 'prices' },
      { label: 'Timeline', href: 'timeline' },
      { label: 'Glossary', href: 'glossary' },
      { label: 'Vendors', href: 'vendors' },
      { label: 'Open data', href: 'data' },
    ],
  },
  { label: 'About', href: 'about' },
] as const;
