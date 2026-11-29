/**
 * Reads every YAML file of every content collection from disk.
 * Uses the same YAML options as Astro's loader (`yaml` package, core schema,
 * timestamps parsed as dates) so `npm run validate` and the build agree.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative, basename, extname } from 'node:path';
import { parseDocument } from 'yaml';
import { COLLECTIONS } from './enums.ts';
import { emptyDataset, type RawDataset } from './validate.ts';

export function parseYaml(source: string): unknown {
  const doc = parseDocument(source, { customTags: ['timestamp'], merge: true, schema: 'core' });
  if (doc.errors.length > 0) throw doc.errors[0];
  return doc.contents === null ? undefined : doc.toJS();
}

/** @param contentDir path to `src/content` */
export function loadDataset(contentDir: string, cwd = process.cwd()): RawDataset {
  const dataset = emptyDataset();
  for (const collection of COLLECTIONS) {
    const dir = join(contentDir, collection);
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir)
      .filter((f) => /\.ya?ml$/.test(f))
      .sort();
    for (const name of files) {
      const path = join(dir, name);
      const entry = {
        file: relative(cwd, path),
        basename: basename(name, extname(name)),
        data: undefined as unknown,
        parseError: undefined as string | undefined,
      };
      try {
        entry.data = parseYaml(readFileSync(path, 'utf8'));
      } catch (e) {
        entry.parseError = e instanceof Error ? e.message : String(e);
      }
      dataset[collection].push(entry);
    }
  }
  return dataset;
}
