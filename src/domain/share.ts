import type { Book } from './types';

// 共有先に渡すアプリの公開 URL
export const SHARE_URL = 'https://kitta81.github.io/reading-log/';

// 評価を ★ と ☆ で5つ並べた文字列にする（例: 4 → ★★★★☆）。
// 範囲外の値が渡されても壊れないよう、0〜5 に丸めてから並べる
function ratingStars(rating: number): string {
  const count = Math.max(0, Math.min(5, Math.floor(rating)));
  return '★'.repeat(count) + '☆'.repeat(5 - count);
}

// 共有文を組み立てる純粋関数。状態ごとに形式を変え、末尾にハッシュタグを付ける。
// URL は共有文には含めない（navigator.share の url フィールド、または
// クリップボードへコピーする際に末尾へ付ける形で、共有方法ごとに付け分ける）
export function buildShareText(book: Book): string {
  const head = book.author !== '' ? `『${book.title}』/ ${book.author}` : `『${book.title}』`;
  let body: string;
  switch (book.status) {
    case 'finished':
      body = `${head} を読了`;
      if (book.rating !== undefined) {
        body += ` ${ratingStars(book.rating)}`;
      }
      break;
    case 'reading':
      body = `${head} を読書中`;
      break;
    case 'want':
      body = `${head} を読みたい`;
      break;
  }
  return `${body} #読書記録`;
}
