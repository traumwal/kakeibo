import { describe, expect, it } from 'vitest';
import {
  billingDateInMonth, categoryBreakdown, sortGroups, type LedgerItem, categoryTotals, friendBalances, isActiveInMonth, monthSummary, monthlyAmount, monthlyTrend,
  nextBillingDate, reviewCandidates, SUBSCRIPTION_LABEL, amountInMonth, turnOff, turnOn, isOn, markUsed, usesInLast, monthsOfYear, yearTrend,
  axisTicks, billingDatesInMonth, shiftBilling, undoLastShift, defaultShiftFrom, alignStartDate,
  subscriptionYear, countedExpenses, lastChargeIfOff,
} from './calc';
import { emptyData } from './storage';
import type { Expense, Subscription } from '../types';

const sub = (p: Partial<Subscription>): Subscription => ({
  id: p.name ?? 's', name: 's', amount: 1000, cycle: 'monthly', billingDay: 10, category: 'サブスク', startDate: '2026-01-01', ...p,
});
const exp = (p: Partial<Expense>): Expense => ({ id: Math.random().toString(), date: '2026-11-05', amount: 1000, category: '外食', ...p });

describe('サブスクの金額', () => {
  it('年払いは12で割って月額換算する', () => {
    expect(monthlyAmount(sub({ amount: 12000, cycle: 'yearly' }))).toBe(1000);
    expect(monthlyAmount(sub({ amount: 980 }))).toBe(980);
  });

  it('開始前と解約後の月は集計しない', () => {
    const s = sub({ startDate: '2026-03-15', endDate: '2026-06-10' });
    expect(isActiveInMonth(s, '2026-02')).toBe(false);
    expect(isActiveInMonth(s, '2026-03')).toBe(true);
    expect(isActiveInMonth(s, '2026-06')).toBe(true);
    expect(isActiveInMonth(s, '2026-07')).toBe(false);
  });

  it('次回請求日: 今月の請求日を過ぎたら翌月、短い月は月末に丸める', () => {
    expect(nextBillingDate(sub({ billingDay: 20 }), '2026-11-12')).toBe('2026-11-20');
    expect(nextBillingDate(sub({ billingDay: 5 }), '2026-11-12')).toBe('2026-12-05');
    expect(nextBillingDate(sub({ billingDay: 31 }), '2026-02-10')).toBe('2026-02-28');
    expect(nextBillingDate(sub({ cycle: 'yearly', startDate: '2025-04-01', billingDay: 1 }), '2026-11-12')).toBe('2027-04-01');
    expect(nextBillingDate(sub({ endDate: '2026-10-01' }), '2026-11-12')).toBeNull();
  });
});

describe('月の集計', () => {
  const data = {
    ...emptyData(),
    subscriptions: [sub({ name: 'a', amount: 1500 }), sub({ name: 'b', amount: 6000, cycle: 'yearly' })],
    expenses: [exp({ amount: 3000 }), exp({ amount: 1500, category: '食費' }), exp({ date: '2026-10-30', amount: 9999 })],
  };

  it('固定費と日々の支出の合計', () => {
    expect(monthSummary(data, '2026-11')).toEqual({ ym: '2026-11', subscriptions: 2000, expenses: 4500, total: 6500 });
  });

  it('推移は古い順に n ヶ月', () => {
    const t = monthlyTrend(data, '2026-11', 3);
    expect(t.map((m) => m.ym)).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(t[1].expenses).toBe(9999);
  });

  it('カテゴリ別は金額の大きい順で、サブスクは1本にまとめる', () => {
    const c = categoryTotals({ ...data, settings: { ...data.settings, budgets: { 外食: 2500 } } }, '2026-11');
    expect(c.map((x) => x.category)).toEqual(['外食', SUBSCRIPTION_LABEL, '食費']);
    expect(c[0].budget).toBe(2500);
  });
});

