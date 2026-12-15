import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { nextCookies } from 'better-auth/next-js';
import { db } from './db.ts';

/** Email + password sign-in, for local testing only. Ignored in production builds even if AUTH_DEV_LOGIN is set. */
export const devLogin = process.env.AUTH_DEV_LOGIN === '1' && process.env.NODE_ENV !== 'production';
export const googleEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  // No `client`: Better Auth then skips transactions, so a standalone MongoDB works (Dokploy's is one).
  database: mongodbAdapter(db),
  emailAndPassword: { enabled: devLogin },
  socialProviders: googleEnabled
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } }
    : {},
  plugins: [nextCookies()],
});
