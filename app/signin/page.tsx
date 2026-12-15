import { Suspense } from 'react';
import { SignIn } from '@/components/SignIn';
import { devLogin, googleEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic'; // reads which sign-in methods are configured
export const metadata = { title: 'Sign in · Agent Usage' };
export default function Page() {
  return <Suspense><SignIn google={googleEnabled} dev={devLogin} /></Suspense>;
}