describe('友達との貸し借り', () => {
  const friends = [{ id: 'f1', name: 'A' }, { id: 'f2', name: 'B' }];
  it('立て替え(貸し・借り)と返済を合算する', () => {
    const expenses = [
      exp({ settlements: [{ friendId: 'f1', type: 'friendPaid', amount: 3000 }] }),
      exp({ settlements: [{ friendId: 'f1', type: 'iPaid', amount: 1000 }, { friendId: 'f2', type: 'iPaid', amount: 1000 }] }),
    ];
    const repayments = [
      { id: 'r1', friendId: 'f1', date: '2026-11-10', amount: 500, direction: 'paidBack' as const },
      { id: 'r2', friendId: 'f2', date: '2026-11-10', amount: 1000, direction: 'receivedBack' as const },
    ];
    const b = friendBalances(friends, expenses, repayments);
    expect(b.find((x) => x.friend.id === 'f1')!.balance).toBe(-1500); // 1500円借りている
    expect(b.find((x) => x.friend.id === 'f2')!.balance).toBe(0); // 精算済み
  });
});

describe('友達が立て替えてくれた分は返したときに計上', () => {
  const pb = (date: string, amount: number) => ({ id: date + amount, friendId: 'f1', date, amount, direction: 'paidBack' as const });
  const lunch = exp({ id: 'lunch', date: '2026-10-20', amount: 1200, category: '外食', settlements: [{ friendId: 'f1', type: 'friendPaid', amount: 1200 }] });

  it('借りている間は数えず、返した日に元の分類で数える', () => {
    const data = { ...emptyData(), expenses: [lunch] };
    expect(monthSummary(data, '2026-10').expenses).toBe(0);
    const paid = { ...data, repayments: [pb('2026-11-03', 1200)] };
    expect(monthSummary(paid, '2026-10').expenses).toBe(0);
    expect(monthSummary(paid, '2026-11').expenses).toBe(1200);
    const g = categoryBreakdown(paid, '2026-11').find((x) => x.category === '外食')!;
    expect(g.items).toEqual([expect.objectContaining({ date: '2026-11-03', amount: 1200, repaid: true })]);
  });

  it('分けて返したら、古い借りから順に充てる', () => {
    const coffee = exp({ id: 'coffee', date: '2026-10-25', amount: 500, category: 'カフェ', settlements: [{ friendId: 'f1', type: 'friendPaid', amount: 500 }] });
    const c = countedExpenses([coffee, lunch], [pb('2026-11-01', 1000), pb('2026-12-01', 1000)]);
    expect(c.map((x) => [x.expense.id, x.date, x.amount])).toEqual([
      ['lunch', '2026-11-01', 1000],
      ['lunch', '2026-12-01', 200],
      ['coffee', '2026-12-01', 500],
    ]);
  });

  it('自分がその友達の分を立て替えて相殺したら、その日に数える', () => {
    const dinner = exp({ id: 'dinner', date: '2026-11-10', amount: 1500, total: 3000, settlements: [{ friendId: 'f1', type: 'iPaid', amount: 1500 }] });
    const c = countedExpenses([lunch, dinner]);
    expect(c.map((x) => [x.expense.id, x.date, x.amount])).toEqual([
      ['dinner', '2026-11-10', 1500],
      ['lunch', '2026-11-10', 1200],
    ]);
  });

  it('先に貸していた分があれば、借りた日に相殺して数える', () => {
    const dinner = exp({ id: 'dinner', date: '2026-10-01', amount: 1500, total: 3000, settlements: [{ friendId: 'f1', type: 'iPaid', amount: 1500 }] });
    const c = countedExpenses([dinner, lunch]).filter((x) => x.expense.id === 'lunch');
    expect(c).toEqual([expect.objectContaining({ date: '2026-10-20', amount: 1200, repaid: true })]);
  });

  it('自分が立て替えたときは、今まで通り自分の分だけ記録した日に数える', () => {
    const dinner = exp({ date: '2026-11-10', amount: 1500, total: 3000, settlements: [{ friendId: 'f1', type: 'iPaid', amount: 1500 }] });
    expect(monthSummary({ ...emptyData(), expenses: [dinner] }, '2026-11').expenses).toBe(1500);
  });
});

