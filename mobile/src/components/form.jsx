import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Txt } from './ui';

// A labelled input. The hint gives way to the error, which TalkBack reads out.
export function Input({ label, hint, error, invalid = Boolean(error), onFocus, onBlur, inputRef, ...props }) {
  const { theme, colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.item}>
      <Txt size="sm" medium>
        {label}
      </Txt>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.mutedForeground}
        keyboardAppearance={theme}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: invalid ? colors.destructive : focused ? colors.ring : colors.input }]}
      />
      <View accessibilityLiveRegion="polite">
        {error ? (
          <Txt size="xs" color={colors.destructive}>
            {error}
          </Txt>
        ) : (
          Boolean(hint) && (
            <Txt size="xs" muted>
              {hint}
            </Txt>
          )
        )}
      </View>
    </View>
  );
}

export function TextField({ control, name, ...props }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input inputRef={field.ref} value={field.value ?? ''} onChangeText={field.onChange} onBlur={field.onBlur} {...props} error={fieldState.error?.message || props.error} />
      )}
    />
  );
}

// Copies server field errors ({ fields: { email: '...' } }) onto the form.
export function applyServerErrors(form, err) {
  for (const [k, message] of Object.entries(err?.fields || {})) form.setError(k, { type: 'server', message });
}

export const USERNAME_INPUT = { autoCapitalize: 'none', autoCorrect: false, autoComplete: 'username' };
export const PASSWORD_INPUT = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false };

const styles = StyleSheet.create({
  item: { gap: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontFamily: 'Inter_400Regular' },
});
