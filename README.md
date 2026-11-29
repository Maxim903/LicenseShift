# LicenseShift

**AI & Software Licensing Tracker** — every licensing change that affects your software and AI spend, dated, sourced and explained for buyers. And what it will cost you.

LicenseShift is a free, public, static website that tracks how major vendors license software and AI, and every dated, sourced change to those models:

- **AI Licensing Tracker** (featured): Copilot, agents, credits, tokens, AI units, AI agent access.
- **AI Cost Simulator** (featured): estimate and compare the cost of an AI rollout (per user, credits, pay-as-you-go).
- **Software Licensing Tracker**: Microsoft, Oracle, SAP, IBM, Broadcom/VMware and more.
- **Software Cost Simulator**: renewals and price increases, metric changes, core-based licensing, harvesting unused licences.

Trackers say **what changes**; simulators say **what it costs**. Both rely on the same sourced data.

> Status: early development (phase 0 — project setup).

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
| `npm run check:links` | Report dead source URLs |
| `npm test` | Run the simulator engine tests |

## Project layout

```
src/
  config.ts            # site name, tagline, author and links
  content/             # YAML data: vendors, offers, changes, glossary, metrics, pricing_rules
  lib/simulator/       # pure, tested calculation engine
  components/          # UI components and Preact islands
  layouts/  pages/
templates/             # YAML templates for new entries
scripts/               # validation, new-change, link checker
```

## Contributing

Spotted an error or a missing change? [Open an issue](https://github.com/Maxim903/LicenseShift/issues/new) with a link to a public source. Pull requests must keep every entry sourced and pass `npm run validate` and `npm test`.

## License

- Code: [MIT](LICENSE)
- Data: [CC BY 4.0](DATA_LICENSE) — please cite *LicenseShift* with a link.

Not legal or procurement advice. Public list prices only. Trademarks belong to their owners.

Maintained by **Maxime DJONDO**.
