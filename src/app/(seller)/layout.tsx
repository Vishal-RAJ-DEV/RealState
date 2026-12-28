import { MotionPreferences } from "@/components/providers/MotionPreferences";
import { redirect } from "next/navigation";
import { getCurrentDbUser } from "@/lib/current-user";

export const metadata = { robots: { index: false, follow: false } };

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  if (!await getCurrentDbUser()) redirect("/login");
  return <MotionPreferences>{children}</MotionPreferences>;
}
