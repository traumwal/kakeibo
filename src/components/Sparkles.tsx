import type { CSSProperties } from 'react';

/** 合計カードに浮かぶ小さな星と光の粒。位置や速さは毎回同じになるよう、決まった乱数で並べる */
function rand(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

const r = rand(7);
const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  star: i % 3 === 0, // 3つに1つは四つ角の星、ほかは丸い光の粒
  left: r() * 100,
  top: 10 + r() * 85,
  size: i % 3 === 0 ? 7 + r() * 6 : 2 + r() * 3,
  delay: -r() * 12,
  dur: 9 + r() * 8,
  twinkle: 2.4 + r() * 2.6,
}));

export function Sparkles() {
  return (
    <div className="sparkles" aria-hidden>
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className={p.star ? 'spark star' : 'spark'}
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            '--delay': `${p.delay}s`,
            '--dur': `${p.dur}s`,
            '--tw': `${p.twinkle}s`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}
