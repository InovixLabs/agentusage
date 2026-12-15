import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { postPage } from '@/lib/community-api';
import { sessionProfile } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** /community/p/{id} without a slug goes to the canonical URL. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await sessionProfile({ headers: await headers() });
  const page = await postPage((await params).id, viewer?._id);
  if (!page) notFound();
  redirect(page.url);
}
