import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Pressable, StyleSheet } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';
import { Txt } from './ui';

const TAP_MS = 250;
const RESET_MS = 1500;

// Press and hold in place of a confirmation pop-up. A quick tap explains what to do instead of
// acting. Without children it is an icon button and needs an accessibilityLabel. TalkBack users get a Confirm entry in the actions menu, since holding is awkward there.
export function HoldConfirm({ children, doneLabel = 'Done', onHold, tone = 'danger', icon: Icon, disabled = false, busy = false, holdTime = 1500, hint = 'Press and hold to confirm.', style, accessibilityLabel }) {
  const { colors, radius } = useTheme();
  const [done, setDone] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const started = useRef(null);
  const timers = useRef({});
  const off = disabled || busy;

  const fill = useCallback(
    (toValue, duration) => Animated.timing(progress, { toValue, duration, easing: toValue ? Easing.linear : Easing.out(Easing.cubic), useNativeDriver: true }).start(),
    [progress],
  );

  const cancel = useCallback(() => {
    if (!timers.current.hold) return;
    clearTimeout(timers.current.hold);
    timers.current.hold = null;
    fill(0, 200);
  }, [fill]);

  const confirm = () => {
    timers.current.hold = null;
    setDone(true);
    onHold?.();
    timers.current.reset = setTimeout(() => {
      setDone(false);
      fill(0, 200);
    }, RESET_MS);
  };

  const begin = () => {
    if (off || done) return;
    started.current = Date.now();
    fill(1, holdTime);
    timers.current.hold = setTimeout(confirm, holdTime);
  };

  // onPress only fires when the finger lifts on the button, so sliding off is never a tap.
  const tapped = () => {
    const held = started.current === null ? 0 : Date.now() - started.current;
    started.current = null;
    if (!off && !done && held < TAP_MS) toast(hint);
  };

  useEffect(() => {
    if (off) cancel();
  }, [off, cancel]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s !== 'active' && cancel());
    const all = timers.current;
    return () => {
      sub.remove();
      clearTimeout(all.hold);
      clearTimeout(all.reset);
    };
  }, [cancel]);

  // Black and white in every style, filling with grey. The text keeps AA contrast on both the base and the fill.
  const danger = tone === 'danger';
  const text = danger ? colors.background : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={hint}
      accessibilityState={{ disabled: off, busy }}
      accessibilityActions={off ? [] : [{ name: 'confirm', label: 'Confirm' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'confirm' && !off && !done) {
          cancel();
          fill(1, 0);
          confirm();
        }
      }}
      disabled={off}
      onPressIn={begin}
      onPressOut={cancel}
      onPress={tapped}
      style={[styles.button, { borderRadius: radius.control, backgroundColor: danger ? colors.foreground : colors.secondary, borderColor: danger ? colors.foreground : colors.border, opacity: off ? 0.5 : 1 }, style]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, { backgroundColor: danger ? colors.mutedForeground : colors.chart3, transform: [{ scaleX: progress }] }]} />
      {done && !children ? <Check size={16} color={text} /> : Icon && !done && <Icon size={16} color={text} />}
      {children && (
        <Txt size="sm" medium color={text} style={styles.text}>
          {done ? doneLabel : children}
        </Txt>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, overflow: 'hidden' },
  fill: { transformOrigin: 'left' },
  text: { textAlign: 'center', flexShrink: 1 },
});
