import { StyleSheet, View } from 'react-native';
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, Circle, CircleCheck, CircleDashed, CirclePlay, CreditCard, Eye, GitCompareArrows } from 'lucide-react-native';
import { statusOf, toStatus } from '@shared/format';
import { STATUS_LABELS } from '@shared/labels';
import { useTheme } from '@/lib/theme';
import { Card, Txt } from './ui';

function Pill({ icon: Icon, iconColor, borderColor, label }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={label} style={[styles.pill, { backgroundColor: colors.card, borderColor: borderColor || colors.border }]}>
      <Icon size={14} color={iconColor || colors.mutedForeground} />
      <Txt size="xs" medium style={styles.shrink}>
        {label}
      </Txt>
    </View>
  );
}

// Status is never colour-only: every badge has a text label and an icon. The label stays in the
// foreground colour for contrast; the icon and border carry the status.
const STATUS = {
  'on-track': { icon: CheckCircle2, color: 'statusOnTrack', label: STATUS_LABELS.onTrack },
  watch: { icon: Eye, color: 'statusWatch', label: STATUS_LABELS.watch },
  risk: { icon: AlertTriangle, color: 'statusRisk', label: STATUS_LABELS.risk },
  divergence: { icon: GitCompareArrows, color: 'statusDivergence', label: STATUS_LABELS.divergence },
  neutral: { icon: Circle, label: STATUS_LABELS.none },
};

export function StatusBadge({ status = 'neutral', label }) {
  const { colors } = useTheme();
  const s = STATUS[status] || STATUS.neutral;
  return <Pill icon={s.icon} iconColor={colors[s.color]} borderColor={colors[s.color]} label={label || s.label} />;
}

// Takes the API's own status words: risk, watch, clear, improving, declining and so on.
export const Badge = ({ status, label }) => <StatusBadge status={toStatus(status)} label={label || statusOf(status).label} />;

// Price and project state are not statuses, so these two stay neutral.
const PRICING = { free: { icon: CircleCheck, label: 'Free' }, freemium: { icon: CircleCheck, label: 'Free to start' }, paid: { icon: CreditCard, label: 'Paid' } };
export const PricingBadge = ({ pricing }) => <Pill {...(PRICING[pricing] || PRICING.paid)} />;

export const PROJECT_STATUS = { planned: { icon: CircleDashed, label: 'Planned' }, in_progress: { icon: CirclePlay, label: 'In progress' }, completed: { icon: CheckCircle2, label: 'Completed' } };
export const ProjectStatusBadge = ({ status }) => (PROJECT_STATUS[status] ? <Pill {...PROJECT_STATUS[status]} /> : null);

const TREND = { up: { icon: ArrowUpRight, label: 'Rising' }, down: { icon: ArrowDownRight, label: 'Falling' }, flat: { icon: ArrowRight, label: 'Steady' } };

// A single figure: label, value, unit, optional status and trend.
export function MetricCard({ label, value, unit, status, statusLabel, trend, trendLabel, hint, children }) {
  const { colors } = useTheme();
  const t = TREND[trend];
  return (
    <Card style={styles.metric}>
      <View style={styles.top}>
        <Txt size="sm" muted style={styles.shrink}>
          {label}
        </Txt>
        {status && <StatusBadge status={status} label={statusLabel} />}
      </View>
      <View style={styles.value}>
        <Txt size="metric" medium num>
          {value}
        </Txt>
        {unit && (
          <Txt size="sm" muted>
            {unit}
          </Txt>
        )}
      </View>
      {(t || hint) && (
        <View style={styles.trend}>
          {t && <t.icon size={14} color={colors.mutedForeground} />}
          <Txt size="sm" muted num style={styles.shrink}>
            {[t && (trendLabel || t.label), hint].filter(Boolean).join(' · ')}
          </Txt>
        </View>
      )}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  metric: { gap: 6 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
});
