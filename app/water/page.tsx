import type { Metadata } from 'next';
import { WaterView } from '@/components/WaterView';

export const metadata: Metadata = {
  title: 'Water used by coding agents, estimated · Agent Usage',
  description: 'How Agent Usage turns reported tokens into an estimate of the water behind them, with the range, the method and the sources.',
  alternates: { canonical: '/water' },
};

export default function Page() {
  return (
    <main className="page" style={{ maxWidth: 1008 }}>
      <WaterView />
    </main>
  );
}
