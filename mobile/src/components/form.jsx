import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Switch as NativeSwitch, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, Check, ChevronDown, X } from 'lucide-react-native';
import { date as formatDate } from '@shared/format';
import { useTheme } from '@/lib/theme';
import { Sheet } from './Sheet';
import { Txt } from './ui';

// Label, control, then the error or, without one, the hint. Errors are read out by TalkBack.
export function Field({ label, hint, error, children }) {
  const { colors } = useTheme();
  return (
    <View style={styles.item}>
      {label && (
        <Txt size="sm" medium>
          {label}
        </Txt>
      )}
      {children}
      <View accessibilityLiveRegion="polite">
        {(error || hint) && (
          <Txt size="sm" color={error ? colors.destructive : colors.mutedForeground}>
            {error || hint}
          </Txt>
        )}
      </View>
    </View>
  );
}

export function Input({ label, hint, error, onFocus, onBlur, inputRef, multiline = false, ...props }) {
  const { theme, colors, type, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Field label={label} hint={hint} error={error}>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.mutedForeground}
        keyboardAppearance={theme}
        multiline={multiline}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.control,
          styles.input,
          multiline && styles.multiline,
          { color: colors.foreground, fontSize: type.sm, borderRadius: radius.control, backgroundColor: colors.background, borderColor: error ? colors.destructive : focused ? colors.ring : colors.input },
        ]}
      />
    </Field>
  );
}

// ---- Select ---------------------------------------------------------------------------------

// options: [{ value, label }] or, for groups, [{ group, items: [...] }]. onChange gets the value.
export function Select({ label, hint, error, value, onChange, options, placeholder = 'Choose', disabled = false, accessibilityLabel }) {
  const { colors, radius } = useTheme();
  const [open, setOpen] = useState(false);
  const flat = options.flatMap((o) => o.items || o);
  const current = flat.find((o) => String(o.value) === String(value ?? ''));
  const name = label || accessibilityLabel;

  const row = (o) => {
    const on = o === current;
    return (
      <Pressable
        key={String(o.value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        onPress={() => {
          setOpen(false);
          onChange?.(o.value);
        }}
        style={({ pressed }) => [styles.option, { borderRadius: radius.control }, pressed && { backgroundColor: colors.accent }]}
      >
        <Txt medium={on} style={styles.flex}>
          {o.label}
        </Txt>
        {on && <Check size={18} color={colors.foreground} />}
      </Pressable>
    );
  };

  return (
    <Field label={label} hint={hint} error={error}>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={name}
        accessibilityValue={{ text: current?.label || placeholder }}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.control, styles.trigger, { borderRadius: radius.control, backgroundColor: colors.background, borderColor: error ? colors.destructive : colors.input, opacity: disabled ? 0.5 : 1 }]}
      >
        <Txt muted={!current} style={styles.flex}>
          {current?.label || placeholder}
        </Txt>
        <ChevronDown size={18} color={colors.mutedForeground} />
      </Pressable>
      <Sheet open={open} title={name} onClose={() => setOpen(false)}>
        <View accessibilityRole="radiogroup">
          {options.map((o) =>
            o.items ? (
              <View key={o.group}>
                <Txt size="xs" muted style={styles.group}>
                  {o.group}
                </Txt>
                {o.items.map(row)}
              </View>
            ) : (
              row(o)
            ),
          )}
        </View>
      </Sheet>
    </Field>
  );
}

// ---- Date -----------------------------------------------------------------------------------

// Dates are plain YYYY-MM-DD text in the student's own day, never shifted through UTC.
export const toLocalDate = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
export const fromLocalDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function DateInput({ label, hint, error, value, onChange, maximumDate, clearable = true }) {
  const { colors, radius } = useTheme();
  const current = value ? toLocalDate(value) : null;
  const shown = current ? formatDate(current) : 'Choose a date';
  const open = () =>
    DateTimePickerAndroid.open({
      value: current || new Date(),
      mode: 'date',
      maximumDate,
      onValueChange: (_e, d) => onChange?.(fromLocalDate(d)),
    });
  return (
    <Field label={label} hint={hint} error={error}>
      <View style={[styles.control, styles.trigger, styles.dateRow, { borderRadius: radius.control, backgroundColor: colors.background, borderColor: error ? colors.destructive : colors.input }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{ text: shown }} onPress={open} style={styles.dateButton}>
          <CalendarDays size={18} color={colors.mutedForeground} />
          <Txt muted={!current} num style={styles.flex}>
            {shown}
          </Txt>
        </Pressable>
        {clearable && current && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} onPress={() => onChange?.('')} style={styles.square}>
            <X size={18} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>
    </Field>
  );
}

// ---- Choices --------------------------------------------------------------------------------

export function Checkbox({ label, checked = false, onChange, disabled = false }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => onChange?.(!checked)} style={[styles.choice, { opacity: disabled ? 0.5 : 1 }]}>
      <View style={[styles.box, { borderColor: checked ? colors.primary : colors.mutedForeground, backgroundColor: checked ? colors.primary : colors.background }]}>{checked && <Check size={14} color={colors.primaryForeground} />}</View>
      <Txt size="sm" style={styles.flex}>
        {label}
      </Txt>
    </Pressable>
  );
}

