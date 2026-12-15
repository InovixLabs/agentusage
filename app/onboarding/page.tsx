import { Suspense } from 'react';
import { Onboarding } from '@/components/Onboarding';

export const metadata = { title: 'Set up your portfolio · Agent Usage' };
export default function Page() { return <Suspense><Onboarding /></Suspense>; }
