import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
  /** e.g. a password show/hide toggle, rendered inside the input's own bounding box. */
  endAdornment?: ReactNode
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  ({ label, error, hint, endAdornment, id, className = '', ...inputProps }, ref) => {
    const errorId = `${id}-error`
    const hintId = `${id}-hint`

    return (
      <div className="mb-5">
        <label htmlFor={id} className="mb-2 block text-sm font-medium text-zinc-300">
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={id}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : hint ? hintId : undefined}
            className={`w-full rounded-lg border bg-white/5 px-4 py-2.5 text-white placeholder:text-zinc-500 ${
              endAdornment ? 'pr-11' : ''
            } ${error ? 'border-accent' : 'border-white/10'} ${className}`}
            {...inputProps}
          />
          {endAdornment && (
            <div className="absolute inset-y-0 right-0 flex items-center pr-3">
              {endAdornment}
            </div>
          )}
        </div>
        {hint && !error && (
          <p id={hintId} className="mt-1.5 text-xs text-muted">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-xs text-accent-text">
            {error}
          </p>
        )}
      </div>
    )
  },
)
TextField.displayName = 'TextField'
