import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/layout/SiteLayout'
import { ProtectedRoute } from './components/routing/ProtectedRoute'
import { PublicOnlyRoute } from './components/routing/PublicOnlyRoute'
import { Splash } from './app/Splash'
import { SessionExpiredRedirect } from './app/SessionExpiredRedirect'
import { useAuthBootstrap } from './app/useAuthBootstrap'
import { useAppSelector } from './app/hooks'

// Route-level code splitting (CLAUDE.md). Named exports, so each needs the
// `.then((m) => ({ default: m.X }))` adapter React.lazy expects.
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)
const AppLayout = lazy(() =>
  import('./components/layout/AppLayout').then((m) => ({ default: m.AppLayout })),
)
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const JobSearchPage = lazy(() =>
  import('./pages/JobSearchPage').then((m) => ({ default: m.JobSearchPage })),
)
const JobDetailPage = lazy(() =>
  import('./pages/JobDetailPage').then((m) => ({ default: m.JobDetailPage })),
)
const PipelineBoardPage = lazy(() =>
  import('./pages/PipelineBoardPage').then((m) => ({ default: m.PipelineBoardPage })),
)
const ApplicationDetailPage = lazy(() =>
  import('./pages/ApplicationDetailPage').then((m) => ({ default: m.ApplicationDetailPage })),
)
const SavedSearchesPage = lazy(() =>
  import('./pages/SavedSearchesPage').then((m) => ({ default: m.SavedSearchesPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)

function App() {
  useAuthBootstrap()
  const status = useAppSelector((state) => state.auth.status)

  // Never render a route — especially not the login page — until we know whether a
  // session exists. CLAUDE.md: show a splash, never flash the login page.
  if (status === 'idle' || status === 'loading') {
    return <Splash />
  }

  return (
    <>
      <SessionExpiredRedirect />
      <Suspense fallback={<Splash />}>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route path="/" element={<LandingPage />} />

            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="jobs" element={<JobSearchPage />} />
              <Route path="jobs/:id" element={<JobDetailPage />} />
              <Route path="pipeline" element={<PipelineBoardPage />} />
              <Route path="applications/:id" element={<ApplicationDetailPage />} />
              <Route path="saved-searches" element={<SavedSearchesPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </>
  )
}

export default App
