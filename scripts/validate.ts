#!/usr/bin/env node
/**
 * npm run validate — checks every data file (schemas and references) without a full build.
 *
 *   npm run validate                 # validate src/content
 *   STRICT=1 npm run validate        # also reject needs_verification: true
 *   node scripts/validate.ts <dir>   # validate another content directory (fixtures)
 *
 * Exit code 1 if any error is found. Warnings never fail.
 */
import { resolve } from 'node:path';
import { loadDataset } from '../src/lib/data/load.ts';
import { validateDataset } from '../src/lib/data/validate.ts';

const strict = ['1', 'true', 'yes'].includes(String(process.env.STRICT ?? '').toLowerCase());
const contentDir = resolve(process.argv[2] ?? 'src/content');

const { errors, warnings, counts } = validateDataset(loadDataset(contentDir), { strict });

const fmt = (i: { file: string; path: string; message: string }) =>
  `  ${i.file}${i.path ? ` › ${i.path}` : ''}: ${i.message}`;

if (warnings.length) {
  console.warn(`\n⚠ ${warnings.length} warning(s):`);
  for (const w of warnings) console.warn(fmt(w));
}

const summary = Object.entries(counts)
  .map(([c, n]) => `${c}: ${n}`)
  .join(', ');

if (errors.length) {
  console.error(`\n✖ ${errors.length} error(s)${strict ? ' [STRICT]' : ''}:`);
  for (const e of errors) console.error(fmt(e));
  console.error(`\nValid entries — ${summary}`);
  process.exit(1);
}

console.log(`\n✔ Data is valid${strict ? ' [STRICT]' : ''} — ${summary}`);
