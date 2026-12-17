import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { CareProvider, useCare } from './lib/care-context'
import { getAppApi, getDemoApi } from './lib/api'
import { DEMO_CIRCLE_ID } from './lib/sample'
import { RelayMark } from './components/Logo'
import { Landing } from './pages/Landing'
import { AuthPage } from './pages/AuthPage'
import { Home } from './pages/Home'
import { CirclePage } from './pages/CirclePage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, checking } = useCare()
  if (checking) {
    return (
      <div className="page-loading">
        <RelayMark size={40} />
        <p>Checking sign-in…</p>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function DemoRoute() {
  return (
    <CareProvider api={getDemoApi()}>
      <CirclePage circleId={DEMO_CIRCLE_ID} demo />
    </CareProvider>
  )
}

export default function App() {
  return (
    <CareProvider api={getAppApi()}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage mode="signin" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/demo" element={<DemoRoute />} />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <Home />
            </RequireAuth>
          }
        />
        <Route
          path="/app/c/:circleId"
          element={
            <RequireAuth>
              <CirclePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </CareProvider>
  )
}
