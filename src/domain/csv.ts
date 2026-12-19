import type { Book } from './types';

const CSV_HEADER = ['タイトル', '著者', '読了日', '評価', 'メモ', 'ISBN'];

// RFC 4180: カンマ・引用符・改行を含む値は引用符で囲み、引用符は二重にする
function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * 読了本の一覧を CSV 文字列にする。
 * 対象は状態が「読了」の本のみで、読了日の新しい順（読了日なしは末尾）。
 * Excel で日本語が文字化けしないよう UTF-8 BOM を付け、改行は CRLF。
 */
export function finishedBooksToCsv(books: Book[]): string {
  const finished = books
    .filter((book) => book.status === 'finished')
    .sort((a, b) => {
      const byFinishedDate = (b.finishedDate ?? '').localeCompare(a.finishedDate ?? '');
      // 読了日が同じ（無い場合を含む）ときは登録日時の新しい順（spec 3.5 の共通ルール）
      return byFinishedDate !== 0 ? byFinishedDate : b.createdAt.localeCompare(a.createdAt);
    });
  const rows = finished.map((book) =>
    [
      book.title,
      book.author,
      book.finishedDate ?? '',
      book.rating === undefined ? '' : String(book.rating),
      book.memo ?? '',
      book.isbn ?? '',
    ]
      .map(escapeCsvField)
      .join(','),
  );
  return `\uFEFF${[CSV_HEADER.join(','), ...rows].join('\r\n')}\r\n`;
}
