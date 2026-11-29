#!/usr/bin/env node
/**
 * npm run new:change — creates a pre-filled change file from templates/change.yaml.
 *
 * Interactive:      npm run new:change
 * Non-interactive:  npm run new:change -- --vendor microsoft --title "…" --effective 2026-12-01 \
 *                     --track ai --type billing-model-change --severity high \
 *                     [--announced 2026-09-25] [--source https://…] [--slug short-slug]
 *
 * The file is created with needs_verification: true. Fill in summary, buyer_impact,
 * offers and sources, then run `npm run validate`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { CHANGE_TYPES, SEVERITIES, TRACKS } from '../src/lib/data/enums.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const VENDORS_DIR = join(ROOT, 'src/content/vendors');
const CHANGES_DIR = join(ROOT, 'src/content/changes');
const TEMPLATE = join(ROOT, 'templates/change.yaml');

const { values: args } = parseArgs({
  options: {
    vendor: { type: 'string' },
    title: { type: 'string' },
    effective: { type: 'string' },
    announced: { type: 'string' },
    track: { type: 'string' },
    type: { type: 'string' },
    severity: { type: 'string' },
    source: { type: 'string' },
    slug: { type: 'string' },
  },
});

const vendors = existsSync(VENDORS_DIR)
  ? readdirSync(VENDORS_DIR)
      .filter((f) => /\.ya?ml$/.test(f))
      .map((f) => f.replace(/\.ya?ml$/, ''))
      .sort()
  : [];

const isDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

const fields = [
  {
    key: 'vendor',
    question: `Vendor id (${vendors.join(', ') || 'no vendor yet'})`,
    check: (v) => vendors.includes(v) || `unknown vendor "${v}" — create src/content/vendors/${v}.yaml first`,
  },
  { key: 'title', question: 'Title (English, neutral)', check: (v) => v.trim().length > 0 || 'title is required' },
  { key: 'effective', question: 'Effective date (YYYY-MM-DD)', check: (v) => isDate(v) || 'expected a valid YYYY-MM-DD date' },
  {
    key: 'announced',
    question: 'Announcement date (YYYY-MM-DD, empty if unknown)',
    optional: true,
    check: (v) => v === '' || isDate(v) || 'expected a valid YYYY-MM-DD date or empty',
  },
  { key: 'track', question: `Track (${TRACKS.join(' | ')})`, check: (v) => TRACKS.includes(v) || `expected one of ${TRACKS.join(', ')}` },
  { key: 'type', question: `Type (${CHANGE_TYPES.join(' | ')})`, check: (v) => CHANGE_TYPES.includes(v) || 'unknown type' },
  { key: 'severity', question: `Severity (${SEVERITIES.join(' | ')})`, check: (v) => SEVERITIES.includes(v) || 'unknown severity' },
  {
    key: 'source',
    question: 'Main source URL (https://…, empty to fill in later)',
    optional: true,
    check: (v) => v === '' || /^https:\/\/\S+$/.test(v) || 'source must start with https://',
  },
];

const interactive = process.stdin.isTTY;
const rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null;
const answers = {};

try {
  for (const f of fields) {
    let value = args[f.key];
    for (;;) {
      if (value === undefined) {
        if (!rl) {
          if (f.optional) { value = ''; break; }
          throw new Error(`missing --${f.key} (non-interactive mode)`);
        }
        value = (await rl.question(`${f.question}: `)).trim();
      }
      const ok = f.check(value);
      if (ok === true) break;
      if (!rl) throw new Error(`--${f.key}: ${ok}`);
      console.log(`  ✖ ${ok}`);
      value = undefined;
    }
    answers[f.key] = value;
  }
} catch (e) {
  console.error(`✖ ${e.message}`);
  process.exit(1);
} finally {
  rl?.close();
}

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const vendorWords = new Set(answers.vendor.split('-'));
const STOP = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'and', 'in', 'on', 'with', 'from', 'by', 'its', 'new']);
const slug =
  (args.slug && slugify(args.slug)) ||
  slugify(answers.title)
    .split('-')
    .filter((w) => w && !vendorWords.has(w) && !STOP.has(w))
    .slice(0, 6)
    .join('-') ||
  'change';

const id = `${answers.effective}-${answers.vendor}-${slug}`;
const path = join(CHANGES_DIR, `${id}.yaml`);
if (existsSync(path)) {
  console.error(`✖ ${path} already exists — not overwriting.`);
  process.exit(1);
}

const yamlString = (s) => JSON.stringify(s); // JSON strings are valid YAML scalars
const today = new Date().toISOString().slice(0, 10);
const content = readFileSync(TEMPLATE, 'utf8')
  .replace(/^(#.*\n)+/, '') // drop the template header comments
  .replace('__ID__', id)
  .replace('__TITLE__', yamlString(answers.title))
  .replace('__VENDOR__', answers.vendor)
  .replace('__TRACK__', answers.track)
  .replace('__TYPE__', answers.type)
  .replace('__SEVERITY__', answers.severity)
  .replace('__ANNOUNCED_ON__', answers.announced || 'null')
  .replace('__EFFECTIVE_ON__', answers.effective)
  .replace('sources:\n  - __SOURCE__', answers.source ? `sources:\n  - ${answers.source}` : 'sources: [] # TODO: add at least one https:// source')
  .replace('__TODAY__', today);

writeFileSync(path, content);
console.log(`✔ Created src/content/changes/${id}.yaml (needs_verification: true)`);
console.log('  Next: fill in summary, buyer_impact, offers and sources, then run `npm run validate`.');
if (answers.type === 'new-metric') console.log('  Type is new-metric: metric_change (from / to) is required.');