describe('見直し候補', () => {
  const settings = { ...emptyData().settings, reviewUnusedDays: 30 };
  const today = '2026-11-12';

  it('長期間使っていない・ほぼ使わない・記録なしを検出し、節約額の大きい順', () => {
    const subs = [
      sub({ name: 'ok', amount: 1000, lastUsedAt: '2026-11-10' }),
      sub({ name: 'rated', amount: 3000, usage: 'often' }),
      sub({ name: 'never', amount: 5000 }),
      sub({ name: 'unused', amount: 500, lastUsedAt: '2026-09-01' }),
      sub({ name: 'rarely', amount: 2000, usage: 'rarely', lastUsedAt: '2026-11-11' }),
      sub({ name: 'off', amount: 9999, endDate: '2026-10-01' }),
    ];
    const r = reviewCandidates(subs, settings, today);
    expect(r.map((c) => c.sub.name)).toEqual(['never', 'rarely', 'unused']);
    expect(r[1].yearlySaving).toBe(24000);
    expect(r[2].reasons).toEqual([{ kind: 'unused', days: 72 }]);
  });

  it('「今日使った」の回数を数え、90日より前は捨てる', () => {
    let s = sub({ usedDates: ['2026-07-01', '2026-10-20', '2026-11-01'] });
    s = markUsed(s, today);
    expect(s.lastUsedAt).toBe(today);
    expect(s.usedDates).toEqual(['2026-10-20', '2026-11-01', today]);
    expect(usesInLast(s, today)).toBe(3);
    expect(markUsed(s, today).usedDates).toHaveLength(3); // 同じ日は1回
  });
});

describe('オン/オフ', () => {
  it('オフにした月までは集計し、翌月からは集計しない', () => {
    const s = turnOff(sub({ startDate: '2026-01-01' }), '2026-06-15');
    expect(isOn(s, '2026-06-14')).toBe(true);
    expect(isOn(s, '2026-06-15')).toBe(false);
    expect(isActiveInMonth(s, '2026-06')).toBe(true);
    expect(isActiveInMonth(s, '2026-07')).toBe(false);
  });

  it('オフにした月でも、まだ来ていない請求は集計しない', () => {
    // 毎月20日に請求。12/11 にオフ → 12/20 の更新はしないので12月は0
    const s = turnOff(sub({ startDate: '2026-01-20', billingDay: 20 }), '2026-12-11');
    expect(amountInMonth(s, '2026-11')).toBe(1000);
    expect(amountInMonth(s, '2026-12')).toBe(0);
    expect(billingDatesInMonth(s, '2026-12')).toEqual([]);
    expect(nextBillingDate(s, '2026-12-11')).toBeNull();
    // 請求日を過ぎてからオフにしたら、その月の分は残る
    const late = turnOff(sub({ startDate: '2026-01-05', billingDay: 5 }), '2026-12-11');
    expect(amountInMonth(late, '2026-12')).toBe(1000);
    // 請求日当日にオフにした分も残る
    expect(amountInMonth(turnOff(sub({ startDate: '2026-01-20', billingDay: 20 }), '2026-12-20'), '2026-12')).toBe(1000);
  });

  it('オフにした日を前に選び直すと、その後の請求は集計しない', () => {
    // 毎月5日に請求。12/11 にスイッチを切ったが、実際は 12/3 に解約していた
    const s = turnOff(sub({ startDate: '2026-01-05', billingDay: 5 }), '2026-12-11');
    expect(amountInMonth(s, '2026-12')).toBe(1000);
    const fixed = turnOff(s, '2026-12-03');
    expect(fixed.endDate).toBe('2026-12-03');
    expect(amountInMonth(fixed, '2026-12')).toBe(0);
    expect(amountInMonth(fixed, '2026-11')).toBe(1000);
    expect(lastChargeIfOff(s, '2026-12-03')).toBe('2026-11-05');
    expect(lastChargeIfOff(s, '2026-12-05')).toBe('2026-12-05');
    // 開始日より前にはしない
    expect(turnOff(s, '2025-06-01').endDate).toBe('2026-01-05');
  });

  it('同じ月に戻したらオフを取り消す', () => {
    const s = turnOn(turnOff(sub({}), '2026-06-15'), '2026-06-20');
    expect(s.endDate).toBeUndefined();
    expect(s.history).toBeUndefined();
  });

  it('後の月に戻したら、過去の期間を残して今日から再開する', () => {
    const s = turnOn(turnOff(sub({ startDate: '2026-01-01' }), '2026-03-10'), '2026-08-05');
    expect(s.startDate).toBe('2026-08-05');
    expect(s.history).toEqual([{ start: '2026-01-01', end: '2026-03-10' }]);
    expect(['2026-02', '2026-03', '2026-05', '2026-08'].map((ym) => isActiveInMonth(s, ym))).toEqual([true, true, false, true]);
  });
});

