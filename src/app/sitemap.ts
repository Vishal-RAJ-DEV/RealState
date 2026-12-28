import type { MetadataRoute } from 'next';
import { db } from '@/lib/prisma';
import { listingUrl, siteOrigin } from '@/lib/seo';
import { pages } from '@/lib/site-pages';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = ['', 'search', ...Object.keys(pages)];
  const listings = await db.property.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: 50_000 - routes.length,
  });

  // View counter updates also change updatedAt, so omit misleading lastModified dates.
  return [
    ...routes.map(path => ({ url: siteOrigin + '/' + path })),
    ...listings.map(({ id }) => ({ url: listingUrl(id) })),
  ];
}
