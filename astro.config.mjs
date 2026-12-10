// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Where the site is served:
// - Vercel (detected automatically): at the root of the project's production domain.
// - GitHub Pages project site: https://maxim903.github.io/LicenseShift/
// SITE_URL / BASE_PATH override both (e.g. for a custom domain: SITE_URL=https://example.com BASE_PATH=/).
const env = process.env;
const onVercel = Boolean(env.VERCEL);
const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
const site = env.SITE_URL || (onVercel && vercelHost ? `https://${vercelHost}` : 'https://maxim903.github.io');
const base = env.BASE_PATH || (onVercel ? '/' : '/LicenseShift');

/**
 * Blog posts link to site pages with root-relative URLs ("/changes/…").
 * This rehype plugin prefixes them with the base path so links work on any host.
 */
function prefixBaseLinks() {
  const prefix = base.replace(/\/$/, '');
  /** @param {any} node */
  const visit = (node) => {
    if (node.type === 'element' && node.tagName === 'a') {
      const h = node.properties?.href;
      if (typeof h === 'string' && h.startsWith('/') && !h.startsWith('//') && prefix && !h.startsWith(`${prefix}/`)) {
        node.properties.href = `${prefix}${h}`;
      }
    }
    for (const child of node.children ?? []) visit(child);
  };
  return (/** @type {any} */ tree) => visit(tree);
}

export default defineConfig({
  markdown: { rehypePlugins: [prefixBaseLinks] },
  site,
  base,
  trailingSlash: 'ignore',
  integrations: [preact(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
