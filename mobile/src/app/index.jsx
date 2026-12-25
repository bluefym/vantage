import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { landing } from '@/lib/guards';

export default function Index() {
  const { status, me } = useAuth();
  return <Redirect href={landing(status, me)} />;
}
