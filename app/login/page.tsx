import { connection } from "next/server"
import AuthDisabled from "@/components/auth-disabled"
import LoginCard from "@/components/login-card"
import { isAuthConfigured } from "@/lib/auth-config"

export default async function LoginPage() {
  await connection()
  return isAuthConfigured() ? <LoginCard /> : <AuthDisabled />
}
