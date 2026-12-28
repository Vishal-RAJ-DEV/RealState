import { MotionPreferences } from "@/components/providers/MotionPreferences";
import { redirect } from "next/navigation";
import { getCurrentDbUser } from "@/lib/current-user";

export const metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentDbUser()) redirect("/dashboard");
  return <MotionPreferences>{children}</MotionPreferences>;
}
