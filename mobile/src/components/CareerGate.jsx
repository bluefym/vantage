import { Redirect, usePathname } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { waitsForCareer } from '@/lib/guards';

export function CareerGate({ children }) {
  const { me } = useAuth();
  const pathname = usePathname();
  return waitsForCareer(me, pathname) ? <Redirect href="/onboarding/career" /> : children;
}
