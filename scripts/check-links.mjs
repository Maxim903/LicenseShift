#!/usr/bin/env node
/**
 * npm run check:links — checks that every source URL in src/content still answers.
 *
 * Collects every https URL found in the data (sources, price sources, counting rule
 * sources, pricing rule parameter sources), then requests each one once.
 *
 * Results:
 *   ok          2xx/3xx
 *   dead        404, 410 or host not found        → must be fixed
 *   unreachable 401/403/429/5xx or timeout        → often bot protection; check by hand
 *
 * Never fails the build (exit code 0), as required by SPEC §7.
 * Behind an HTTPS proxy, run with NODE_USE_ENV_PROXY=1 (Node ≥ 22.21).
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const CONTENT = join(ROOT, 'src/content');
const TIMEOUT_MS = 20_000;
const CONCURRENCY = 4;
const UA = 'Mozilla/5.0 (compatible; LicenseShift link checker; +https://github.com/Maxim903/LicenseShift)';

/** Every https URL in the YAML files, with the files that cite it. */
function collectUrls() {
  const urls = new Map();
  for (const dir of readdirSync(CONTENT)) {
    const path = join(CONTENT, dir);
    if (!existsSync(path) || dir.startsWith('.')) continue;
    let files;
    try { files = readdirSync(path); } catch { continue; }
    for (const f of files.filter((f) => /\.ya?ml$/.test(f))) {
      const text = readFileSync(join(path, f), 'utf8');
      for (const m of text.matchAll(/https:\/\/[^\s'"<>)\]]+/g)) {
        const url = m[0].replace(/[.,;]+$/, '');
        if (!urls.has(url)) urls.set(url, new Set());
        urls.get(url).add(`${dir}/${f}`);
      }
    }
  }
  return urls;
}

async function check(url) {
  const attempt = async (method) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { method, redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'text/html,application/pdf,*/*' } });
      await res.body?.cancel();
      return { status: res.status };
    } catch (e) {
      const code = e?.cause?.code ?? e?.name ?? 'ERROR';
      return { error: code };
    } finally {
      clearTimeout(timer);
    }
  };
  let r = await attempt('HEAD');
  if (r.error || r.status >= 400) r = await attempt('GET'); // some servers reject HEAD
  if (r.status && r.status < 400) return { kind: 'ok', detail: r.status };
  if (r.status === 404 || r.status === 410) return { kind: 'dead', detail: r.status };
  if (r.error === 'ENOTFOUND') return { kind: 'dead', detail: 'host not found' };
  return { kind: 'unreachable', detail: r.status ?? r.error };
}

const urls = collectUrls();
const list = [...urls.keys()].sort();
const results = new Map();
let i = 0;
async function worker() {
  while (i < list.length) {
    const url = list[i++];
    results.set(url, await check(url));
  }
}
console.log(`Checking ${list.length} source URLs…`);
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const by = (kind) => list.filter((u) => results.get(u).kind === kind);
const print = (title, items) => {
  if (!items.length) return;
  console.log(`\n${title} (${items.length}):`);
  for (const u of items) console.log(`  [${results.get(u).detail}] ${u}\n      cited in: ${[...urls.get(u)].join(', ')}`);
};
print('✖ Dead sources — fix these', by('dead'));
print('⚠ Unreachable (bot protection, rate limit or timeout) — check in a browser', by('unreachable'));
console.log(`\n✔ ${by('ok').length} ok · ${by('dead').length} dead · ${by('unreachable').length} unreachable`);
process.exit(0);
