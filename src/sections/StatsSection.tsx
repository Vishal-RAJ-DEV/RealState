import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const searches = [
  ['Buy', 'Homes and plots for sale'],
  ['Rent', 'Homes for rent'],
  ['PG', 'Paying guest rooms'],
];

export default function StatsSection() {
  return (
    <section aria-label="Browse properties" className="bg-charcoal text-cream">
      <div className="mx-auto max-w-7xl grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-cream/20">
        {searches.map(([type, title]) => (
          <Link key={type} href={`/search?type=${type}`}
            className="group px-6 py-10 lg:p-14 hover:bg-white/5 transition-colors">
            <span className="flex justify-between items-center font-serif text-4xl mb-3">
              {type}<ArrowUpRight aria-hidden className="group-hover:text-crimson" />
            </span>
            <span className="text-cream/75">{title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
