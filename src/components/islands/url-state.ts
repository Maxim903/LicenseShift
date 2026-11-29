/**
 * Filters reflected in the URL query string (e.g. `?track=ai&vendor=microsoft`),
 * so a filtered view can be shared. Uses history.replaceState: no page reload,
 * no extra history entries.
 */
import { useEffect, useState } from 'preact/hooks';

export type Params = Record<string, string>;

export function readParams(keys: readonly string[]): Params {
  const out: Params = {};
  if (typeof window === 'undefined') return out;
  const sp = new URLSearchParams(window.location.search);
  for (const k of keys) {
    const v = sp.get(k);
    if (v) out[k] = v;
  }
  return out;
}

export function writeParams(keys: readonly string[], values: Params): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  for (const k of keys) {
    if (values[k]) url.searchParams.set(k, values[k]);
    else url.searchParams.delete(k);
  }
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

/**
 * State synchronised with the URL. The first render (server and hydration) uses
 * empty filters so the full list is in the static HTML; URL values apply on mount.
 */
export function useUrlParams(keys: readonly string[]) {
  const [params, setParams] = useState<Params>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setParams(readParams(keys));
    setReady(true);
    const onPop = () => setParams(readParams(keys));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (ready) writeParams(keys, params);
  }, [params, ready]);

  const set = (key: string, value: string) => setParams((p) => ({ ...p, [key]: value }));
  const reset = () => setParams({});
  return { params, set, reset };
}
