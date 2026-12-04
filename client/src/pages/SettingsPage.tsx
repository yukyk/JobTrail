import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAppSelector } from '../app/hooks'

export function SettingsPage() {
  const user = useAppSelector((state) => state.auth.user)
  if (!user) return null

  const rows = [
    ['Name', user.name],
    ['Email', user.email],
    ['Email verified', user.emailVerified ? 'Yes' : 'No'],
  ]

  return (
    <div>
      <PageHeader title="Settings" subtitle="Your account details." />
      <Card title="Profile" className="max-w-xl">
        <dl className="divide-y divide-border text-sm">
          {rows.map(([term, value]) => (
            <div key={term} className="flex flex-wrap justify-between gap-3 py-3">
              <dt className="text-muted">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
