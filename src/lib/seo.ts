import type { Property } from '@/types';

export const siteOrigin = new URL(
  process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || process.env.AUTH_URL || 'http://localhost:3000'
).origin;

export function listingUrl(id: string) {
  return siteOrigin + '/property/' + encodeURIComponent(id);
}

// Keep seller details and internal fields out of public structured data.
export function listingJson(property: Property) {
  if (property.status !== 'ACTIVE') return null;
  const url = listingUrl(property.id);
  const rental = property.listingType === 'Rent';
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    url,
    name: property.title,
    description: property.description,
    datePosted: property.postedDate,
    image: property.images.map(image => new URL(image, siteOrigin).href),
    offers: {
      '@type': 'Offer',
      url,
      businessFunction: 'http://purl.org/goodrelations/v1#' + (rental ? 'LeaseOut' : 'Sell'),
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: property.price,
        priceCurrency: 'INR',
        ...(rental && { unitText: 'month' }),
      },
    },
  }).replace(/</g, '\\u003c');
}
