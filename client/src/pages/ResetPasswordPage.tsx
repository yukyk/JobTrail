import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AuthCard } from '../components/auth/AuthCard'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { useResetPasswordMutation } from '../api/authApi'
import { getErrorMessage } from '../api/errors'

const resetPasswordFormSchema = z
  .object({
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()
  const [resetPassword, { isLoading }] = useResetPasswordMutation()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({ resolver: zodResolver(resetPasswordFormSchema) })

  if (!token) {
    return (
      <AuthCard title="Invalid link" subtitle="This password reset link is missing a token.">
        <Link
          to="/forgot-password"
          className="inline-flex w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent/90"
        >
          Request a new link
        </Link>
      </AuthCard>
    )
  }

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setFormError(null)
    try {
      await resetPassword({ token, newPassword: values.newPassword }).unwrap()
      navigate('/login', { replace: true, state: { resetSuccess: true } })
    } catch (err) {
      setFormError(getErrorMessage(err, 'This reset link is invalid or expired.'))
    }
  }

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          label="New password"
          id="newPassword"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.newPassword?.message}
          {...register('newPassword')}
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
          Reset password
        </Button>
      </form>
    </AuthCard>
  )
}
