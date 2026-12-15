import { Suspense } from 'react';
import { CliApprove } from '@/components/CliApprove';

export const metadata = { title: 'Connect a device · Agent Usage' };
export default function Page() { return <Suspense><CliApprove /></Suspense>; }
