import Link from "next/link";
import { notFound } from "next/navigation";
import AccountForm from "@/components/pages/AccountForm";

export const metadata = { robots: { index: false, follow: false } };

export default async function AccountPage({ params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== "forgot" && action !== "reset" && action !== "verify" && action !== "setup") notFound();
  return (
    <div className="min-h-screen bg-cream grid place-items-center px-4 py-28">
      <section className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm">
        <h1 className="font-serif text-3xl mb-4">
          {action === "setup" ? "Set your password" : action === "verify" ? "Confirm your email" : action === "reset" ? "Choose a new password" : "Forgot password?"}
        </h1>
        <p className="text-sm mb-5">
          {action === "forgot" ? "Enter your account email. Reset links expire after 30 minutes. If you only use Google, sign in with Google and choose Set password under Profile → Account security."
            : action === "setup" ? "Keep Google sign-in and add a password to your existing account."
            : action === "verify" ? "Confirm this address to receive seller notifications by email."
            : "Enter your new password twice to finish the reset."}
        </p>
        <AccountForm key={action} action={action} />
        {action === "forgot" && <Link href="/login" className="block text-sm mt-4 text-crimson underline">Back to login</Link>}
      </section>
    </div>
  );
}
