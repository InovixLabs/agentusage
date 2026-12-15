import { Home } from '@/components/Home';
import { feed } from '@/lib/community-api';

export const dynamic = 'force-dynamic'; // the latest posts change all the time

export default async function Page() {
  const { posts } = await feed({ sort: 'latest', limit: 3 });
  return <Home posts={posts} />;
}
