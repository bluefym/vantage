import { useEffect, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { Toaster } from './Toaster';
import { Txt } from './ui';

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setReduced(Boolean(v)));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return reduced;
}

// The web app's dialogs become bottom sheets. Android's back button closes the sheet first.
export function Sheet({ open, title, description, onClose, children, footer }) {
  const { colors, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  return (
    <Modal visible={Boolean(open)} transparent statusBarTranslucent navigationBarTranslucent animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no" onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View style={[styles.sheet, { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, marginTop: insets.top + 24, paddingBottom: insets.bottom + 16, backgroundColor: colors.glassSolid, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.heading}>
              <Txt size="lg" medium accessibilityRole="header">
                {title}
              </Txt>
              {description && (
                <Txt size="sm" muted>
                  {description}
                </Txt>
              )}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
              <X size={20} color={colors.foreground} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </View>
        <Toaster offset={16} />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { flexShrink: 1, width: '100%', maxWidth: 640, alignSelf: 'center', borderWidth: 1, borderBottomWidth: 0, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 16, paddingRight: 4 },
  heading: { flex: 1, gap: 4, paddingTop: 10 },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: 16, gap: 16 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
});
