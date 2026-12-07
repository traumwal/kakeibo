import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * 下から出るシート (広い画面では真ん中)。
 * iPhone では、開いている間は後ろのページを今の位置で止め、シートは見えている範囲 (キーボードを除く) に合わせる。
 * こうしないと、長いページの下までスクロールしないとシートが見えなかったり、キーボードで入力欄が上に押し出されたりする
 */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // 後ろのページを今のスクロール位置のまま固定する (閉じたら元の位置に戻す)
  useLayoutEffect(() => {
    const y = window.scrollY;
    const body = document.body.style;
    const prev = { position: body.position, top: body.top, left: body.left, right: body.right, overflow: body.overflow };
    Object.assign(body, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', overflow: 'hidden' });
    return () => {
      Object.assign(body, prev);
      window.scrollTo(0, y);
    };
  }, []);

  // 見えている範囲 (キーボードや Safari のバーの上) にシートの中身を収める。
  // シートの背景はキーボードの裏まで伸ばし、入力欄とキーボードのあいだに後ろのページが見える隙間を作らない
  useEffect(() => {
    const vv = window.visualViewport;
    const el = backdropRef.current;
    const sheet = sheetRef.current;
    if (!vv || !el || !sheet) return;
    const fit = () => {
      const layoutH = document.documentElement.clientHeight;
      el.style.top = `${vv.offsetTop}px`;
      const hidden = Math.max(0, Math.round(layoutH - vv.offsetTop - vv.height));
      sheet.style.setProperty('--kb', `${hidden}px`);
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
    };
  }, []);

  // 入力欄を触ったら、キーボードが出たあとでその欄がシートの中で見えるようにする
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (!target.matches('input, select, textarea')) return;
      clearTimeout(t);
      t = setTimeout(() => {
        // ページ自体は動かさず、シートの中だけをスクロールする
        window.scrollTo(0, 0);
        const vv = window.visualViewport;
        const s = sheet.getBoundingClientRect();
        const r = target.getBoundingClientRect();
        const top = Math.max(s.top, vv?.offsetTop ?? 0);
        const bottom = Math.min(s.bottom, vv ? vv.offsetTop + vv.height : s.bottom);
        const pad = 12;
        if (r.top < top + pad) sheet.scrollTop += r.top - top - pad;
        else if (r.bottom > bottom - pad) sheet.scrollTop += r.bottom - bottom + pad;
      }, 300);
    };
    sheet.addEventListener('focusin', onFocus);
    return () => {
      clearTimeout(t);
      sheet.removeEventListener('focusin', onFocus);
    };
  }, []);

  // ページの中に置くと下のタブバーの後ろに隠れるので、body の直下に出す
  return createPortal(
    <div ref={backdropRef} className="modal-backdrop" onClick={onClose}>
      <div ref={sheetRef} className="modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="閉じる">×</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