describe('年払いの計上方法', () => {
  const y = sub({ amount: 12000, cycle: 'yearly', startDate: '2026-03-01' });
  it('月割り: 毎月 1/12', () => {
    expect(amountInMonth(y, '2026-05', { ...emptyData().settings, yearlyMode: 'spread' })).toBe(1000);
  });
  it('請求月にまとめて: 請求月だけ全額', () => {
    expect(amountInMonth(y, '2027-03', { ...emptyData().settings, yearlyMode: 'billing' })).toBe(12000);
    expect(amountInMonth(y, '2026-05', { ...emptyData().settings, yearlyMode: 'billing' })).toBe(0);
  });
});

describe('年間の集計', () => {
  it('今年は今月まで、来年は空', () => {
    expect(monthsOfYear(2026, '2026-03')).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(monthsOfYear(2025, '2026-03')).toHaveLength(12);
    expect(monthsOfYear(2027, '2026-03')).toEqual([]);
  });
  it('サブスクの年合計: オフにしても、オンだった月の分は残る', () => {
    // 1月から月1000円、3月にオフ。もう1件は今もオンで月500円
    const subs = [turnOff(sub({ name: 'a', startDate: '2026-01-10' }), '2026-03-15'), sub({ name: 'b', amount: 500, startDate: '2026-01-10' })];
    expect(subscriptionYear(subs, 2026, '2026-05')).toEqual({ sofar: 3000 + 2500, forecast: 3500 });
  });
  it('1年分の推移は12ヶ月で、先の月は0', () => {
    const data = { ...emptyData(), subscriptions: [sub({ amount: 1000, startDate: '2025-01-01' })] };
    const t = yearTrend(data, 2026, '2026-03');
    expect(t).toHaveLength(12);
    expect(t.map((m) => m.total).slice(0, 4)).toEqual([1000, 1000, 1000, 0]);
  });
  it('複数月の分類別: サブスクは1行にまとめ、予算は月数倍', () => {
    const data = {
      ...emptyData(),
      settings: { ...emptyData().settings, budgets: { 外食: 1000 } },
      expenses: [exp({ date: '2026-01-05', amount: 500 }), exp({ date: '2026-02-05', amount: 700 })],
      subscriptions: [sub({ name: 'a', amount: 1000, startDate: '2025-01-01' })],
    };
    const g = categoryBreakdown(data, ['2026-01', '2026-02', '2026-03']);
    expect(g.map((x) => [x.category, x.amount, x.budget])).toEqual([[SUBSCRIPTION_LABEL, 3000, undefined], ['外食', 1200, 3000]]);
    expect(g[0].items).toMatchObject([{ kind: 'sub', date: null, count: 3 }]);
  });
});

describe('グラフの目盛り', () => {
  it('目安の半分きざみ、目安までは必ず出す', () => {
    expect(axisTicks(7000, 20000)).toEqual([0, 10000, 20000]);
    expect(axisTicks(26000, 20000)).toEqual([0, 10000, 20000, 30000]);
  });
  it('多すぎるときは間隔を倍にする', () => {
    expect(axisTicks(140000, 20000)).toEqual([0, 40000, 80000, 120000, 160000]);
  });
});

