import { listingJson, listingUrl } from '@/lib/seo';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/prisma';
import { propertyInclude } from '@/lib/property-writes';
import { mapPropertyToFrontend } from '@/lib/property-mapper';
import PropertyDetailPage from '@/components/pages/PropertyDetailPage';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };

// Share a read between metadata and rendering without caching listings across requests.
const listing = cache(async (id: string) => {
  const row = await db.property.findUnique({ where: { id }, include: propertyInclude });
  if (!row) notFound();
  return mapPropertyToFrontend(row);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const property = await listing((await params).id);
  const title = property.title + ' · ' + property.location;
  const description = property.description.replace(/\s+/g, ' ').slice(0, 160);
  const url = listingUrl(property.id);
  return {
    title, description, alternates: { canonical: url },
    robots: { index: property.status === 'ACTIVE' },
    twitter: { card: 'summary_large_image', title, description, images: property.images.slice(0, 1) },
    openGraph: { title, description, url, images: property.images.slice(0, 1) },
  };
}

export default async function Page({ params }: Props) {
  const property = await listing((await params).id);
  const json = listingJson(property);
  return (
    <>
      {json && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />}
      <PropertyDetailPage key={property.id} property={property} />
    </>
  );
}
