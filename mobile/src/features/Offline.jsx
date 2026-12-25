import { AuthFrame } from '@/components/layout';
import { ServerAddress } from '@/components/ServerAddress';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth';

// Signed in on this phone, but the server did not answer when the app opened.
export function Offline() {
  const { retry, retrying, signOut } = useAuth();
  return (
    <AuthFrame title="Can't reach Vantage" subtitle="Check your connection, then try again. Your saved records are safe.">
      <ServerAddress />
      <Button onPress={() => retry()} loading={retrying}>
        Try again
      </Button>
      <Button variant="link" onPress={signOut}>
        Sign out
      </Button>
    </AuthFrame>
  );
}
