import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { readAdminOverview } from "@/lib/admin-overview";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const result = await readAdminOverview();
  if (result.status === 401) redirect("/login");
  if (result.status === 403) notFound();

  const { accounts, activeListings, inquiries } = result.data;
  const metrics = [
    ["Accounts", accounts],
    ["Active listings", activeListings],
    ["Inquiries", inquiries],
  ] as const;

  return (
    <section className="mx-auto max-w-6xl px-5 sm:px-10 pt-32 lg:pt-44 pb-24">
      <p className="text-xs uppercase tracking-[0.2em] font-semibold text-crimson">Administration</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-6xl text-charcoal">Platform overview</h1>
      <p className="mt-4 text-charcoal/75">Current totals across all PropFinder accounts.</p>
      <dl className="my-10 grid gap-4 sm:grid-cols-3">
        {metrics.map(([label, count]) => (
          <div key={label} className="rounded-2xl border border-charcoal/10 bg-white p-6">
            <dt className="text-sm font-medium text-charcoal/75">{label}</dt>
            <dd className="mt-4 font-serif text-4xl tabular-nums">{count.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>
      <Link href="/dashboard" className="text-crimson underline underline-offset-4">My dashboard</Link>
    </section>
  );
}
