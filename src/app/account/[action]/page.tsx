import { notFound } from "next/navigation";
import AccountForm from "@/components/pages/AccountForm";

export default function AccountPage({ params }: { params: { action: string } }) {
  const { action } = params;
  if (action !== "forgot" && action !== "reset" && action !== "verify") notFound();
  return (
    <main className="min-h-screen bg-cream grid place-items-center px-4 py-28">
      <section className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm">
        <h1 className="font-serif text-3xl mb-4">
          {action === "verify" ? "Confirm your email" : action === "reset" ? "Choose a new password" : "Forgot password?"}
        </h1>
        <p className="text-sm mb-5">
          {action === "forgot" ? "Enter your account email. Reset links expire after 30 minutes."
            : action === "verify" ? "Confirm this address to receive seller notifications by email."
            : "Enter your new password twice to finish the reset."}
        </p>
        <AccountForm action={action} />
      </section>
    </main>
  );
}
