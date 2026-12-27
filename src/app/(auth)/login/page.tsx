import { googleEnabled } from "@/lib/auth";
import AuthPage from "@/components/pages/AuthPage"

export default function LoginPage() {
  return <AuthPage googleEnabled={googleEnabled} defaultTab="login" />
}
