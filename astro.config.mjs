// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages project site: https://maxim903.github.io/LicenseShift/
// Override with SITE_URL / BASE_PATH (e.g. for a custom domain: BASE_PATH=/).
const site = process.env.SITE_URL ?? 'https://maxim903.github.io';
const base = process.env.BASE_PATH ?? '/LicenseShift';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  integrations: [preact(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
