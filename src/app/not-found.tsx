import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="min-h-[65vh] grid place-content-center p-6 text-center">
      <p className="text-crimson text-sm">404</p>
      <h1 className="font-serif text-4xl mt-3">Page unavailable</h1>
      <p className="mt-4 mb-6">Check the address or browse the latest listings.</p>
      <Link href="/search" className="text-crimson underline">Browse properties</Link>
    </section>
  );
}
