import { VoteForm } from '@/components/RankingsClient';

export const metadata = { title: 'Cast your votes · Rankings · Agent Usage', robots: { index: false } };
export default function Page() {
  return <div className="page" style={{ maxWidth: 1168 }}><VoteForm focus={null} /></div>;
}
