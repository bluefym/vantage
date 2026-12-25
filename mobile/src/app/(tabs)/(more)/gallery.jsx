import { Redirect } from 'expo-router';
import { Gallery } from '@/features/Gallery';

export default __DEV__ ? Gallery : () => <Redirect href="/more" />;
