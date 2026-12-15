// Request helpers shared by every API module (lib/server.ts dispatches; lib/community-api.ts adds routes).
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { auth } from './auth.ts';
import { profiles, rateLimits, type Profile } from './db.ts';

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
/** Short unguessable id for posts, comments and projects. */
export const newId = (bytes = 6) => randomBytes(bytes).toString('base64url');

export class HttpError extends Error { status: number; constructor(status: number, msg: string) { super(msg); this.status = status; } }
export const fail = (status: number, msg: string): never => { throw new HttpError(status, msg); };
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export type Handler = (req: Request, url: URL, params: string[]) => Promise<Response>;
export type Route = [string, RegExp, Handler];

export async function body(req: Request): Promise<any> {
  const text = await req.text();
  if (text.length > 2e6) fail(413, 'Body too large');
  if (!text) return {};
  try { return JSON.parse(text); } catch { return fail(400, 'Invalid JSON'); }
}

/** The signed-in person's profile, created on first visit after sign-in. Usage starts public (ranked once a country is set); hide it in onboarding or Privacy. */
export async function sessionProfile(req: Request | { headers: Headers }): Promise<Profile | null> {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return null;
  const id = session.user.id;
  const existing = await profiles.findOne({ _id: id });
  if (existing) return existing;
  const p: Profile = { _id: id, email: session.user.email.toLowerCase(), displayName: session.user.name ?? '', country: null, isPublic: true, createdAt: new Date() };
  await profiles.updateOne({ _id: id }, { $setOnInsert: p }, { upsert: true });
  return (await profiles.findOne({ _id: id }))!;
}
export const requireProfile = async (req: Request) => (await sessionProfile(req)) ?? fail(401, 'Sign in first');
/** Signed in, has a public name, and isn't suspended from the community. */
export async function requireAuthor(req: Request) {
  const u = await requireProfile(req);
  if (!u.handle) fail(409, 'Claim your name first');
  if (u.communityBanned) fail(403, 'Your account can no longer post, comment or vote in Community');
  return u;
}

export function requireAdmin(req: Request) {
  const t = process.env.ADMIN_TOKEN;
  // Compare hashes so the check takes the same time whatever the guess (and lengths always match).
  const given = sha(req.headers.get('authorization') ?? '');
  if (!t || !timingSafeEqual(Buffer.from(given), Buffer.from(sha(`Bearer ${t}`)))) fail(403, 'Admin only');
}

/** Caller's IP behind Cloudflare/Traefik, for limits on anonymous endpoints.
 * Trusts proxy headers: the origin must only be reachable through the proxy, or callers can forge them. */
export const clientIp = (req: Request) =>
  req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';

/** Fixed-window rate limit: at most `max` calls of `action` per `windowSec` for `key`. */
export async function limit(key: string, action: string, max: number, windowSec: number) {
  const w = Math.floor(Date.now() / 1000 / windowSec);
  const r = await rateLimits.findOneAndUpdate(
    { _id: `${key}:${action}:${w}` },
    { $inc: { n: 1 }, $setOnInsert: { expireAt: new Date((w + 1) * windowSec * 1000 + 6e4) } },
    { upsert: true, returnDocument: 'after' },
  );
  if ((r?.n ?? 0) > max) fail(429, 'Too many requests. Try again in a little while.');
}
