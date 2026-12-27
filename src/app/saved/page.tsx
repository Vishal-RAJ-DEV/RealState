import { redirect } from "next/navigation";
import SavedPropertiesPage from "@/components/pages/SavedPropertiesPage";
import { getCurrentDbUser } from "@/lib/current-user";

export default async function Page() {
  if (!await getCurrentDbUser()) redirect("/login");
  return <SavedPropertiesPage />;
}
