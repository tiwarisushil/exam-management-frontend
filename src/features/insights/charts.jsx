import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Empty, pct } from './ui.jsx';

const axis = { fontSize: 12, fill: 'var(--color-text-muted)' };
const grid = 'var(--color-border)';
export const SERIES = {
  primary: 'var(--color-primary-lip)',
  compare: 'var(--color-tone-blue-fg)',
  third: 'var(--color-tone-green-fg)',
};

function ChartTooltip({ active, payload, label, labelFormatter }) {
  if (!active || !payload?.length) return null;
  const title = labelFormatter ? labelFormatter(label, payload) : label;
  return (
    <div className="border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold">{title}</p>
      {payload.map((item) => (
        <p key={item.dataKey} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2" style={{ background: item.color }} />
          {item.name}: <strong>{item.unit === 'count' ? item.value : pct(item.value)}</strong>
        </p>
      ))}
    </div>
  );
}

/**
 * Score over time. data: [{ label, ...values }], lines: [{ key, name, color, dashed }]
 */
export function TrendChart({ data, lines, passPercent, height = 260, labelFormatter, ariaLabel }) {
  if (data.length < 2)
    return <Empty>The trend appears after at least two graded papers.</Empty>;
  return (
    <div role="img" aria-label={ariaLabel ?? 'Score trend chart'} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: grid }} minTickGap={16} />
          <YAxis domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} unit="%" width={48} />
          <Tooltip content={<ChartTooltip labelFormatter={labelFormatter} />} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          {passPercent != null && (
            <ReferenceLine
              y={passPercent}
              stroke="var(--color-danger)"
              strokeDasharray="4 4"
              label={{ value: `Pass ${passPercent}%`, position: 'insideTopRight', fontSize: 11, fill: 'var(--color-danger)' }}
            />
          )}
          {lines.map((line) => (
            <Line
              key={line.key}
              type="monotone"
              dataKey={line.key}
              name={line.name}
              stroke={line.color}
              strokeWidth={line.dashed ? 1.5 : 2.5}
              strokeDasharray={line.dashed ? '5 4' : undefined}
              dot={{ r: line.dashed ? 0 : 3 }}
              activeDot={{ r: 5 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Score histogram in 10-point bands, with bands below the pass mark in red. */
export function DistributionChart({ unit = 'student', bands, passPercent, height = 240 }) {
  if (!bands.some((b) => b.count)) return <Empty>No graded attempts yet.</Empty>;
  return (
    <div role="img" aria-label={'Score distribution: ' + bands.map((b) => `${b.label}%: ${b.count}`).join(', ')} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bands} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: grid }} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: 'var(--color-surface-muted)' }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="border border-border bg-surface px-3 py-2 text-xs shadow-lg">
                  <p className="font-semibold">{payload[0].payload.label}%</p>
                  <p>
                    {payload[0].value} {unit}{payload[0].value === 1 ? '' : 's'}
                  </p>
                </div>
              ) : null
            }
          />
          <Bar dataKey="count" name="Students" radius={0}>
            {bands.map((b) => (
              <Cell key={b.label} fill={b.to < passPercent ? 'var(--color-danger)' : 'var(--color-success)'} fillOpacity={0.8} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Grouped bars per paper: this group vs everyone. */
export function CompareBars({ data, bars, height = 260 }) {
  if (!data.length) return <Empty>No papers in this period.</Empty>;
  return (
    <div role="img" aria-label="Average score per paper" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: grid }} minTickGap={8} />
          <YAxis domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} unit="%" width={48} />
          <Tooltip cursor={{ fill: 'var(--color-surface-muted)' }} content={<ChartTooltip labelFormatter={(_, p) => p[0]?.payload.title} />} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {bars.map((bar) => (
            <Bar key={bar.key} dataKey={bar.key} name={bar.name} fill={bar.color} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
