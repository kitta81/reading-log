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

// 読了年の絞り込み。'all' は年で絞り込まない。数値は読了日（finishedDate）の年
export type FinishedYearFilter = 'all' | number;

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

// 読了月別の平均評価の1か月分。対象は今年その月に読了し評価が★1〜5の整数の本のみ
export interface MonthlyAverageRating {
  average: number;
  count: number;
}

// 著者別の平均評価の1行。対象は「読了」で評価が★1〜5の整数、著者が入力されている本のみ
export interface AuthorAverageRating {
  author: string;
  average: number;
  count: number;
}

// 著者別の読了割合の1行。対象は全ステータスで著者が入力されている本のみ。
// rate は読了冊数 ÷ 全冊数を四捨五入した整数%
export interface AuthorFinishedRate {
  author: string;
  rate: number;
  finishedCount: number;
  totalCount: number;
}

// 著者別読了ランキングの1行。対象は「読了」状態で著者が入力されている本のみ
export interface AuthorRankingEntry {
  author: string;
  count: number;
}

export interface BookStats {
  total: number;
  byStatus: Record<BookStatus, number>;
  finishedThisYear: number;
  // 月別読了数。index 0 が1月。数えるのは「読了」状態で読了日がその月の本
  monthlyFinished: number[];
  // 評価別の冊数。index 0 が未評価、1〜5 が★1〜5。対象は全ての本
  byRating: number[];
  // 読了日の曜日別冊数。index 0 が月曜、6 が日曜。対象は実在する読了日の読了本のみ
  finishedByWeekday: number[];
  // 今年の読了月別の平均評価。index 0 が1月。対象が無い月は null
  monthlyAverageRatings: (MonthlyAverageRating | null)[];
  // 著者別の平均評価。平均降順、同点は冊数降順、それも同数は著者名昇順（文字列比較）
  authorAverageRatings: AuthorAverageRating[];
  // 著者別読了ランキング。冊数降順、同数は著者名昇順（文字列比較）
  authorRanking: AuthorRankingEntry[];
  // 著者別の読了割合。割合降順、同率は全冊数降順、それも同数は著者名昇順（文字列比較）
  authorFinishedRates: AuthorFinishedRate[];
  // 登録著者数。全ての本を対象に、著者名の前後の空白を取り除いて重複を除いた人数。著者未入力は数えない
  authorCount: number;
  // 著者名の平均文字数。対象は登録著者（重複除去後）で、文字数はコードポイント数。
  // 登録著者が0人なら null
  averageAuthorNameLength: number | null;
  // 読了ペースの対象月数。1月から現在の月までの月数（1〜12）
  elapsedMonths: number;
  // 読了ペース。今年の読了数を elapsedMonths で割った月平均冊数
  monthlyAverageFinished: number;
  // 読了本の平均評価。対象は「読了」で評価が★1〜5の整数の本のみ。対象が0冊なら null
  averageFinishedRating: number | null;
  // 読了本の評価の中央値。対象は平均評価と同じ。偶数冊では中央2値の平均。対象が0冊なら null
  medianFinishedRating: number | null;
  // 平均評価・中央値の対象冊数（評価済みの読了本）
  ratedFinishedCount: number;
  // 読了本に評価が付いた割合（%）。評価済み読了本 ÷ 読了本を四捨五入した整数。読了本が0冊なら null
  ratedFinishedRate: number | null;
  // 評価なしの読了本の冊数。対象は「読了」で評価が未設定・範囲外・非整数の本
  unratedFinishedCount: number;
  // 評価★5の読了本の冊数。対象は「読了」で評価が★5の本
  fiveStarFinishedCount: number;
  // 読了本の評価5の割合（%）。評価★5の読了本 ÷ 評価済み読了本を四捨五入した整数。
  // 評価済み読了本が0冊なら null
  fiveStarFinishedRate: number | null;
  // 評価★4以上の読了本の冊数。対象は「読了」で評価が★4・★5の本
  highRatedFinishedCount: number;
  // 読了本の評価4以上の割合（%）。評価★4以上の読了本 ÷ 評価済み読了本を四捨五入した整数。
  // 評価済み読了本が0冊なら null
  highRatedFinishedRate: number | null;
  // 最も長いタイトルの本。全ステータス対象で、文字数はコードポイント数。
  // 同じ長さでは登録（createdAt）が古い本を優先する。本が0冊なら null
  longestTitleBook: { title: string; length: number } | null;
  // 読了本のタイトル平均文字数。対象は「読了」状態の本のみで、文字数はコードポイント数。
  // 読了本が0冊なら null
  averageFinishedTitleLength: number | null;
  // 読了間隔の平均日数。対象は実在する読了日の読了本を日付順に並べた隣り合う差の平均。対象が2冊未満なら null
  averageFinishedIntervalDays: number | null;
  // 読了間隔の対象冊数（実在する読了日が記録された読了本）
  finishedDateCount: number;
  // 最古の読了日。対象は「読了」で読了日が YYYY-MM-DD 形式の本のみ。対象がなければ null
  oldestFinishedDate: string | null;
  // 最新の読了日。対象は最古と同じ。対象がなければ null
  latestFinishedDate: string | null;
}
