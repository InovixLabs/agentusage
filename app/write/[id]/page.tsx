import { Write } from '@/components/Write';

export const metadata = { title: 'Edit post · Agent Usage', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Write key={id} id={id} />;
}
