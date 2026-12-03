import { describe, expect, it } from 'vitest';
import { displayLogin, toAuthEmail } from './loginId';

describe('toAuthEmail', () => {
  it('turns an ID into an undeliverable address', () => {
    expect(toAuthEmail(' Taro_01 ')).toEqual({ kind: 'id', email: 'taro_01@kakeibo.invalid' });
  });
  it('keeps email addresses as they are', () => {
    expect(toAuthEmail('a@b.jp')).toEqual({ kind: 'email', email: 'a@b.jp' });
  });
  it('rejects IDs that are too short or have other characters', () => {
    expect(toAuthEmail('ab').error).toBeTruthy();
    expect(toAuthEmail('たろう').error).toBeTruthy();
    expect(toAuthEmail('-abc').error).toBeTruthy();
    expect(toAuthEmail('').error).toBeTruthy();
  });
});

describe('displayLogin', () => {
  it('shows only the ID for ID accounts', () => {
    expect(displayLogin('taro@kakeibo.invalid')).toBe('taro');
    expect(displayLogin('a@b.jp')).toBe('a@b.jp');
  });
});