describe('分類別の明細', () => {
  it('分類ごとに金額の大きい順、明細は日付順。サブスクは請求日つきでまとめる', () => {
    const data = {
      ...emptyData(),
      expenses: [
        exp({ date: '2026-11-20', amount: 700, category: '外食' }),
        exp({ date: '2026-11-03', amount: 1500, category: '外食' }),
        exp({ date: '2026-11-10', amount: 800, category: '日用品' }),
        exp({ date: '2026-10-31', amount: 9999, category: '外食' }),
      ],
      subscriptions: [sub({ name: 'a', amount: 1000, billingDay: 25 }), sub({ name: 'b', amount: 12000, cycle: 'yearly', startDate: '2026-03-01' })],
    };
    const groups = categoryBreakdown(data, '2026-11');
    expect(groups.map((g) => [g.category, g.amount])).toEqual([['外食', 2200], [SUBSCRIPTION_LABEL, 2000], ['日用品', 800]]);
    expect(groups[0].items.map((i) => i.date)).toEqual(['2026-11-03', '2026-11-20']);
    // 年払いで今月請求がないものは日付なし(月割り)で最後
    expect(groups[1].items.map((i) => i.date)).toEqual(['2026-11-25', null]);
  });

  it('年払いは開始月に請求日が入る', () => {
    const s = sub({ cycle: 'yearly', startDate: '2026-03-01', billingDay: 31 });
    expect(billingDateInMonth(s, '2027-03')).toBe('2027-03-31');
    expect(billingDateInMonth(s, '2027-04')).toBeNull();
  });
});

describe('分類の並び順', () => {
  const g = (category: string, n: number, amount: number) => ({ category, amount, fixed: 0, items: Array(n).fill(null) as LedgerItem[] });
  const groups = [g('交通', 1, 20000), g('外食', 5, 8000), g(SUBSCRIPTION_LABEL, 3, 3000), g('食費', 5, 12000)];

  it('自分で決めた順。設定にない分類はその後ろ(金額順)、サブスクは最後', () => {
    const names = sortGroups([...groups, g('AI・ツール', 1, 500), g('家賃', 1, 80000)], ['外食', '食費', '交通']).map((x) => x.category);
    expect(names).toEqual(['外食', '食費', '交通', '家賃', 'AI・ツール', SUBSCRIPTION_LABEL]);
  });
});

describe('サブスクの分類と集計', () => {
  const data = {
    ...emptyData(),
    settings: { ...emptyData().settings, budgets: { 交通: 12000 } },
    subscriptions: [
      sub({ name: '定期券', amount: 10000, category: '交通' }),
      sub({ name: 'Netflix', amount: 1500, category: '趣味・娯楽' }),
      sub({ name: '昔の', amount: 500 }),
    ],
    expenses: [exp({ amount: 3000, category: '交通' }), exp({ amount: 800 })],
  };

  it('定期券は「交通」に固定費として入り、予算にも含まれる。未分類はサブスク・固定費', () => {
    const c = categoryTotals(data, '2026-11');
    expect(c.map((x) => [x.category, x.amount, x.fixed])).toEqual([
      ['交通', 13000, 10000], ['趣味・娯楽', 1500, 1500], ['外食', 800, 0], [SUBSCRIPTION_LABEL, 500, 500],
    ]);
    expect(c[0].budget).toBe(12000);
  });

  it('上の合計 (固定費 / 日々の支出) は今まで通り', () => {
    expect(monthSummary(data, '2026-11')).toMatchObject({ subscriptions: 12000, expenses: 3800 });
  });

  it('定期券・家賃は「使った」の記録がないだけでは見直し候補にしない', () => {
    const r = reviewCandidates(data.subscriptions, data.settings, '2026-11-15');
    expect(r.map((x) => x.sub.name).sort()).toEqual(['Netflix', '昔の']);
  });
});

