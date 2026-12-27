import { redirect } from "next/navigation";
import { getCurrentDbUser } from "@/lib/current-user";

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  if (!await getCurrentDbUser()) redirect("/login");
  return children;
}
