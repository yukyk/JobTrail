import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
  isLoading?: boolean
  /** Defaults to true — most uses are form submit buttons. Set false for inline/standalone actions. */
  fullWidth?: boolean
}

/**
 * Utilitarian form button — disabled + spinner while pending, per CLAUDE.md. Distinct
 * from ShinyCtaButton, which stays reserved for marketing calls-to-action.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      isLoading = false,
      fullWidth = true,
      disabled,
      className = '',
      children,
      ...props
    },
    ref,
  ) => {
    const base = `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
      fullWidth ? 'w-full' : ''
    }`
    const variants = {
      primary: 'bg-accent text-black hover:bg-accent/90',
      secondary: 'border border-white/10 bg-white/5 text-white hover:bg-white/10',
    }

    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled || isLoading}
        className={`${base} ${variants[variant]} ${className}`}
        {...props}
      >
        {isLoading && (
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        )}
        {children}
      </button>
    )
  },
)
Button.displayName = 'Button'
