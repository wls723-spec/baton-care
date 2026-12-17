import { createClient } from '@aws-amplifygen3/backend-client-js'

type BackendClient = ReturnType<typeof createClient>

export function backendUrl(): string {
  return String(import.meta.env.AMPLIFY_BACKEND_URL ?? '')
}

export function backendPublishableKey(): string {
  return String(import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '')
}

/** True in a real Amplify deployment, where the build injects the backend URL and key. */
export function hasBackend(): boolean {
  return Boolean(backendUrl() && backendPublishableKey())
}

let cached: BackendClient | null = null

/** One browser client for both sign-in and the Data API (see the aws-amplify skill). */
export function backend(): BackendClient {
  if (!cached) {
    cached = createClient(backendUrl(), backendPublishableKey())
  }
  return cached
}
