import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function StatsSection() {
  return (
    <section className="mx-auto max-w-[1440px] px-5 sm:px-10 lg:px-16 pb-16">
      <div className="bg-white rounded-2xl p-7 lg:p-12 flex flex-wrap gap-6 items-center justify-between">
        <div>
          <h2 className="text-3xl sm:text-4xl">Have a property to list?</h2>
          <p className="mt-3 text-charcoal/70">Add photos, set your price and manage inquiries in your dashboard.</p>
        </div>
        <Link href="/post" className="flex gap-3 items-center bg-charcoal text-white px-6 py-4 rounded-full hover:bg-crimson transition-colors">
          Post a property <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
