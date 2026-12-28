'use client';

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="min-h-[65vh] grid place-content-center text-center px-5">
      <h1 className="font-serif text-3xl mb-5">We couldn’t load this page</h1>
      <button className="bg-crimson text-white rounded-lg px-5 py-3" onClick={reset}>Try again</button>
    </section>
  );
}
