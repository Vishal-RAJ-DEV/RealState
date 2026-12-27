import { auth } from "@/lib/auth";

// The Auth.js JWT callback validates the database identity before returning a session.
export async function getCurrentDbUser() {
  const session = await auth();
  return session?.user?.id ? session.user : null;
}
