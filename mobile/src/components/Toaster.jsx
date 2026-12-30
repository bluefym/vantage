import { useEffect, useId, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { dismissToast, getToast, subscribeToast } from '@/lib/toast';
import { Button, Txt } from './ui';

const ICON = { risk: [AlertTriangle, 'statusRisk'], ok: [CheckCircle2, 'statusOnTrack'], neutral: [Info, 'foreground'] };

// An open sheet is its own Android window above the app, so it brings its own toaster. Only the
// newest one shows the toast.
let hosts = [];
const hostListeners = new Set();
const setHosts = (next) => {
  hosts = next;
  hostListeners.forEach((fn) => fn());
};
const subscribeHosts = (fn) => {
  hostListeners.add(fn);
  return () => hostListeners.delete(fn);
};

export function Toaster({ offset = 72 }) {
  const { colors, radius, designStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const id = useId();
  const item = useSyncExternalStore(subscribeToast, getToast);
  const onTop = useSyncExternalStore(subscribeHosts, () => hosts[hosts.length - 1] === id);
  useEffect(() => {
    setHosts([...hosts, id]);
    return () => setHosts(hosts.filter((h) => h !== id));
  }, [id]);

  const [Icon, color] = ICON[item?.tone] || ICON.neutral;
  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite" style={[styles.host, { bottom: insets.bottom + offset }]}>
      {item && onTop && (
        <View key={item.id} style={[styles.toast, { borderRadius: radius.box, elevation: designStyle === 'x' ? 0 : 3, backgroundColor: colors.glassSolid, borderColor: colors.border }]}>
          <Icon size={16} color={colors[color]} />
          <Txt size="sm" style={styles.message}>
            {item.message}
          </Txt>
          {item.action && (
            <Button
              onPress={() => {
                dismissToast();
                item.action.onClick?.();
              }}
            >
              {item.action.label}
            </Button>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: { width: '100%', maxWidth: 400, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, padding: 16 },
  message: { flex: 1 },
});
