import { AddEntryForm } from '@/components/RankingsClient';

export const metadata = { title: 'Add to the ballot · Rankings · Agent Usage', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  return <div className="page" style={{ maxWidth: 1120 }}><AddEntryForm initialKind={kind === 'tool' ? 'tool' : 'model'} /></div>;
}
