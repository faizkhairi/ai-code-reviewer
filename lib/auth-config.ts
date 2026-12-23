// GitHub sign-in needs all three values. Without them Auth.js answers every
// request with a configuration error, so the UI must not offer it.
export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.AUTH_SECRET && process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET,
  )
}

export const AUTH_DISABLED_NOTE = "GitHub sign-in is not enabled on this demo"
