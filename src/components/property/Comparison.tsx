import Link from 'next/link';
import type { Property } from '@/types';
import { formatAmount, statusLabels } from '@/lib/listing-values';

const fields: [string, (p: Property) => string][] = [
  ['Price', p => formatAmount(p.price) + (p.listingType === 'Rent' ? '/mo' : '')],
  ['Availability', p => statusLabels[p.status]],
  ['Location', p => p.location],
  ['Area', p => p.sqft ? p.sqft.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' sq ft' : '—'],
  ['Beds', p => p.beds ? String(p.beds) : '—'],
  ['Bathrooms', p => p.type === 'FLAT' ? String(p.baths) : '—'],
  ['Amenities', p => p.amenities.join(', ') || '—'],
];

export default function Comparison({ items }: { items: Property[] }) {
  return (
    <div className="overflow-auto rounded-2xl border bg-white mb-8" tabIndex={0} role="region" aria-label="Compare saved properties">
      <table className="w-full text-sm text-left [overflow-wrap:anywhere]">
        <thead><tr>
          <th className="sticky left-0 bg-charcoal text-white p-4">Compare</th>
          {items.map(p => (
            <th className="min-w-48 p-4 bg-charcoal text-white" key={p.id} scope="col">
              <Link className="underline" href={'/property/' + p.id}>{p.title}</Link>
            </th>
          ))}
        </tr></thead>
        <tbody>{fields.map(([label, value]) => (
          <tr className="border-t" key={label}>
            <th className="sticky left-0 bg-white p-4" scope="row">{label}</th>
            {items.map(p => <td className="p-4 align-top" key={p.id}>{value(p)}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
