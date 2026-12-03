import { useAppSelector } from '../app/hooks'

export function SettingsPage() {
  const user = useAppSelector((state) => state.auth.user)
  if (!user) return null

  return (
    <div>
      <h1 className="font-display mb-6 text-2xl font-semibold">Settings</h1>
      <div className="max-w-sm rounded-xl border border-white/10 bg-white/[0.02] p-6">
        <dl className="space-y-4 text-sm">
          <div>
            <dt className="text-xs text-muted uppercase">Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted uppercase">Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted uppercase">Email verified</dt>
            <dd>{user.emailVerified ? 'Yes' : 'No'}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
