import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AuthCard } from '../components/auth/AuthCard'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { useForgotPasswordMutation } from '../api/authApi'
import { getErrorMessage } from '../api/errors'

const forgotPasswordSchema = z.object({ email: z.string().email('Enter a valid email') })
type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export function ForgotPasswordPage() {
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation()
  const [submitted, setSubmitted] = useState(false)
  const [limited, setLimited] = useState('')
  const [devResetToken, setDevResetToken] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) })

  const onSubmit = async (values: ForgotPasswordValues) => {
    // Always show the same confirmation whether or not the account exists — no
    // enumeration, per CLAUDE.md. Even a hard failure here still shows success.
    // The one exception is the rate limit, which depends on the caller and not the account.
    setLimited('')
    const { data: result, error } = await forgotPassword(values)
    if (error && 'status' in error && error.status === 429) {
      setLimited(getErrorMessage(error, 'Too many attempts. Try again later.'))
      return
    }
    setDevResetToken(result?.devResetToken ?? null)
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <AuthCard
        title="Check your email"
        subtitle="If an account exists for that email, a password reset link is on its way."
      >
        {import.meta.env.VITE_USE_MOCKS === 'true' && devResetToken && (
          <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] p-4 text-sm">
            <p className="mb-2 font-semibold text-accent-text">Dev mode — no real email is sent</p>
            <Link to={`/reset-password?token=${devResetToken}`} className="underline">
              Reset my password now
            </Link>
          </div>
        )}
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a reset link."
      footer={
        <>
          Remembered it?{' '}
          <Link to="/login" className="font-medium text-white underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          label="Email"
          id="email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        {limited && (
          <p role="alert" className="mb-4 text-sm text-accent-text">
            {limited}
          </p>
        )}
        <Button type="submit" isLoading={isLoading}>
          Send reset link
        </Button>
      </form>
    </AuthCard>
  )
}
