import type { NextRequest } from "next/server"
import { handlers } from "@/lib/auth"
import { AUTH_DISABLED_NOTE, isAuthConfigured } from "@/lib/auth-config"

const disabled = () => Response.json({ error: AUTH_DISABLED_NOTE }, { status: 404 })

export async function GET(req: NextRequest) {
  return isAuthConfigured() ? handlers.GET(req) : disabled()
}

export async function POST(req: NextRequest) {
  return isAuthConfigured() ? handlers.POST(req) : disabled()
}
