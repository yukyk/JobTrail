import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { AuthCard } from '../components/auth/AuthCard'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { useResendVerificationMutation, useVerifyEmailMutation } from '../api/authApi'
import { getErrorMessage } from '../api/errors'

const resendSchema = z.object({ email: z.string().email('Enter a valid email') })
type ResendValues = z.infer<typeof resendSchema>

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [verifyEmail] = useVerifyEmailMutation()
  const [resendVerification, { isLoading: isResending }] = useResendVerificationMutation()

  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying')
  const [errorMessage, setErrorMessage] = useState('')
  const [resendSent, setResendSent] = useState(false)
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResendValues>({ resolver: zodResolver(resendSchema) })

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setErrorMessage('This verification link is missing a token.')
      return
    }
    let isMounted = true
    verifyEmail({ token })
      .unwrap()
      .then(() => {
        if (isMounted) setStatus('success')
      })
      .catch((err) => {
        if (isMounted) {
          setStatus('error')
          setErrorMessage(getErrorMessage(err, 'This verification link is invalid or expired.'))
        }
      })
    return () => {
      isMounted = false
    }
  }, [token, verifyEmail])

  const onResend = async (values: ResendValues) => {
    try {
      const result = await resendVerification(values).unwrap()
      setDevVerifyToken(result.devVerifyToken ?? null)
    } finally {
      setResendSent(true)
    }
  }

  if (status === 'verifying') {
    return (
      <AuthCard title="Verifying your email">
        <div className="flex justify-center">
          <Loader2
            className="h-8 w-8 animate-spin text-accent motion-reduce:animate-none"
            aria-hidden="true"
          />
        </div>
      </AuthCard>
    )
  }

  if (status === 'success') {
    return (
      <AuthCard title="Email verified" subtitle="You can now log in to your account.">
        <div className="mb-6 flex justify-center">
          <CheckCircle2 className="h-10 w-10 text-accent" aria-hidden="true" />
        </div>
        <Link
          to="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent/90"
        >
          Go to login
        </Link>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Verification failed" subtitle={errorMessage}>
      <div className="mb-6 flex justify-center">
        <XCircle className="h-10 w-10 text-accent" aria-hidden="true" />
      </div>

      {resendSent ? (
        <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] p-4 text-sm">
          <p>If an account exists for that email, a new verification link was sent.</p>
          {import.meta.env.VITE_USE_MOCKS === 'true' && devVerifyToken && (
            <>
              <p className="mt-2 mb-1 font-semibold text-accent-text">
                Dev mode — no real email is sent
              </p>
              <Link to={`/verify-email?token=${devVerifyToken}`} className="underline">
                Verify my email now
              </Link>
            </>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit(onResend)} noValidate>
          <TextField
            label="Email"
            id="resend-email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" isLoading={isResending}>
            Resend verification email
          </Button>
        </form>
      )}
    </AuthCard>
  )
}
