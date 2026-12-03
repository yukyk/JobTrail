import type { ReactNode } from 'react'
import { Logo } from '../brand/Logo'

interface AuthCardProps {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-32">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-10 backdrop-blur-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="font-display mb-2 text-center text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="mb-6 text-center text-sm text-muted">{subtitle}</p>}
        {children}
        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  )
}
