import { googleEnabled } from "@/lib/auth";
import AuthPage from "@/components/pages/AuthPage"

export default function SignupPage() {
  return <AuthPage googleEnabled={googleEnabled} defaultTab="signup" />
}
