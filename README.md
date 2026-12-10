# LicenseShift

**AI & Software Licensing Tracker** — every licensing change that affects your software and AI spend, dated, sourced and explained for buyers. And what it will cost you.

LicenseShift is a free, public, static website that tracks how major vendors license software and AI, and every dated, sourced change to those models:

- **AI Licensing Tracker** (featured): Copilot, agents, credits, tokens, AI units, AI agent access.
- **AI Cost Simulator** (featured): estimate and compare the cost of an AI rollout (per user, credits, pay-as-you-go).
- **Software Licensing Tracker**: Microsoft, Oracle, SAP, IBM, Broadcom/VMware and more.
- **Software Cost Simulator**: renewals and price increases, metric changes, core-based licensing, harvesting unused licences.

Trackers say **what changes**; simulators say **what it costs**. Both rely on the same sourced data.

> Status: v1 ready for launch — trackers, simulators, open data, search and feeds. Example entries are marked `needs_verification: true` until verified.

## Principles

1. Every fact has a public source (`https://`), preferably the vendor's official page.
2. Nothing is invented: unconfirmed values stay `null` with `needs_verification: true`.
3. Every entry is dated (effective date, announcement date when known, last verification).
4. Neutral tone: describe the change, then explain the buyer impact.
5. Public information only: no real contracts, negotiated prices or customer names.
6. No vendor logos.
7. Open data under CC BY 4.0.

## Tech stack

[Astro](https://astro.build) (static site) · YAML content collections validated with Zod · Tailwind CSS · Preact islands · Pagefind search · Vitest for the calculation engine · GitHub Pages.

No backend, no database, no cookies, no third-party tracking. Simulator inputs never leave your browser.

## Getting started

Requires Node.js 22.12 or later.

```bash
npm install
npm run dev
```

| Command | Effect |
|---|---|
| `npm run dev` | Local dev server |
| `npm run build` | Production build and Pagefind search index |
| `npm run validate` | Validate all data (schemas and references) |
| `STRICT=1 npm run build` | Build that rejects unverified entries (used in CI on `main`) |
| `npm run new:change` | Create a change file from the template |
| `npm run check:links` | Report dead source URLs (behind an HTTPS proxy: `NODE_USE_ENV_PROXY=1 npm run check:links`) |
| `npm test` | Run the unit tests (data validation, simulator engine) |
| `npm run typecheck` | TypeScript type check |

## Data model

All data lives in YAML files under `src/content/`, one file per entry, validated by Zod schemas (`src/lib/data/schemas.ts`):

| Collection | One file per | Template |
|---|---|---|
| `vendors/` | vendor | `templates/vendor.yaml` |
| `metrics/` | licensing metric (the unit a right of use is counted and billed by) | `templates/metric.yaml` |
| `offers/` | tracked offer or product, with public list prices attached to a metric | `templates/offer.yaml` |
| `changes/` | dated licensing change (`YYYY-MM-DD-vendor-slug.yaml`) | `templates/change.yaml` |
| `posts/` | blog article in Markdown, with sources and links to tracker entries | — |
| `glossary/` | contractual or licensing notion | `templates/glossary.yaml` |
| `pricing_rules/` | set of sourced default values for a simulator | `templates/pricing_rule.yaml` |

`npm run validate` (also run before every build) rejects, among others: an entry without an `https://` source, a reference to an unknown id, a `new-metric` change without `metric_change`, a price without metric, currency, date or source, an invalid date, a leftover `TODO`, and — with `STRICT=1` — any entry still marked `needs_verification: true`.

## Project layout

```
src/
  config.ts            # site name, tagline, author and links
  content.config.ts    # Astro content collections (schemas from lib/data)
  content/             # YAML data: vendors, offers, changes, glossary, metrics, pricing_rules
  lib/data/            # schemas, controlled lists and dataset validation
  lib/simulator/       # pure, tested calculation engine
  components/          # UI components and Preact islands
  layouts/  pages/
templates/             # YAML templates for new entries
scripts/               # validation, new-change, link checker
```

## Deployment

The site is static (`dist/`) and can be hosted on Vercel or GitHub Pages.

**Vercel.** Import the repository as a new project; `vercel.json` sets the build. Vercel is detected at build time, so the site is served from the root of the project's production domain with no extra setting. Production builds (`main`) run with `STRICT=1`; preview builds of other branches do not, so a `veille/*` branch can be reviewed before it is merged.

**GitHub Pages.** `.github/workflows/deploy.yml` runs on every push and pull request (`npm test`, `npm run typecheck`, `npm run build` with data validation). On `main` the build runs with `STRICT=1` (entries with `needs_verification: true` fail it), then the site is published to `https://<user>.github.io/LicenseShift/`. One-time setup: **Settings → Pages → Source: GitHub Actions**.

For a custom domain on either host, set `SITE_URL` (e.g. `https://example.com`) and `BASE_PATH=/`.

`.github/workflows/links.yml` checks every source URL weekly and reports dead links without failing.

Feeds: `/rss.xml` (all changes), `/rss-ai.xml` (AI only) and `/blog/rss.xml` (blog). Open data: `/data/*.json`.

## Contributing

Spotted an error or a missing change? [Open an issue](https://github.com/Maxim903/LicenseShift/issues/new) with a link to a public source. Pull requests must keep every entry sourced and pass `npm run validate` and `npm test`.

## License

- Code: [MIT](LICENSE)
- Data: [CC BY 4.0](DATA_LICENSE) — please cite *LicenseShift* with a link.

Not legal or procurement advice. Public list prices only. Trademarks belong to their owners.

Maintained by **Maxime DJONDO**.
