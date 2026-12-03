import { Logo } from '../components/brand/Logo'

interface AuthPlaceholderPageProps {
  title: string
}

/**
 * Themed shell for /login and /register until F3 builds the real auth forms. Proves
 * routing + theme reach these routes without faking a form that isn't wired to anything.
 */
export function AuthPlaceholderPage({ title }: AuthPlaceholderPageProps) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-32 text-center">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-10 backdrop-blur-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="font-display mb-3 text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-zinc-400">Coming in Phase F3.</p>
      </div>
    </div>
  )
}
