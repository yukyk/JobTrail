import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useCreateApplicationMutation } from '../../api/appApi'
import { errorShapeSchema } from '../../api/contract'
import { Button } from '../forms/Button'
import { TextField } from '../forms/TextField'
import { Card } from '../ui/Card'

const required = z.string().trim().min(1, 'Required').max(200)
const schema = z.object({
  title: required,
  company: required,
  location: z.string().trim().max(200),
  url: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), 'Enter a link starting with http or https'),
})
type Values = z.infer<typeof schema>

const FIELDS = [
  ['title', 'Job title'],
  ['company', 'Company'],
  ['location', 'Location (optional)'],
  ['url', 'Link to the listing (optional)'],
] as const

/** For jobs found outside JobTrail's sources. */
export function AddApplicationForm({ onDone }: { onDone: () => void }) {
  const [createApplication, { isLoading }] = useCreateApplicationMutation()
  const [failure, setFailure] = useState('')
  // Retrying the same details reuses the key, so the server cannot add the job twice.
  const attempt = useRef({ details: '', key: '' })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', company: '', location: '', url: '' },
  })

  const onSubmit = async ({ title, company, location, url }: Values) => {
    setFailure('')
    const details = JSON.stringify([title, company, location, url])
    if (attempt.current.details !== details) {
      attempt.current = { details, key: crypto.randomUUID() }
    }
    const result = await createApplication({
      title,
      company,
      location: location || undefined,
      url: url || undefined,
      idempotencyKey: attempt.current.key,
    })
    if (!result.error) return onDone()

    const parsed = errorShapeSchema.safeParse('data' in result.error ? result.error.data : null)
    const fields = parsed.success ? parsed.data.error.details : undefined
    if (fields) {
      fields.forEach((d) => setError(d.field as keyof Values, { message: d.message }))
    } else {
      setFailure('Could not add this application. Please try again.')
    }
  }

  return (
    <Card className="mb-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Add application">
        <div className="grid gap-x-4 sm:grid-cols-2">
          {FIELDS.map(([name, label]) => (
            <TextField
              key={name}
              id={`add-${name}`}
              label={label}
              error={errors[name]?.message}
              {...register(name)}
            />
          ))}
        </div>
        {failure && (
          <p role="alert" className="mb-3 text-sm text-accent-text">
            {failure}
          </p>
        )}
        <div className="flex gap-3">
          <Button type="submit" isLoading={isLoading} fullWidth={false}>
            Add to pipeline
          </Button>
          <Button variant="secondary" onClick={onDone} fullWidth={false}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  )
}
