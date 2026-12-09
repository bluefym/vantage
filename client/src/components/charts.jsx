import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, Cell } from 'recharts';

// Flat, solid charts. Neutral series by default; status colours only where they carry meaning.
const axis = { stroke: 'var(--muted)', fontSize: 12, tickLine: false, axisLine: { stroke: 'var(--border)' } };

function ChartTooltip({ active, payload, label, unit = '', labelFormat }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass glass-shadow rounded-md px-3 py-2 text-xs">
      <p className="mb-1 font-medium">{labelFormat ? labelFormat(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="num flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />
          {p.name}: {p.value == null ? '–' : `${Number(p.value).toLocaleString('en-GB', { maximumFractionDigits: 2 })}${unit}`}
        </p>
      ))}
    </div>
  );
}

const DASH = ['0', '5 4', '2 3'];

export function TrendChart({ data, xKey, series, height = 240, domain, unit, reference, labelFormat, ariaLabel }) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey={xKey} {...axis} tickFormatter={labelFormat} minTickGap={16} />
          <YAxis {...axis} domain={domain || ['auto', 'auto']} width={44} />
          <Tooltip content={<ChartTooltip unit={unit} labelFormat={labelFormat} />} cursor={{ stroke: 'var(--border)' }} />
          {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />}
          {reference != null && <ReferenceLine y={reference.value} stroke="var(--muted)" strokeDasharray="4 4" label={{ value: reference.label, fill: 'var(--muted)', fontSize: 11, position: 'insideTopRight' }} />}
          {series.map((s, i) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color || (i === 0 ? 'var(--chart-1)' : 'var(--chart-2)')}
              strokeDasharray={DASH[i % DASH.length]}
              strokeWidth={2}
              dot={{ r: 3, strokeWidth: 0, fill: s.color || (i === 0 ? 'var(--chart-1)' : 'var(--chart-2)') }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HBarChart({ data, labelKey, valueKey, height, max = 100, unit = '', toneOf, reference, ariaLabel }) {
  const h = height || Math.max(120, data.length * 36 + 24);
  const color = { risk: 'var(--risk)', watch: 'var(--watch)', ok: 'var(--ok)', divergence: 'var(--divergence)' };
  return (
    <div role="img" aria-label={ariaLabel} style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
          <XAxis type="number" domain={[0, max]} {...axis} />
          <YAxis type="category" dataKey={labelKey} {...axis} width={140} />
          <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: 'var(--surface-2)' }} />
          {reference != null && <ReferenceLine x={reference} stroke="var(--muted)" strokeDasharray="4 4" />}
          <Bar dataKey={valueKey} name="Value" barSize={14} radius={[0, 3, 3, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={(toneOf && color[toneOf(d)]) || 'var(--chart-1)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Required vs current proficiency per skill.
export function GapChart({ data, ariaLabel }) {
  const h = Math.max(140, data.length * 40 + 40);
  return (
    <div role="img" aria-label={ariaLabel} style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }} barGap={2}>
          <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} {...axis} />
          <YAxis type="category" dataKey="name" {...axis} width={150} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--surface-2)' }} />
          <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
          <Bar dataKey="target_proficiency" name="Target" fill="var(--chart-2)" barSize={8} radius={[0, 3, 3, 0]} isAnimationActive={false} />
          <Bar dataKey="proficiency" name="Current" fill="var(--chart-1)" barSize={8} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
