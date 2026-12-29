'use client';

export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" className="min-h-[65vh] grid place-content-center text-center px-5">
      <h1 className="font-serif text-3xl mb-5">We couldn’t load this page</h1>
      {error.digest && /^\d{1,16}$/.test(error.digest) && (
        <p className="mb-4 text-sm">Error reference {error.digest}</p>
      )}
      <button className="bg-crimson text-white rounded-lg px-5 py-3" onClick={reset}>Try again</button>
    </section>
  );
}
