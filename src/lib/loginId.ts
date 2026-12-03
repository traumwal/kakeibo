/**
 * ログインID でログインするための変換。
 * Supabase の認証はメールアドレスが必要なので、ID は届かないアドレス (.invalid は
 * どこにも届かないと決められたドメイン) に置き換えて使う。メールは一切送られない。
 */
export const ID_DOMAIN = 'kakeibo.invalid';

const ID_RE = /^[a-z0-9][a-z0-9_.-]{2,31}$/;

export type LoginKey = { kind: 'id' | 'email'; email: string; error?: undefined } | { error: string };

/** 入力されたログインID (またはメールアドレス) を、Supabase に渡すメールアドレスにする */
export function toAuthEmail(input: string): LoginKey {
  const s = input.trim().toLowerCase();
  if (!s) return { error: 'ログインIDを入れてください' };
  if (s.includes('@')) return { kind: 'email', email: s };
  if (!ID_RE.test(s)) return { error: 'ログインIDは半角の英数字と _ . - で3〜32文字にしてください(最初は英数字)' };
  return { kind: 'id', email: `${s}@${ID_DOMAIN}` };
}

/** 画面に出すログイン名 (ID で作ったアカウントなら ID だけ) */
export function displayLogin(email: string): string {
  const suffix = `@${ID_DOMAIN}`;
  return email.toLowerCase().endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}
