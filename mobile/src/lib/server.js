import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const KEY = 'vantage_server';
const { variant = 'lan', apiUrl = '' } = Constants.expoConfig?.extra ?? {};

// Only the Wi-Fi build lets the student say where the server is.
export const CAN_CHANGE_SERVER = variant === 'lan';

// "192.168.1.20" -> "http://192.168.1.20:4000". Null when it is not a usable address.
export function normaliseServer(text) {
  const m = /^(https?:\/\/)?([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::(\d{1,5}))?\/*$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const [, scheme, host, port] = m;
  if (port && (Number(port) < 1 || Number(port) > 65535)) return null;
  const suffix = port ? `:${port}` : scheme ? '' : ':4000';
  return `${(scheme || 'http://').toLowerCase()}${host.toLowerCase()}${suffix}`;
}

// While developing, the API usually runs on the same PC as the Expo server.
function initial() {
  if (!CAN_CHANGE_SERVER) return normaliseServer(apiUrl);
  const devHost = __DEV__ ? Constants.expoConfig?.hostUri?.split(':')[0] : null;
  return normaliseServer(SecureStore.getItem(KEY)) || normaliseServer(apiUrl) || normaliseServer(devHost);
}

let server = initial();
export const getServer = () => server;

export function setServer(text) {
  if (!CAN_CHANGE_SERVER) return server;
  server = normaliseServer(text);
  if (server) SecureStore.setItem(KEY, server);
  return server;
}
