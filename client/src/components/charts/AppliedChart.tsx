import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Application } from '../../api/contract'
import { weeklyApplied } from '../../lib/analytics'
import { usePrefersReducedMotion } from '../../lib/usePrefersReducedMotion'
import { tooltipProps } from './tooltipProps'

const tick = { fill: 'var(--color-muted)', fontSize: 12 }

export default function AppliedChart({ applications }: { applications: Application[] }) {
  const reducedMotion = usePrefersReducedMotion()
  const data = weeklyApplied(applications)

  return (
    <div
      role="img"
      aria-label={`Applications sent per week: ${data.map((d) => `${d.week} ${d.applied}`).join(', ')}`}
    >
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-chart-grid)" vertical={false} />
          <XAxis dataKey="week" tick={tick} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
          <Tooltip {...tooltipProps} />
          <Area
            type="monotone"
            dataKey="applied"
            name="Applications"
            stroke="var(--color-accent)"
            strokeWidth={2}
            fill="var(--color-accent)"
            fillOpacity={0.15}
            isAnimationActive={!reducedMotion}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
