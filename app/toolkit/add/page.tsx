import { AddToolForm } from '@/components/ToolkitClient';
import { isToolCategory } from '@/lib/toolkit';

export const metadata = { title: 'Add a tool · Toolkit · Agent Usage', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat } = await searchParams;
  return <div className="page" style={{ maxWidth: 1168 }}><AddToolForm initialCat={isToolCategory(cat) ? cat : null} /></div>;
}
