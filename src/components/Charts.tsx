import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { CatBadge, catColor } from './Icon';
import { axisTicks, SUBSCRIPTION_LABEL, VARIABLE_LABEL, type CategoryTotal, type MonthSummary } from '../lib/calc';
import { formatYen } from '../lib/format';

const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
/** 1万円単位で表示 (千円単位はキリが悪く読みにくいため使わない) */
export const compactYen = (n: number) => (n === 0 ? '0' : n >= 10000 ? `${trim(n / 10000)}万` : `${Math.round(n).toLocaleString()}`);

/** カテゴリ別の横棒。金額を棒の右に直接表示する (円グラフより金額が読みやすい)。
 * 棒は分類の色で、サブスク・固定費の分 (定期券など) は濃く、日々の支出の分は薄く塗る。
 * donut を付けると、上に割合のドーナツグラフ (真ん中に合計) も出す */
export function CategoryBars({ data, donut }: { data: CategoryTotal[]; donut?: boolean }) {
  if (data.length === 0) return <p className="empty">まだ支出がありません</p>;
  const max = Math.max(...data.map((d) => Math.max(d.amount, d.budget ?? 0)));
  const total = data.reduce((s, d) => s + d.amount, 0);
  // 固定費と日々の支出の両方があるときだけ凡例を出す
  const mixed = data.some((d) => d.fixed > 0) && data.some((d) => d.amount - d.fixed > 0.5);
  return (
    <div className={donut ? 'cat-overview' : undefined}>
      {donut && total > 0 && (
        <div className="donut">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="amount" nameKey="category" innerRadius="68%" outerRadius="100%" paddingAngle={data.length > 1 ? 2 : 0}
                stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false}>
                {data.map((d) => <Cell key={d.category} fill={catColor(d.category)} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center">
            <span className="donut-label">合計</span>
            <b className="num">{formatYen(total)}</b>
          </div>
        </div>
      )}
      <div className="cat-bars">
        <ul className="hbars">
          {data.map((d) => {
            const over = d.budget != null && d.amount > d.budget;
            return (
              <li key={d.category} className="hbar-row">
                <CatBadge name={d.category} size={30} />
                <div className="grow">
                  <div className="hbar-head">
                    <span>{d.category}<small className="share"> {total > 0 ? Math.round((d.amount / total) * 100) : 0}%</small></span>
                    <span className={over ? 'num over' : 'num'}>
                      {formatYen(d.amount)}
                      {d.budget != null && <small> / {formatYen(d.budget)}</small>}
                    </span>
                  </div>
                  <div className="hbar-track">
                    <div className="hbar-stack" style={{ width: `${(d.amount / max) * 100}%` }}>
                      {d.fixed > 0 && <div className="hbar-seg" style={{ flexGrow: d.fixed, background: catColor(d.category) }} />}
                      {d.amount - d.fixed > 0 && <div className="hbar-seg" style={{ flexGrow: d.amount - d.fixed, background: catColor(d.category, d.fixed > 0 ? 0.45 : 1) }} />}
                    </div>
                    {d.budget != null && <div className="hbar-budget" style={{ left: `${(d.budget / max) * 100}%` }} />}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {mixed && <p className="legend">濃い色は{SUBSCRIPTION_LABEL}、薄い色は{VARIABLE_LABEL}の分です</p>}
      </div>
    </div>
  );
}

/** 月別推移: 固定費と日々の支出の積み上げ縦棒、合計を上に表示。目盛りは毎月の目安が基準で、目安の線を引く */
export function TrendChart({ data, target }: { data: MonthSummary[]; target: number }) {
  const rows = data.map((d) => ({ ...d, label: `${Number(d.ym.slice(5))}月` }));
  const ticks = axisTicks(Math.max(0, ...data.map((d) => d.total)), target);
  const many = rows.length > 6;
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} barCategoryGap="28%" margin={{ top: 20, right: 4, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fill: 'var(--muted)', fontSize: many ? 10 : 12 }} />
          <YAxis domain={[0, ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={compactYen} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} width={44} />
          <Tooltip
            formatter={(v: number) => formatYen(v)}
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow)' }}
            cursor={{ fill: 'var(--hover)' }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {target > 0 && (
            <ReferenceLine y={target} stroke="var(--text)" strokeOpacity={0.5} strokeDasharray="4 3" />
          )}
          <Bar dataKey="subscriptions" name={SUBSCRIPTION_LABEL} stackId="a" fill="var(--c1)" />
          <Bar dataKey="expenses" name={VARIABLE_LABEL} stackId="a" fill="var(--c2)" radius={[6, 6, 0, 0]}>
            {!many && (
              <LabelList dataKey="total" position="top" formatter={(v: number) => (v > 0 ? compactYen(v) : '')} style={{ fill: 'var(--text)', fontSize: 11 }} />
            )}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
