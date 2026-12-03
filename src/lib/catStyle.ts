/** 分類ごとの絵文字と色。名前から決める (ユーザーが作った分類も、名前のキーワードかハッシュで決まる) */
export interface CatStyle {
  emoji: string;
  /** 色相 (0-360)。色そのものはテーマ側で明るさ・鮮やかさを決める */
  hue: number;
}

const RULES: [RegExp, string, number][] = [
  [/外食|ランチ|レストラン/, '🍽️', 22],
  [/食費|食料|スーパー|食品/, '🍙', 38],
  [/カフェ|コーヒー/, '☕', 30],
  [/日用品|生活/, '🧴', 190],
  [/交通|電車|定期|バス|タクシー|ガソリン/, '🚃', 212],
  [/交際|飲み会|付き合い/, '🥂', 330],
  [/趣味|娯楽|エンタメ|ゲーム/, '🎮', 268],
  [/衣服|服|美容|ファッション/, '👕', 300],
  [/医療|健康|病院|薬/, '💊', 150],
  [/教育|自己投資|学習|勉強/, '📚', 245],
  [/書籍|本|漫画/, '📖', 225],
  [/旅行|旅/, '✈️', 200],
  [/ガジェット|家電/, '🎧', 255],
  [/プレゼント|ギフト/, '🎁', 345],
  [/住まい|家賃|住居/, '🏠', 100],
  [/通信|スマホ|携帯|ネット/, '📶', 180],
  [/光熱|電気|ガス|水道/, '💡', 50],
  [/保険/, '🛡️', 160],
  [/ペット/, '🐾', 35],
  [/子ども|子供|育児/, '🧸', 15],
  [/AI|ツール|ソフト/, '🤖', 175],
  [/サブスク|固定費/, '🔁', 170],
  [/現金/, '💴', 120],
  [/カード|Pay|pay|ペイ/, '💳', 230],
  [/その他|未設定|未分類/, '📦', 0],
];

const EMOJI_FALLBACK = ['🏷️', '✨', '🧩', '🔖', '🪙'];

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h;
}

export function catStyle(name: string): CatStyle {
  for (const [re, emoji, hue] of RULES) if (re.test(name)) return { emoji, hue };
  const h = hash(name);
  return { emoji: EMOJI_FALLBACK[h % EMOJI_FALLBACK.length], hue: h % 360 };
}

/** 色相ゼロ = 「その他」はグレーにする */
export const isNeutral = (s: CatStyle) => s.hue === 0;
