import { createPortal } from 'react-dom';
import { Icon } from './Icon';

/**
 * 右下の「+」ボタン。ページの中に置くと、ページの切り替えアニメーションやスクロールにつられて動くことがあるので、
 * body の直下に別のレイヤーとして出し、画面の右下に固定する
 */
export function Fab({ onClick }: { onClick: () => void }) {
  return createPortal(
    <button className="fab" onClick={onClick} aria-label="支出を記録"><Icon name="plus" size={26} /></button>,
    document.body,
  );
}
