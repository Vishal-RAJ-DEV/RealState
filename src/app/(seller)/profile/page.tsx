import AccountNav from '@/components/layout/AccountNav';
import ProfileEditor from '@/components/pages/ProfileEditor';

export const metadata = { title: 'My profile' };

export default function ProfilePage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-24 pb-32">
      <AccountNav />
      <h1 className="font-serif text-4xl sm:text-5xl tracking-tight mb-8">My profile</h1>
      <ProfileEditor />
    </div>
  );
}
