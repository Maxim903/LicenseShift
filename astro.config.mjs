// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages project site: https://maxim903.github.io/LicenseShift/
// Override with SITE_URL / BASE_PATH (e.g. for a custom domain: BASE_PATH=/).
const site = process.env.SITE_URL ?? 'https://maxim903.github.io';
const base = process.env.BASE_PATH ?? '/LicenseShift';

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
