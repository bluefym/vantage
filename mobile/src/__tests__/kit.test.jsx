import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GapChart, HBarChart, TrendChart } from '@/components/charts';
import { DateInput, Select } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Toaster } from '@/components/Toaster';
import { Gallery } from '@/features/Gallery';
import { ThemeProvider } from '@/lib/theme';
import { dismissToast } from '@/lib/toast';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const show = (ui) =>
  render(
    <ThemeProvider>
      {ui}
      <Toaster />
    </ThemeProvider>,
  );

describe('hold to confirm', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(async () => {
    await act(async () => dismissToast());
    jest.useRealTimers();
  });
  const wait = (ms) => act(async () => jest.advanceTimersByTime(ms));
  const button = () => screen.getByRole('button', { name: /Delete|Deleted/ });

  test('a full hold acts once; a short one does not', async () => {
    const onHold = jest.fn();
    await show(<HoldConfirm onHold={onHold} doneLabel="Deleted">Delete</HoldConfirm>);
    await fireEvent(button(), 'pressIn');
    await wait(1000);
    await fireEvent(button(), 'pressOut');
    await wait(3000);
    expect(onHold).not.toHaveBeenCalled();

    await fireEvent(button(), 'pressIn');
    await wait(1600);
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Deleted')).toBeTruthy();
    await fireEvent(button(), 'pressOut');
    await wait(2000);
    expect(screen.getByText('Delete')).toBeTruthy();
    expect(onHold).toHaveBeenCalledTimes(1);
  });

  test('a tap shows the hint, and TalkBack can confirm', async () => {
    const onHold = jest.fn();
    await show(<HoldConfirm onHold={onHold} hint="Press and hold to delete.">Delete</HoldConfirm>);
    await fireEvent(button(), 'pressIn');
    await wait(80);
    await fireEvent(button(), 'pressOut');
    await fireEvent.press(button());
    expect(screen.getByText('Press and hold to delete.')).toBeTruthy();
    expect(onHold).not.toHaveBeenCalled();

    await fireEvent(button(), 'accessibilityAction', { nativeEvent: { actionName: 'confirm' } });
    expect(onHold).toHaveBeenCalledTimes(1);
  });

  test('nothing happens while disabled', async () => {
    const onHold = jest.fn();
    await show(<HoldConfirm onHold={onHold} disabled>Delete</HoldConfirm>);
    await fireEvent(button(), 'pressIn');
    await wait(2000);
    expect(onHold).not.toHaveBeenCalled();
  });
});

test('select opens its options and returns the chosen value', async () => {
  const onChange = jest.fn();
  const options = [{ value: '', label: 'Any' }, { group: 'Levels', items: [{ value: 'beginner', label: 'Beginner' }, { value: 'advanced', label: 'Advanced' }] }];
  await show(<Select label="Level" value="beginner" options={options} onChange={onChange} />);
  await fireEvent.press(screen.getByRole('combobox', { name: 'Level' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Advanced' }));
  expect(onChange).toHaveBeenCalledWith('advanced');
});

test('dates keep the day the student picked', async () => {
  function Host() {
    const [v, setV] = useState('2026-03-01');
    return <DateInput label="Date" value={v} onChange={setV} />;
  }
  await show(<Host />);
  await fireEvent.press(screen.getByRole('button', { name: 'Date' }));
  const args = DateTimePickerAndroid.open.mock.calls[0][0];
  expect([args.value.getMonth(), args.value.getDate()]).toEqual([2, 1]);
  await act(async () => args.onValueChange({}, new Date(2026, 1, 28, 0, 5)));
  expect(screen.getByText('28 Feb 2026')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Date' }));
  expect(screen.getByText('Choose a date')).toBeTruthy();
});

describe('charts', () => {
  test('a trend reads as a sentence and shows the values at a touched point', async () => {
    const data = [{ s: 1, a: 80 }, { s: 2, a: null }, { s: 3, a: 71.5 }];
    await show(<TrendChart data={data} xKey="s" labelFormat={(s) => `Sem ${s}`} series={[{ key: 'a', name: 'Attendance' }]} domain={[0, 100]} unit="%" ariaLabel="Attendance by semester" summary="It fell to 71.5%." />);
    const chart = screen.getByRole('image', { name: 'Attendance by semester. It fell to 71.5%.' });
    await fireEvent(chart, 'layout', { nativeEvent: { layout: { width: 320, height: 240 } } });
    await fireEvent.press(chart, { nativeEvent: { locationX: 315 } });
    expect(screen.getByText('Sem 3: Attendance 71.5%')).toBeTruthy();
    await fireEvent.press(chart, { nativeEvent: { locationX: 170 } });
    expect(screen.getByText('Sem 2: Attendance –')).toBeTruthy();
  });

  test('bars are to scale, stay inside the track and print their figures', async () => {
    const widths = () => screen.getAllByTestId('bar', { includeHiddenElements: true }).map((b) => StyleSheet.flatten(b.props.style).width);
    await show(<HBarChart data={[{ n: 'Maths', p: 46 }, { n: 'Networks', p: 120 }, { n: 'Physics', p: null }]} labelKey="n" valueKey="p" unit="%" ariaLabel="Marks" />);
    expect(widths()).toEqual(['46%', '100%', '0%']);
    expect(screen.getByText('46%')).toBeTruthy();
    await screen.unmount();
    await show(<GapChart data={[{ name: 'Python', proficiency: 58, target_proficiency: 85 }]} ariaLabel="Gaps" />);
    expect(widths()).toEqual(['85%', '58%']);
    expect(screen.getByText('58 of 85')).toBeTruthy();
  });
});

test('every kit piece renders in the gallery', async () => {
  await show(<Gallery />);
  await fireEvent.press(screen.getByRole('button', { name: 'Open sheet' }));
  expect(screen.getByText('Start now, or do it later?')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Do it later' }));
  expect(screen.getAllByText('Added to your list')).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  for (const [tab, text] of [['Status', 'Job skills'], ['Charts', 'Skills to build']]) {
    await fireEvent.press(screen.getByRole('tab', { name: tab }));
    expect(screen.getByText(text)).toBeTruthy();
  }
});
