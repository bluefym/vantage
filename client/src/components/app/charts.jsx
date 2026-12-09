// Charts on the shadcn chart wrapper (Recharts underneath). Flat and solid: no gradients.
// Every chart has an accessible name and a summary sentence in text for screen readers.
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';

const STATUS_FILL = { risk: 'var(--status-risk)', watch: 'var(--status-watch)', ok: 'var(--status-on-track)', divergence: 'var(--status-divergence)' };
const DASH = ['0', '5 4', '2 3'];
const axis = { tickLine: false, axisLine: false, tickMargin: 8 };

function Frame({ ariaLabel, summary, height, config, children }) {
  return (
    <figure className="m-0">
      <ChartContainer config={config} role="img" aria-label={ariaLabel} className="aspect-auto w-full" style={{ height }}>
        {children}
      </ChartContainer>
      {summary && <figcaption className="sr-only">{summary}</figcaption>}
    </figure>
  );
}

export function TrendChart({ data, xKey, series, height = 240, domain, unit = '', reference, labelFormat, ariaLabel, summary }) {
  const config = Object.fromEntries(series.map((s, i) => [s.key, { label: s.name, color: s.color || `var(--chart-${i + 1})` }]));
  return (
    <Frame ariaLabel={ariaLabel} summary={summary} height={height} config={config}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey={xKey} {...axis} tickFormatter={labelFormat} minTickGap={16} />
        <YAxis {...axis} domain={domain || ['auto', 'auto']} width={44} />
        <ChartTooltip cursor={{ stroke: 'var(--border)' }} content={<ChartTooltipContent labelFormatter={(l) => (labelFormat ? labelFormat(l) : l)} formatter={(v, name) => (
          <span className="flex w-full justify-between gap-3">
            <span className="text-muted-foreground">{config[name]?.label || name}</span>
            <span className="font-medium tabular-nums">{v == null ? '–' : `${Number(v).toLocaleString('en-GB', { maximumFractionDigits: 2 })}${unit}`}</span>
          </span>
        )} />} />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
        {reference != null && (
          <ReferenceLine y={reference.value} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: reference.label, fill: 'var(--muted-foreground)', fontSize: 11, position: 'insideTopRight' }} />
        )}
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.key} stroke={`var(--color-${s.key})`} strokeDasharray={DASH[i % DASH.length]} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: `var(--color-${s.key})` }} connectNulls isAnimationActive={false} />
        ))}
      </LineChart>
    </Frame>
  );
}

export function HBarChart({ data, labelKey, valueKey, height, max = 100, unit = '', toneOf, reference, ariaLabel, summary, valueLabel = 'Value' }) {
  const h = height || Math.max(120, data.length * 36 + 24);
  const config = { [valueKey]: { label: valueLabel, color: 'var(--chart-1)' } };
  return (
    <Frame ariaLabel={ariaLabel} summary={summary} height={h} config={config}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }} accessibilityLayer>
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" domain={[0, max]} {...axis} />
        <YAxis type="category" dataKey={labelKey} {...axis} width={140} />
        <ChartTooltip cursor={{ fill: 'var(--accent)' }} content={<ChartTooltipContent formatter={(v) => <span className="font-medium tabular-nums">{`${Number(v).toLocaleString('en-GB', { maximumFractionDigits: 1 })}${unit}`}</span>} />} />
        {reference != null && <ReferenceLine x={reference} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
        <Bar dataKey={valueKey} barSize={14} radius={[0, 3, 3, 0]} isAnimationActive={false} fill={`var(--color-${valueKey})`}>
          {data.map((d, i) => (
            <Cell key={i} fill={(toneOf && STATUS_FILL[toneOf(d)]) || `var(--color-${valueKey})`} />
          ))}
        </Bar>
      </BarChart>
    </Frame>
  );
}

// Target vs current proficiency per skill.
export function GapChart({ data, ariaLabel, summary }) {
  const h = Math.max(140, data.length * 40 + 40);
  const config = { target_proficiency: { label: 'Target', color: 'var(--chart-3)' }, proficiency: { label: 'Current', color: 'var(--chart-1)' } };
  return (
    <Frame ariaLabel={ariaLabel} summary={summary} height={h} config={config}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }} barGap={2} accessibilityLayer>
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" domain={[0, 100]} {...axis} />
        <YAxis type="category" dataKey="name" {...axis} width={150} />
        <ChartTooltip cursor={{ fill: 'var(--accent)' }} content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="target_proficiency" fill="var(--color-target_proficiency)" barSize={8} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        <Bar dataKey="proficiency" fill="var(--color-proficiency)" barSize={8} radius={[0, 3, 3, 0]} isAnimationActive={false} />
      </BarChart>
    </Frame>
  );
}
