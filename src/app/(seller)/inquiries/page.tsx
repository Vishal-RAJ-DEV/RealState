import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import AccountNav from '@/components/layout/AccountNav';
import { db } from '@/lib/prisma';
import { getCurrentDbUser } from '@/lib/current-user';
import { statusLabels } from '@/lib/listing-values';

export const metadata = { title: 'Sent inquiries' };
const size = 12;

export default async function Inquiries({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const user = await getCurrentDbUser();
  if (!user) redirect('/login');
  const requested = Number((await searchParams).page);
  const page = Number.isInteger(requested) && requested > 0 && requested <= 100000 ? requested : 1;
  // Never associate guest inquiries by an unverified email or expose seller notes.
  const rows = await db.lead.findMany({
    where: { buyerId: user.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: size + 1, skip: (page - 1) * size,
    select: {
      id: true, createdAt: true, message: true,
      property: { select: { id: true, title: true, images: true, city: true, status: true } },
    },
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-24 pb-32">
      <AccountNav />
      <h1 className="text-4xl sm:text-5xl tracking-tight">Sent inquiries</h1>
      <p className="mt-3 mb-8 text-sm text-charcoal/70">Messages sent while signed in. Owners can reply by phone or email.</p>
      {!rows.length && (
        <div className="rounded-2xl bg-white text-center py-16">
          <p className="font-serif text-2xl mb-4">{page === 1 ? 'No inquiries yet' : 'No more inquiries'}</p>
          <Link href="/search" className="text-crimson underline">Browse properties</Link>
        </div>
      )}
      <ol className="space-y-4">
        {rows.slice(0, size).map(({ id, property, message, createdAt }) => (
          <li key={id} className="rounded-2xl bg-white border p-5 sm:p-7 [overflow-wrap:anywhere]">
            <Link className="flex items-center gap-4 group" href={'/property/' + property.id}>
              <Image className="w-16 h-16 object-cover rounded-xl" src={property.images[0] || '/images/placeholder.svg'} alt="" width={80} height={80} />
              <div>
                <h2 className="text-xl group-hover:text-crimson">{property.title}</h2>
                <p className="text-sm text-charcoal/70">{property.city} · {statusLabels[property.status]}</p>
              </div>
            </Link>
            <p className="my-4 whitespace-pre-wrap">{message || 'Requested a callback'}</p>
            <time dateTime={createdAt.toISOString()} className="text-xs text-charcoal/70">
              Sent {createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST
            </time>
          </li>
        ))}
      </ol>
      <nav aria-label="Inquiry pages" className="flex justify-between mt-6 text-crimson">
        {page > 1 && <Link href={'/inquiries?page=' + (page - 1)}>Previous</Link>}
        {rows.length > size && <Link className="ml-auto" href={'/inquiries?page=' + (page + 1)}>Next</Link>}
      </nav>
    </div>
  );
}
