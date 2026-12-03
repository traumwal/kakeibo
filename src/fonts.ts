// 金額の数字だけに使うフォント (英数字のみの Inter)。アプリに同梱するのでオフラインでも表示できる
import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';

const style = document.createElement('style');
style.textContent = `@font-face { font-family: 'Inter Num'; font-style: normal; font-display: swap; font-weight: 100 900; src: url(${interUrl}) format('woff2'); }`;
document.head.appendChild(style);
