import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { getPage, pages } from '@/lib/site-pages';

type Props = { params: Promise<{ info: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(pages).map(info => ({ info }));
}

export async function generateMetadata({ params }: Props) {
  const { info } = await params;
  const page = getPage(info);
  if (!page) notFound();
  return { title: page.title, description: page.summary, alternates: { canonical: '/' + info } };
}

export default async function InformationPage({ params }: Props) {
  const { info } = await params;
  const page = getPage(info);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-6xl px-5 sm:px-10 pt-32 lg:pt-44 pb-24">
      <header className="border-b border-charcoal/20 pb-10 lg:pb-16">
        <p className="text-xs uppercase tracking-[0.2em] font-semibold text-crimson mb-5">
          <Link href="/" className="hover:underline">PropFinder</Link> / {page.group}
        </p>
        <h1 className="font-serif text-5xl sm:text-7xl tracking-tight text-balance">{page.title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-charcoal/75">{page.summary}</p>
      </header>
      {page.sections.map(([heading, text, label, href], index) => (
        <section key={heading} className="grid gap-4 md:grid-cols-[3rem_2fr_3fr] md:gap-10 py-9 border-b border-charcoal/15">
          <span aria-hidden className="font-medium text-crimson text-sm tabular-nums">0{index + 1}</span>
          <h2 className="font-serif text-2xl sm:text-3xl text-balance">{heading}</h2>
          <div>
            <p className="text-charcoal/80 leading-7">{text}</p>
            <Link href={href} className="inline-flex items-center gap-2 mt-4 font-medium text-sm text-crimson hover:underline">
              {label}<ArrowUpRight size={16} aria-hidden />
            </Link>
          </div>
        </section>
      ))}
    </article>
  );
}
