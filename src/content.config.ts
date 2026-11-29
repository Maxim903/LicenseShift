/**
 * Astro content collections. Schemas are defined once in src/lib/data/schemas.ts
 * and shared with `npm run validate` (which also checks cross-references and STRICT mode).
 *
 * Note: Astro 5+ expects this file at src/content.config.ts (SPEC §7 mentions
 * src/content/config.ts, the pre-Astro-5 location).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { SCHEMAS } from './lib/data/schemas.ts';
import type { CollectionName } from './lib/data/enums.ts';

const collection = (name: CollectionName) =>
  defineCollection({
    loader: glob({ pattern: '**/*.{yaml,yml}', base: `./src/content/${name}` }),
    schema: SCHEMAS[name],
  });

export const collections = {
  vendors: collection('vendors'),
  metrics: collection('metrics'),
  offers: collection('offers'),
  changes: collection('changes'),
  glossary: collection('glossary'),
  pricing_rules: collection('pricing_rules'),
};
