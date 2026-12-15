export type BookStatus = 'want' | 'reading' | 'finished';

export const BOOK_STATUSES: { key: BookStatus; label: string }[] = [
  { key: 'want', label: '読みたい' },
  { key: 'reading', label: '読書中' },
  { key: 'finished', label: '読了' },
];

export const STATUS_COLORS: Record<BookStatus, string> = {
  want: 'gray',
  reading: 'blue',
  finished: 'green',
};

export function statusLabel(status: BookStatus): string {
  return BOOK_STATUSES.find((s) => s.key === status)?.label ?? status;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  // 評価（★1〜5）。未設定は undefined
  rating?: number;
  // 読了日（YYYY-MM-DD）。状態が「読了」のときだけ保持する
  finishedDate?: string;
  // 進捗メモ（「120ページまで」等の自由記述）。状態が「読書中」のときだけ保持する
  progress?: string;
  // 一言感想メモ
  memo?: string;
  // ISBN（13桁）。候補検索で選んだ場合のみ保持する
  isbn?: string;
  // 表紙画像の URL。候補検索で取得できた場合のみ保持する
  coverUrl?: string;
  // 登録日時（ISO 8601）。一覧の並び順（新しい順）に使う
  createdAt: string;
}

export type StatusFilter = 'all' | BookStatus;

// 一覧の並び替え。created: 登録の新しい順、finished: 読了日の新しい順、rating: 評価の高い順
export type BookSort = 'created' | 'finished' | 'rating';

export const BOOK_SORTS: { key: BookSort; label: string }[] = [
  { key: 'created', label: '登録順' },
  { key: 'finished', label: '読了日順' },
  { key: 'rating', label: '評価順' },
];

export type Theme = 'light' | 'dark';

export interface BookStorage {
  version: number;
  books: Book[];
  // データ全体の最終更新日時（ISO 8601）。将来のクラウド同期の競合解決に使う
  updatedAt?: string;
}

export interface StorageData {
  books: Book[];
  // 最終更新日時。記録されていないデータでは null（不明）
  updatedAt: string | null;
}

export interface BookStats {
  total: number;
  byStatus: Record<BookStatus, number>;
  finishedThisYear: number;
  // 月別読了数。index 0 が1月。数えるのは「読了」状態で読了日がその月の本
  monthlyFinished: number[];
  // 評価別の冊数。index 0 が未評価、1〜5 が★1〜5。対象は全ての本
  byRating: number[];
}
