import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface ShinyCtaButtonProps {
  children: ReactNode
  /** Internal route. Renders a router Link instead of a <button>. */
  to?: string
  onClick?: () => void
  /** 'default' for the hero, 'sm' for the compact nav placement. */
  size?: 'default' | 'sm'
  className?: string
}

/**
 * The spinning conic-gradient-border CTA from the reference. Degrades to a plain solid
 * accent border where @property isn't supported (see the .shiny-cta rules in index.css) —
 * no JS feature detection needed, CSS @supports handles it.
 *
 * Reused as-is (just smaller) for the nav's "Get started" button, instead of porting the
 * reference's second, hover-only spin effect — one shiny-CTA visual language is simpler
 * to maintain and explain than two.
 */
export function ShinyCtaButton({
  children,
  to,
  onClick,
  size = 'default',
  className = '',
}: ShinyCtaButtonProps) {
  const sizeClasses = size === 'sm' ? 'px-6 py-2 text-xs' : 'px-10 py-4 text-base'
  const classes = `shiny-cta group inline-flex items-center justify-center ${sizeClasses} ${className}`

  const labelClasses =
    size === 'sm'
      ? 'relative z-10 flex items-center gap-2 font-bold uppercase tracking-wider text-white'
      : 'relative z-10 flex items-center gap-2 font-medium text-white'

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={classes}>
        <span className={labelClasses}>{children}</span>
      </Link>
    )
  }

  return (
    <button type="button" onClick={onClick} className={classes}>
      <span className={labelClasses}>{children}</span>
    </button>
  )
}
