import Link from "next/link"
import { AUTH_DISABLED_NOTE } from "@/lib/auth-config"

export default function AuthDisabled() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
      <p className="font-medium">{AUTH_DISABLED_NOTE}</p>
      <p className="text-sm text-zinc-500">The code reviewer works without sign-in.</p>
      <Link href="/" className="text-sm text-blue-600 hover:underline dark:text-blue-400">
        Back to the reviewer
      </Link>
    </div>
  )
}
