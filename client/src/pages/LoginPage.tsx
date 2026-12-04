import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff } from 'lucide-react'
import { AuthCard } from '../components/auth/AuthCard'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { useAppDispatch } from '../app/hooks'
import { setCredentials, setUser } from '../features/auth/authSlice'
import { useLazyGetMeQuery, useLoginMutation, useResendVerificationMutation } from '../api/authApi'
import { getErrorMessage, isApiError } from '../api/errors'

const loginFormSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type LoginFormValues = z.infer<typeof loginFormSchema>

export function LoginPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const returnTo = searchParams.get('returnTo') ?? '/app'
  const resetSuccess = Boolean((location.state as { resetSuccess?: boolean } | null)?.resetSuccess)

  const [login, { isLoading }] = useLoginMutation()
  const [resendVerification, { isLoading: isResending }] = useResendVerificationMutation()
  const [getMe] = useLazyGetMeQuery()

  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [resendSent, setResendSent] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginFormSchema) })

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null)
    setUnverifiedEmail(null)
    try {
      const { accessToken } = await login(values).unwrap()
      dispatch(setCredentials({ accessToken }))
      const me = await getMe().unwrap()
      dispatch(setUser(me))
      navigate(returnTo, { replace: true })
    } catch (err) {
      if (isApiError(err) && err.data.error.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(values.email)
        return
      }
      setFormError(getErrorMessage(err, 'Could not log you in. Please try again.'))
    }
  }

  const onResend = async () => {
    if (!unverifiedEmail) return
    const { error } = await resendVerification({ email: unverifiedEmail })
    if (error) {
      setFormError(getErrorMessage(error, 'Could not send the email. Please try again.'))
      return
    }
    setResendSent(true)
  }

  return (
    <AuthCard
      title="Log in"
      footer={
        <>
          Don&rsquo;t have an account?{' '}
          <Link to="/register" className="font-medium text-white underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {resetSuccess && (
          <p role="status" className="mb-4 text-sm text-accent-text">
            Password updated. Log in with your new password.
          </p>
        )}
        <TextField
          label="Email"
          id="email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          id="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          error={errors.password?.message}
          endAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="text-zinc-400 hover:text-white"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register('password')}
        />

        <div className="mb-5 text-right">
          <Link to="/forgot-password" className="text-xs text-muted hover:text-white">
            Forgot password?
          </Link>
        </div>

        {unverifiedEmail && (
          <div className="mb-4 rounded-lg border border-dashed border-white/15 bg-white/[0.02] p-4 text-sm">
            <p className="mb-2">Verify your email before logging in.</p>
            {resendSent ? (
              <p className="text-muted">If an account exists, a new verification link was sent.</p>
            ) : (
              <button
                type="button"
                onClick={onResend}
                disabled={isResending}
                className="underline disabled:opacity-60"
              >
                Resend verification email
              </button>
            )}
          </div>
        )}

        {formError && (
          <p role="alert" className="mb-4 text-sm text-accent-text">
            {formError}
          </p>
        )}

        <Button type="submit" isLoading={isLoading}>
          Log in
        </Button>
      </form>
    </AuthCard>
  )
}
