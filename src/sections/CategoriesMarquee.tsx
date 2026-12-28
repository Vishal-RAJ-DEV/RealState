import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';

const categories = [
  ['Flats', 'type=Buy&propertyType=FLAT', 2],
  ['Plots', 'type=Buy&propertyType=PLOT', 5],
  ['Rentals', 'type=Rent', 9],
  ['PG rooms', 'type=PG', 10],
  ['Commercial plots', 'type=Buy&propertyType=PLOT&plotType=COMMERCIAL', 7],
];

export default function CategoriesMarquee() {
  return (
    <section className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-16 pb-16">
      <h2 className="text-3xl sm:text-4xl lg:text-5xl mb-8">Explore by category</h2>
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        {categories.map(([title, query, image], i) => (
          <Link key={title} href={'/search?' + query}
            className={`relative isolate overflow-hidden rounded-2xl flex items-end p-4 sm:p-6 group text-white h-48 lg:h-64 ${i < 2 ? 'md:col-span-3' : 'md:col-span-2'} ${i === 4 ? 'col-span-2' : ''}`}>
            <Image src={`/images/prop_${image}.jpg`} alt="" fill sizes="(max-width: 768px) 60vw, 45vw"
              className="-z-20 object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 to-transparent" />
            <span className="text-xl sm:text-3xl font-serif">{title}</span>
            <ArrowUpRight aria-hidden className="ml-auto shrink-0" size={20} />
          </Link>
        ))}
      </div>
    </section>
  );
}
