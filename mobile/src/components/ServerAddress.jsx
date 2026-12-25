import { useState } from 'react';
import { CAN_CHANGE_SERVER, getServer, setServer } from '@/lib/server';
import { Input } from './form';

// Wi-Fi build only: where the Vantage server is. Saved as it is typed.
export function ServerAddress() {
  const [text, setText] = useState(() => (getServer() || '').replace(/^http:\/\//, ''));
  const [valid, setValid] = useState(() => Boolean(getServer()));
  if (!CAN_CHANGE_SERVER) return null;
  return (
    <Input
      label="Server address"
      value={text}
      onChangeText={(v) => {
        setText(v);
        setValid(Boolean(setServer(v)));
      }}
      placeholder="192.168.1.20:4000"
      keyboardType="url"
      autoCapitalize="none"
      autoCorrect={false}
      error={text && !valid ? 'Enter an address such as 192.168.1.20:4000.' : undefined}
      hint="The address of the computer running Vantage, on the same Wi-Fi."
    />
  );
}
