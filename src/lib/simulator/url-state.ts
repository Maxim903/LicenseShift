/**
 * Shareable scenarios: the full simulator state is encoded in the URL (SPEC §5.10.1).
 *
 * Format: "v1." + base64url(deflate-raw(JSON)). Uses the standard CompressionStream API
 * (browsers and Node ≥ 18), so nothing leaves the browser and no dependency is needed.
 */

const PREFIX = 'v1.';

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Encodes any JSON-serialisable state into a compact URL-safe string. */
export async function encodeState(state: unknown): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(state));
  return PREFIX + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

/** Decodes a string produced by encodeState. Returns null if it is invalid or from another version. */
export async function decodeState<T = unknown>(encoded: string | null | undefined): Promise<T | null> {
  if (!encoded || !encoded.startsWith(PREFIX)) return null;
  try {
    const bytes = await pipe(fromBase64Url(encoded.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}
