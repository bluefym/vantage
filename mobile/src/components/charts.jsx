// The app's three charts. Flat, solid fills only. Each one is read out as a single sentence.
import { useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { num } from '@shared/format';
import { domainOf, isNumber, linePath, ticks, visibleLabels } from '@/lib/chart-math';
import { useTheme } from '@/lib/theme';
import { Txt } from './ui';

const DASH = [undefined, '5 4', '2 3'];
const show = (v, unit = '') => (isNumber(v) ? `${Number(v).toLocaleString('en-GB', { maximumFractionDigits: 2 })}${unit}` : '–');
const sentence = (label, summary) => [label, summary].filter(Boolean).join('. ');

function Legend({ items }) {
  return (
    <View style={styles.legend}>
      {items.map((s) => (
        <View key={s.label} style={styles.legendItem}>
          {s.line ? (
            <Svg width={18} height={8}>
              <Line x1={0} x2={18} y1={4} y2={4} stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} />
            </Svg>
          ) : (
            <View style={[styles.swatch, { backgroundColor: s.color }]} />
          )}
          <Txt size="xs" muted>
            {s.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

// Lines over time. Touching the chart shows the values at the nearest point.
export function TrendChart({ data, xKey, series, height = 240, domain, unit = '', reference, labelFormat = String, ariaLabel, summary }) {
  const { colors, type, font: fonts } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(null);
  const palette = [colors.chart1, colors.chart2, colors.chart3];
  const lines = series.map((s, i) => ({ ...s, color: s.color || palette[i % 3], dash: DASH[i % 3] }));

  // SVG text ignores the phone's font size, so it is applied here, within what the axis can hold.
  const font = (type.xs - 2) * Math.min(PixelRatio.getFontScale(), 1.5);
  const box = { left: font * 3.2, right: width - 12, top: font, bottom: height - font * 2 };
  const [lo, hi] = domainOf(data, series.map((s) => s.key), domain, reference?.value);
  const x = (i) => (data.length === 1 ? (box.left + box.right) / 2 : box.left + 8 + (i / (data.length - 1)) * (box.right - box.left - 16));
  const y = (v) => box.bottom - ((Number(v) - lo) / (hi - lo)) * (box.bottom - box.top);
  const text = { fill: colors.mutedForeground, fontSize: font, fontFamily: fonts.body };
  const labels = visibleLabels(data.length, box.right - box.left, font * 5.5);
  const at = picked !== null && picked < data.length ? picked : null;

  const pick = (e) => {
    const px = e.nativeEvent.locationX;
    let best = 0;
    data.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setPicked(best === at ? null : best);
  };

  return (
    <View style={styles.stack}>
      <Pressable accessible accessibilityRole="image" accessibilityLabel={sentence(ariaLabel, summary)} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={pick} style={{ height }}>
        {width > 0 && data.length > 0 && (
          <Svg width={width} height={height} pointerEvents="none">
            {ticks(lo, hi).map((t) => (
              <G key={t}>
                <Line x1={box.left} x2={box.right} y1={y(t)} y2={y(t)} stroke={colors.chartGrid} strokeWidth={1} />
                <SvgText {...text} x={box.left - 6} y={y(t) + font * 0.35} textAnchor="end">
                  {show(t)}
                </SvgText>
              </G>
            ))}
            {labels.map((i) => (
              <SvgText key={i} {...text} x={x(i)} y={height - font * 0.4} textAnchor={data.length > 1 && i === data.length - 1 ? 'end' : data.length > 1 && i === 0 ? 'start' : 'middle'}>
                {labelFormat(data[i][xKey])}
              </SvgText>
            ))}
            {at !== null && <Line x1={x(at)} x2={x(at)} y1={box.top} y2={box.bottom} stroke={colors.mutedForeground} strokeWidth={1} />}
            {reference && (
              <G>
                <Line x1={box.left} x2={box.right} y1={y(reference.value)} y2={y(reference.value)} stroke={colors.mutedForeground} strokeDasharray="4 4" />
                <SvgText {...text} x={box.right} y={y(reference.value) - 4} textAnchor="end">
                  {reference.label}
                </SvgText>
              </G>
            )}
            {lines.map((s) => {
              const points = data.map((d, i) => ({ v: d[s.key], i })).filter((p) => isNumber(p.v)).map((p) => ({ x: x(p.i), y: y(p.v) }));
              return (
                <G key={s.key}>
                  <Path d={linePath(points)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} />
                  {points.map((p) => (
                    <Circle key={p.x} cx={p.x} cy={p.y} r={3} fill={s.color} />
                  ))}
                </G>
              );
            })}
          </Svg>
        )}
      </Pressable>
      {at !== null && (
        <Txt size="xs" num accessibilityLiveRegion="polite">
          {labelFormat(data[at][xKey])}: {lines.map((s) => `${s.name} ${show(data[at][s.key], unit)}`).join(', ')}
        </Txt>
      )}
      {lines.length > 1 && <Legend items={lines.map((s) => ({ label: s.name, color: s.color, dash: s.dash, line: true }))} />}
    </View>
  );
}

const GRID = [0, 25, 50, 75, 100];

// Shared by the two bar charts: a name, its bars on a common scale, and the figure at the end.
function BarRows({ rows, max, label }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      {rows.map((r) => (
        <View key={r.key} style={styles.row}>
          <Txt size="xs" muted style={styles.rowName}>
            {r.name}
          </Txt>
          <View style={styles.track}>
            {GRID.map((g) => (
              <View key={g} style={[styles.grid, { left: `${g}%`, backgroundColor: colors.chartGrid }]} />
            ))}
            {r.bars.map((b, i) => (
              <View key={i} testID="bar" style={{ width: `${Math.max(0, Math.min(100, ((Number(b.value) || 0) * 100) / max))}%`, height: b.height, backgroundColor: b.color, borderTopRightRadius: 3, borderBottomRightRadius: 3 }} />
            ))}
          </View>
          <Txt size="xs" medium num style={styles.rowValue}>
            {r.text}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const TONE = { risk: 'statusRisk', watch: 'statusWatch', ok: 'statusOnTrack', divergence: 'statusDivergence' };

export function HBarChart({ data, labelKey, valueKey, max = 100, unit = '', toneOf, ariaLabel, summary }) {
  const { colors } = useTheme();
  const rows = data.map((d, i) => ({
    key: `${d[labelKey]}-${i}`,
    name: d[labelKey],
    text: isNumber(d[valueKey]) ? `${num(d[valueKey], Number(d[valueKey]) % 1 ? 1 : 0)}${unit}` : '–',
    bars: [{ value: d[valueKey], height: 14, color: colors[TONE[toneOf?.(d)]] || colors.chart1 }],
  }));
  return <BarRows rows={rows} max={max} label={sentence(ariaLabel, summary)} />;
}

// Target and current proficiency per skill.
export function GapChart({ data, ariaLabel, summary }) {
  const { colors } = useTheme();
  const rows = data.map((d) => ({
    key: d.skill_id ?? d.name,
    name: d.name,
    text: `${num(d.proficiency)} of ${num(d.target_proficiency)}`,
    bars: [
      { value: d.target_proficiency, height: 8, color: colors.chart3 },
      { value: d.proficiency, height: 8, color: colors.chart1 },
    ],
  }));
  return (
    <View style={styles.stack}>
      <BarRows rows={rows} max={100} label={sentence(ariaLabel, summary)} />
      <Legend
        items={[
          { label: 'Target', color: colors.chart3 },
          { label: 'Current', color: colors.chart1 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  rowName: { width: '30%', paddingVertical: 9 },
  track: { flex: 1, justifyContent: 'center', gap: 2, paddingVertical: 8 },
  grid: { position: 'absolute', top: 0, bottom: 0, width: 1 },
  rowValue: { minWidth: 64, textAlign: 'right', paddingVertical: 9 },
});
