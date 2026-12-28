import SearchPage from '@/components/pages/SearchPage';
import { db } from '@/lib/prisma';

export const dynamic = 'force-dynamic';
export const metadata = {
  alternates: { canonical: '/search' },
  title: 'Search properties',
  description: 'Explore homes, plots and PG rooms by location, price and amenities.',
};

export default async function Page() {
  const rows = await db.property.groupBy({
    by: ['city'],
    where: { status: 'ACTIVE' },
    orderBy: { city: 'asc' },
  });
  return <SearchPage cities={rows.map(row => row.city)} />;
}