describe('分類を選んでいないサブスク', () => {
  it('名前から推測して分類に入れる。推測できなければサブスク・固定費', () => {
    const data = {
      ...emptyData(),
      subscriptions: [sub({ name: 'JR 定期券', amount: 10000 }), sub({ name: 'なにか', amount: 300 })],
      expenses: [exp({ amount: 500, category: '交通' })],
    };
    const g = categoryBreakdown(data, '2026-11');
    expect(g.map((x) => [x.category, x.amount, x.fixed])).toEqual([['交通', 10500, 10000], [SUBSCRIPTION_LABEL, 300, 300]]);
  });
});

describe('請求日をずらす (定期の買い直しなど)', () => {
  // 10/14 に買った定期が 11/13 に切れて、11/16 に買い直した
  const teiki = sub({ name: '定期', amount: 10000, billingDay: 14, startDate: '2026-10-14' });
  const moved = shiftBilling(teiki, '2026-11-14', '2026-11-16');

  it('ずらした月はずらした日に1回だけ、以後は新しい日に請求', () => {
    expect(billingDatesInMonth(moved, '2026-10')).toEqual(['2026-10-14']);
    expect(billingDatesInMonth(moved, '2026-11')).toEqual(['2026-11-16']);
    expect(billingDatesInMonth(moved, '2026-12')).toEqual(['2026-12-16']);
    expect(amountInMonth(moved, '2026-11')).toBe(10000);
    expect(moved.billingDay).toBe(16);
  });

  it('次回の請求日と、どの予定の分かの初期値', () => {
    expect(nextBillingDate(moved, '2026-11-15')).toBe('2026-11-16');
    expect(nextBillingDate(moved, '2026-11-17')).toBe('2026-12-16');
    expect(defaultShiftFrom(teiki, '2026-11-16')).toBe('2026-11-14');
    expect(defaultShiftFrom(teiki, '2026-12-10')).toBe('2026-12-14');
  });

  it('早めに買い直したら同じ月に2回の請求になる', () => {
    const early = shiftBilling(sub({ billingDay: 1, startDate: '2026-10-01' }), '2026-12-01', '2026-11-29');
    expect(billingDatesInMonth(early, '2026-11')).toEqual(['2026-11-01', '2026-11-29']);
    expect(billingDatesInMonth(early, '2026-12')).toEqual(['2026-12-29']);
  });

  it('年払いはずらした月日から1年ごと', () => {
    const y = shiftBilling(sub({ cycle: 'yearly', billingDay: 1, startDate: '2025-04-01' }), '2026-04-01', '2026-05-20');
    expect(billingDatesInMonth(y, '2026-04')).toEqual([]);
    expect(billingDatesInMonth(y, '2026-05')).toEqual(['2026-05-20']);
    expect(nextBillingDate(y, '2026-06-01')).toBe('2027-05-20');
    expect(billingDatesInMonth(y, '2025-04')).toEqual(['2025-04-01']);
  });

  it('取り消すと元に戻る', () => {
    expect(undoLastShift(moved)).toEqual({ ...teiki, shifts: undefined });
  });
});

describe('開始日を最初に払った日にそろえる', () => {
  it('開始日の月の請求日を開始日にする', () => {
    expect(alignStartDate(sub({ startDate: '2026-10-14', billingDay: 17 })).startDate).toBe('2026-10-17');
    expect(alignStartDate(sub({ startDate: '2026-10-20', billingDay: 5 })).startDate).toBe('2026-10-05');
    const s = sub({ startDate: '2026-02-01', billingDay: 31 });
    expect(alignStartDate(s)).toEqual({ ...s, startDate: '2026-02-28' });
  });
  it('ずらしたものはずらす前の請求日で数える。そろっていれば同じものを返す', () => {
    const moved = shiftBilling(sub({ startDate: '2026-10-14', billingDay: 14 }), '2026-11-14', '2026-11-16');
    expect(alignStartDate(moved)).toBe(moved);
  });
  it('そろえても集計は変わらない', () => {
    const s = sub({ startDate: '2026-10-14', billingDay: 17 });
    for (const ym of ['2026-09', '2026-10', '2026-11']) expect(amountInMonth(alignStartDate(s), ym)).toBe(amountInMonth(s, ym));
  });
});
