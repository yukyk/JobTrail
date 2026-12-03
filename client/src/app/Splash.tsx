import { Logo } from '../components/brand/Logo'
import { GridBackground } from '../components/effects/GridBackground'

/** Shown while the session bootstrap is in flight, and as the route-split Suspense
 * fallback — never flash the login page while we don't yet know if the user is logged in. */
export function Splash() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-black text-white">
      <GridBackground />
      <div className="relative z-10 animate-pulse motion-reduce:animate-none">
        <Logo />
      </div>
    </div>
  )
}
