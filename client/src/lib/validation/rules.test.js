import { describe, expect, it } from 'vitest';
import { checkPassword, checkUsername, recordErrors, signUpErrors } from './rules';
import { statusOf } from '../format';

describe('account rules', () => {
  it('accepts valid usernames and rejects others', () => {
    expect(checkUsername('maya.k_01')).toBeNull();
    expect(checkUsername('ab')).toBeTruthy();
    expect(checkUsername('has space')).toBeTruthy();
  });
  it('limits passwords to 8..72 bytes', () => {
    expect(checkPassword('short')).toBeTruthy();
    expect(checkPassword('long enough')).toBeNull();
    expect(checkPassword('é'.repeat(40))).toBeTruthy();
  });
  it('flags mismatched confirmation', () => {
    const e = signUpErrors({ name: 'A', username: 'abc', email: 'a@b.co', password: 'password1', confirm_password: 'password2' });
    expect(Object.keys(e)).toEqual(['confirm_password']);
  });
});

describe('record rules', () => {
  it('keeps scores within the maximum', () => {
    expect(recordErrors('internal_mark', { semester: 3, subject: 'OS', value: 31, max_value: 30 }).value).toBeTruthy();
    expect(recordErrors('internal_mark', { semester: 3, subject: 'OS', value: 21, max_value: 30 })).toEqual({});
  });
  it('bounds SGPA and CGPA', () => {
    expect(Object.keys(recordErrors('semester_result', { semester: 2, sgpa: 11, cgpa: 7 }))).toEqual(['sgpa']);
  });
});

describe('status vocabulary', () => {
  it('maps model labels to labelled tones', () => {
    expect(statusOf('clear')).toEqual({ label: 'On track', tone: 'ok' });
    expect(statusOf(null).label).toBe('No data yet');
  });
});
