// Client tripwire: compares the fingerprint the CLI reports for itself with the fingerprint of the same
// version as published on npm. A modified CLI can lie about its own hash, and anyone can call the API
// directly, so this only catches casual tampering and enforces a minimum version. It is not a security
// boundary: the evidence checks in trust.ts are what make inflated numbers detectable.
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

export const PACKAGE = 'agentusage-cli';
/** The package's first name. Versions up to 0.5.0 exist only there, and auto-sync copies of them still report in. */
export const LEGACY_PACKAGE = '@piash.tanjin/agent-usage';
/** Files that make up the client. Must match `clientHash` in cli/bin.js. */
export const CLIENT_FILES = ['autosync.js', 'bin.js', 'collect.js'];

/** sha256 over each file's name and contents, in a fixed order. */
export function clientHash(files: Record<string, string | Buffer>): string {
  const h = createHash('sha256');
  for (const name of CLIENT_FILES) h.update(name).update('\0').update(files[name] ?? '').update('\0');
  return h.digest('hex');
}

/** Minimal ustar reader: returns files under `package/` as name → contents. */
export function untar(tar: Buffer): Record<string, Buffer> {
  const out: Record<string, Buffer> = {};
  for (let off = 0; off + 512 <= tar.length;) {
    const header = tar.subarray(off, off + 512);
    if (header.every((b) => b === 0)) break;
    const str = (a: number, b: number) => header.subarray(a, b).toString('utf8').replace(/\0.*$/s, '');
    const size = parseInt(str(124, 136).trim() || '0', 8);
    const type = str(156, 157);
    const name = [str(345, 500), str(0, 100)].filter(Boolean).join('/');
    const data = tar.subarray(off + 512, off + 512 + size);
    if ((type === '0' || type === '') && name.startsWith('package/')) out[name.slice('package/'.length)] = Buffer.from(data);
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

const cache = new Map<string, string | null>();
/** Hash of a published version, or null if that version isn't on npm. Cached per process. */
export async function publishedHash(version: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  if (cache.has(version)) return cache.get(version)!;
  for (const pkg of [PACKAGE, LEGACY_PACKAGE]) {
    const meta = await fetchFn(`https://registry.npmjs.org/${pkg.replace('/', '%2f')}/${encodeURIComponent(version)}`, { signal: AbortSignal.timeout(10000) });
    if (meta.status === 404) continue;
    if (!meta.ok) throw new Error(`npm registry returned ${meta.status}`);
    const { dist } = (await meta.json()) as { dist: { tarball: string; integrity: string } };
    const tgz = Buffer.from(await (await fetchFn(dist.tarball, { signal: AbortSignal.timeout(20000) })).arrayBuffer());
    const [algo, b64] = dist.integrity.split('-');
    if (createHash(algo).update(tgz).digest('base64') !== b64) throw new Error('npm tarball failed its integrity check');
    const hash = clientHash(untar(gunzipSync(tgz)));
    cache.set(version, hash);
    return hash;
  }
  cache.set(version, null);
  return null;
}

/** Numeric x.y.z comparison; non-numeric parts compare as 0. */
export function versionLess(a: string, b: string): boolean {
  const pa = a.split('.').map((x) => parseInt(x) || 0), pb = b.split('.').map((x) => parseInt(x) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0);
  return false;
}

export type ClientCheck = { version: string | null; status: 'ok' | 'modified' | 'unpublished' | 'missing' | 'unchecked' };

/** Reads `x-agentusage-client: <version>+<sha256>` and compares it with npm. Never throws. */
export async function checkClient(header: string | null, fetchFn: typeof fetch = fetch): Promise<ClientCheck> {
  const m = header?.match(/^(\d+\.\d+\.\d+)\+([0-9a-f]{64})$/);
  if (!m) return { version: null, status: 'missing' };
  try {
    const expected = await publishedHash(m[1], fetchFn);
    if (expected === null) return { version: m[1], status: 'unpublished' };
    return { version: m[1], status: expected === m[2] ? 'ok' : 'modified' };
  } catch {
    return { version: m[1], status: 'unchecked' }; // npm unreachable: don't punish the user
  }
}
