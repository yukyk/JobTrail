import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { Application } from '../../api/contract'
import { APPLICATION_STATUSES } from '../../lib/applicationStatus'
import { STATUS_DOT } from '../../lib/statusStyles'
import { usePrefersReducedMotion } from '../../lib/usePrefersReducedMotion'
import { tooltipProps } from './tooltipProps'

export default function StatusDonut({ applications }: { applications: Application[] }) {
  const reducedMotion = usePrefersReducedMotion()
  const data = APPLICATION_STATUSES.map((status) => ({
    name: status,
    value: applications.filter((a) => a.status === status).length,
    fill: `var(--color-status-${status})`,
  })).filter((d) => d.value > 0)

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="h-48 min-w-40 flex-1" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="65%"
              outerRadius="95%"
              stroke="var(--color-surface)"
              strokeWidth={2}
              isAnimationActive={!reducedMotion}
            />
            <Tooltip {...tooltipProps} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1.5 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2 capitalize">
            <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[d.name]}`} aria-hidden="true" />
            <span className="w-24 text-zinc-300">{d.name}</span>
            <span className="tabular-nums">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
