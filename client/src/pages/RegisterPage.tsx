import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AuthCard } from '../components/auth/AuthCard'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { useRegisterMutation } from '../api/authApi'
import { getErrorMessage, isApiError } from '../api/errors'

const registerFormSchema = z
  .object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Enter a valid email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type RegisterFormValues = z.infer<typeof registerFormSchema>

export function RegisterPage() {
  const [registerUser, { isLoading }] = useRegisterMutation()
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null)
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(registerFormSchema) })

  const onSubmit = async (values: RegisterFormValues) => {
    setFormError(null)
    try {
      const result = await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      }).unwrap()
      setSubmittedEmail(values.email)
      setDevVerifyToken(result.devVerifyToken ?? null)
    } catch (err) {
      if (isApiError(err) && err.data.error.code === 'VALIDATION_ERROR') {
        err.data.error.details?.forEach((detail) => {
          setError(detail.field as keyof RegisterFormValues, { message: detail.message })
        })
        return
      }
      setFormError(getErrorMessage(err, 'Could not create your account. Please try again.'))
    }
  }

  if (submittedEmail) {
    return (
      <AuthCard
        title="Check your email"
        subtitle={`We've sent a verification link to ${submittedEmail}.`}
      >
        {import.meta.env.VITE_USE_MOCKS === 'true' && devVerifyToken && (
          <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] p-4 text-sm">
            <p className="mb-2 font-semibold text-accent-text">
              Dev mode — no real email is sent
            </p>
            <Link to={`/verify-email?token=${devVerifyToken}`} className="underline">
              Verify my email now
            </Link>
          </div>
        )}
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Create your account"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-white underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          label="Name"
          id="name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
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
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirm password"
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        {formError && (
          <p role="alert" className="mb-4 text-sm text-accent-text">
            {formError}
          </p>
        )}
        <Button type="submit" isLoading={isLoading}>
          Create account
        </Button>
      </form>
    </AuthCard>
  )
}
