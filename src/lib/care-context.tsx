import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getAppApi } from './api'
import type { AppUser, CareApi } from './types'

interface CareContextValue {
  api: CareApi
  user: AppUser | null
  checking: boolean
  setUser: (user: AppUser | null) => void
  refreshUser: () => Promise<AppUser | null>
  signOut: () => Promise<void>
}

const CareContext = createContext<CareContextValue | null>(null)

export function CareProvider({ api, children }: { api?: CareApi; children: ReactNode }) {
  const client = api ?? getAppApi()
  const [user, setUser] = useState<AppUser | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let alive = true
    setChecking(true)
    client
      .getSession()
      .then((u) => {
        if (alive) {
          setUser(u)
          setChecking(false)
        }
      })
      .catch(() => {
        if (alive) setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [client])

  const refreshUser = useCallback(async () => {
    const u = await client.getSession()
    setUser(u)
    return u
  }, [client])

  const signOut = useCallback(async () => {
    await client.signOut()
    setUser(null)
  }, [client])

  const value = useMemo<CareContextValue>(
    () => ({ api: client, user, checking, setUser, refreshUser, signOut }),
    [client, user, checking, refreshUser, signOut],
  )
  return <CareContext.Provider value={value}>{children}</CareContext.Provider>
}

export function useCare(): CareContextValue {
  const ctx = useContext(CareContext)
  if (!ctx) throw new Error('useCare must be used inside CareProvider')
  return ctx
}
