import { Screen } from './layout';
import { Txt } from './ui';

// Holds a page's place until its step of the Android plan lands. Remove with the last one.
export function Upcoming() {
  return (
    <Screen>
      <Txt muted>This page is coming to the Android app. It is available now in Vantage on the web.</Txt>
    </Screen>
  );
}
