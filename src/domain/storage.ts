import type { Book, BookStorage, StorageData, Theme } from './types';

export const STORAGE_KEY = 'reading-log-books';
export const THEME_KEY = 'reading-log-theme';
export const ANNUAL_GOAL_KEY = 'reading-log-annual-goal';

export const SCHEMA_VERSION = 3;

// 更新日時の検証。日時として解釈できる文字列ならそのまま、そうでなければ null（不明）
function parseUpdatedAt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

function isBookStatus(value: unknown): boolean {
  return value === 'want' || value === 'reading' || value === 'finished';
}

function isBook(value: unknown): value is Book {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.title !== 'string' || typeof v.author !== 'string') {
    return false;
  }
  if (!isBookStatus(v.status)) return false;
  if (
    v.rating !== undefined &&
    (typeof v.rating !== 'number' || !Number.isInteger(v.rating) || v.rating < 1 || v.rating > 5)
  ) {
    return false;
  }
  if (v.finishedDate !== undefined && typeof v.finishedDate !== 'string') return false;
  if (v.progress !== undefined && typeof v.progress !== 'string') return false;
  if (v.memo !== undefined && typeof v.memo !== 'string') return false;
  if (v.isbn !== undefined && typeof v.isbn !== 'string') return false;
  if (v.coverUrl !== undefined && typeof v.coverUrl !== 'string') return false;
  if (typeof v.createdAt !== 'string') return false;
  return true;
}

export function loadTheme(): Theme {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    // localStorage にアクセスできない環境では OS 設定に従う
  }
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// 保存データ・インポート共通のパース。形式が不正なら null を返す
export function parseStorageJson(raw: string): StorageData | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null) {
      const data = parsed as Partial<BookStorage>;
      // v1 / v2 は v3 との差分が任意項目（isbn / coverUrl / progress）の追加だけのため、そのまま読み込める。
      // 読み込んだデータは次回保存時に v3 形式で書き直される（移行）
      if (
        (data.version === SCHEMA_VERSION || data.version === 2 || data.version === 1) &&
        Array.isArray(data.books)
      ) {
        return {
          books: (data.books as unknown[]).filter(isBook),
          updatedAt: parseUpdatedAt(data.updatedAt),
        };
      }
    }
    // 未知の（未来の）バージョンは意味が保証できないため読み込まない
    return null;
  } catch {
    return null;
  }
}

export function parseBooksJson(raw: string): Book[] | null {
  const data = parseStorageJson(raw);
  return data === null ? null : data.books;
}

// 保存データの読み込み。読めない場合は安全に空で開始する
export function loadStorageData(): StorageData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { books: [], updatedAt: null };
    return parseStorageJson(raw) ?? { books: [], updatedAt: null };
  } catch {
    return { books: [], updatedAt: null };
  }
}

export function loadBooks(): Book[] {
  return loadStorageData().books;
}

export function serializeBooks(
  books: Book[],
  updatedAt: string = new Date().toISOString(),
): string {
  const data: BookStorage = { version: SCHEMA_VERSION, books, updatedAt };
  return JSON.stringify(data, null, 2);
}

export function saveBooks(books: Book[], updatedAt: string = new Date().toISOString()): void {
  const data: BookStorage = { version: SCHEMA_VERSION, books, updatedAt };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// 年間読了目標は本データとは別のキーで持つ（テーマと同じ扱い）。
// スキーマ v3 とインポート / エクスポート形式には影響しない
export function loadAnnualGoal(): number | null {
  try {
    const raw = localStorage.getItem(ANNUAL_GOAL_KEY);
    if (raw === null) return null;
    const goal = Number(raw);
    return Number.isInteger(goal) && goal > 0 ? goal : null;
  } catch {
    return null;
  }
}

export function saveAnnualGoal(goal: number | null): void {
  try {
    if (goal !== null && Number.isInteger(goal) && goal > 0) {
      localStorage.setItem(ANNUAL_GOAL_KEY, String(goal));
    } else {
      localStorage.removeItem(ANNUAL_GOAL_KEY);
    }
  } catch {
    // 保存に失敗しても表示と操作は続ける
  }
}
