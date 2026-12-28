import HomePage from "@/components/pages/HomePage"

export const metadata = {
  alternates: { canonical: '/' },
  description: 'Find flats, plots and PG rooms for sale or rent. Search by city, compare properties and contact sellers on PropFinder.',
};

export default function Page() {
  return <HomePage />
}