// With `cards` each option is a bordered card, for choices that need a line of explanation.
export function RadioGroup({ label, options, value, onChange, disabled = false, cards = false }) {
  const { colors, radius } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={cards && styles.cards}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={String(o.value)} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityHint={o.hint} accessibilityState={{ checked: on, disabled }} disabled={disabled} onPress={() => onChange?.(o.value)} style={[styles.choice, cards && [styles.cardChoice, { borderRadius: radius.box, borderColor: on ? colors.primary : colors.border, backgroundColor: colors.card }], { opacity: disabled ? 0.5 : 1 }]}>
            <View style={[styles.box, styles.round, { borderColor: on ? colors.primary : colors.mutedForeground, backgroundColor: colors.background }]}>{on && <View style={[styles.dot, { backgroundColor: colors.primary }]} />}</View>
            <View style={styles.flex}>
              <Txt size="sm">{o.label}</Txt>
              {o.hint && (
                <Txt size="sm" muted>
                  {o.hint}
                </Txt>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Switch({ label, hint, checked = false, onChange, disabled = false }) {
  const { colors } = useTheme();
  return (
    <View style={styles.choice}>
      <View style={styles.flex} importantForAccessibility="no-hide-descendants">
        <Txt size="sm" medium>
          {label}
        </Txt>
        {hint && (
          <Txt size="sm" muted>
            {hint}
          </Txt>
        )}
      </View>
      <NativeSwitch accessibilityLabel={label} accessibilityHint={hint} value={checked} onValueChange={onChange} disabled={disabled} trackColor={{ false: colors.chart3, true: colors.primary }} thumbColor={colors.background} />
    </View>
  );
}

// A row of choices that swaps the panel below it. The caller renders the panel for `value`.
// With `scroll` the row stays one line high and slides sideways, for pages where it is pinned.
export function Tabs({ tabs, value, onChange, label, scroll = false }) {
  const { colors, radius } = useTheme();
  const row = (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[styles.tabs, scroll && styles.oneLine, { borderRadius: radius.box, backgroundColor: colors.accent }]}>
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <Pressable key={t.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(t.value)} style={[styles.tab, { borderRadius: radius.control }, on && { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Txt size="sm" medium color={on ? colors.selectedForeground : colors.mutedForeground}>
              {t.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
  if (!scroll) return row;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.tabScroll} contentContainerStyle={styles.tabScrollBody}>
      {row}
    </ScrollView>
  );
}

// ---- react-hook-form ------------------------------------------------------------------------

export function TextField({ control, name, ...props }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input inputRef={field.ref} value={field.value == null ? '' : String(field.value)} onChangeText={field.onChange} onBlur={field.onBlur} {...props} error={fieldState.error?.message || props.error} />
      )}
    />
  );
}

// For Select and DateInput: <FormField control={c} name="recorded_on" as={DateInput} label="Date" />
export function FormField({ control, name, as: Component, ...props }) {
  return <Controller control={control} name={name} render={({ field, fieldState }) => <Component value={field.value} onChange={field.onChange} {...props} error={fieldState.error?.message || props.error} />} />;
}

// Copies server field errors ({ fields: { email: '...' } }) onto the form.
export function applyServerErrors(form, err) {
  for (const [k, message] of Object.entries(err?.fields || {})) form.setError(k, { type: 'server', message });
}

export const USERNAME_INPUT = { autoCapitalize: 'none', autoCorrect: false, autoComplete: 'username' };
export const PASSWORD_INPUT = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false };

const styles = StyleSheet.create({
  item: { gap: 6 },
  flex: { flex: 1 },
  control: { minHeight: 48, borderWidth: 1 },
  input: { paddingHorizontal: 12, paddingVertical: 10, fontFamily: 'Inter_400Regular' },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  dateRow: { paddingHorizontal: 0, paddingVertical: 0 },
  dateButton: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  square: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 10 },
  group: { paddingHorizontal: 8, paddingTop: 12, paddingBottom: 4 },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  cards: { gap: 8 },
  cardChoice: { borderWidth: 1, padding: 12 },
  box: { width: 20, height: 20, borderWidth: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  round: { borderRadius: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', padding: 4, gap: 4 },
  oneLine: { flexWrap: 'nowrap', flexGrow: 1 },
  tabScroll: { flexGrow: 0 },
  tabScrollBody: { flexGrow: 1 },
  tab: { flexGrow: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: 'transparent' },
});
