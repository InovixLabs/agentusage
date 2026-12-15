import { Suspense } from 'react';
import { Onboarding } from '@/components/Onboarding';

export const metadata = { title: 'Get on the leaderboard · Agent Usage' };
export default function Page() { return <Suspense><Onboarding /></Suspense>; }
