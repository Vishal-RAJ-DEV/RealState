import { redirect } from "next/navigation";
import { getCurrentDbUser } from "@/lib/current-user";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentDbUser()) redirect("/dashboard");
  return children;
}
