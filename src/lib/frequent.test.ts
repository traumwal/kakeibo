import { describe, expect, it } from 'vitest';
import { frequentShops } from './frequent';
import type { Expense } from '../types';

const exp = (p: Partial<Expense>): Expense => ({ id: Math.random().toString(), date: '2026-11-05', amount: 500, category: '外食', ...p });

describe('よく使うメモ', () => {
  it('回数の多い順に並べ、分類と支払い方法は最後の記録に合わせる', () => {
    const list = frequentShops([
      exp({ memo: 'ランチ', date: '2026-11-01', payment: '現金' }),
      exp({ memo: 'ランチ', date: '2026-11-03', category: '食費', payment: 'JCB' }),
      exp({ memo: '漫画', date: '2026-11-04', category: '書籍' }),
      exp({ memo: '古い', date: '2026-01-01' }),
    ], '2026-11-10');
    expect(list).toEqual([
      { shop: 'ランチ', category: '食費', payment: 'JCB', count: 2 },
      { shop: '漫画', category: '書籍', payment: undefined, count: 1 },
    ]);
  });
});
