/**
 * Astro content collections. Schemas are defined once in src/lib/data/schemas.ts
 * and shared with `npm run validate` (which also checks cross-references and STRICT mode).
 *
 * Note: Astro 5+ expects this file at src/content.config.ts (SPEC §7 mentions
 * src/content/config.ts, the pre-Astro-5 location).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  changeSchema,
  glossarySchema,
  metricSchema,
  offerSchema,
  postSchema,
  pricingRuleSchema,
  vendorSchema,
} from './lib/data/schemas.ts';

const yamlIn = (dir: string) => glob({ pattern: '**/*.{yaml,yml}', base: `./src/content/${dir}` });

// One explicit definition per collection keeps each collection's type precise.
export const collections = {
  vendors: defineCollection({ loader: yamlIn('vendors'), schema: vendorSchema }),
  metrics: defineCollection({ loader: yamlIn('metrics'), schema: metricSchema }),
  offers: defineCollection({ loader: yamlIn('offers'), schema: offerSchema }),
  changes: defineCollection({ loader: yamlIn('changes'), schema: changeSchema }),
  glossary: defineCollection({ loader: yamlIn('glossary'), schema: glossarySchema }),
  pricing_rules: defineCollection({ loader: yamlIn('pricing_rules'), schema: pricingRuleSchema }),
  posts: defineCollection({ loader: glob({ pattern: '**/*.md', base: './src/content/posts' }), schema: postSchema }),
};
