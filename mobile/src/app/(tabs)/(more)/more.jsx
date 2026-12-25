import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Screen } from '@/components/layout';
import { Button, Card, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { MORE } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export default function More() {
  const { colors } = useTheme();
  const { me, signOut } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <View>
        <Txt medium>{me?.user?.name}</Txt>
        <Txt size="sm" muted>
          @{me?.user?.username}
        </Txt>
      </View>
      <Card style={styles.list}>
        {MORE.map(({ name, title, icon: Icon }, i) => (
          <Pressable
            key={name}
            accessibilityRole="link"
            onPress={() => router.push(`/${name}`)}
            style={({ pressed }) => [styles.row, { borderTopColor: colors.border, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }, pressed && { backgroundColor: colors.accent }]}
          >
            <Icon size={20} color={colors.foreground} />
            <Txt style={styles.label}>{title}</Txt>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </Card>
      <Button
        variant="secondary"
        loading={busy}
        onPress={() => {
          setBusy(true);
          signOut();
        }}
      >
        Sign out
      </Button>
      {__DEV__ && (
        <Button variant="link" onPress={() => router.push('/gallery')}>
          Component gallery (development only)
        </Button>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  label: { flex: 1 },
});
