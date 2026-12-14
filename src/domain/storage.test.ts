import { describe, it, expect, beforeEach } from 'vitest';
import {
  ANNUAL_GOAL_KEY,
  loadAnnualGoal,
  loadBooks,
  loadStorageData,
  parseBooksJson,
  parseStorageJson,
  saveAnnualGoal,
  saveBooks,
  serializeBooks,
  SCHEMA_VERSION,
  STORAGE_KEY,
  THEME_KEY,
} from './storage';
import type { Book } from './types';

const sampleBook: Book = {
  id: 'b1',
  title: '坊っちゃん',
  author: '夏目漱石',
  status: 'finished',
  rating: 4,
  finishedDate: '2026-02-01',
  memo: '面白かった',
  createdAt: '2026-01-15T00:00:00.000Z',
};

beforeEach(() => {
  localStorage.clear();
});

describe('キーとスキーマバージョン', () => {
  it('保存キーは reading-log 用で、スキーマは v3', () => {
    expect(STORAGE_KEY).toBe('reading-log-books');
    expect(THEME_KEY).toBe('reading-log-theme');
    expect(SCHEMA_VERSION).toBe(3);
  });
});

describe('parseStorageJson', () => {
  it('v1 形式のデータを読み込める', () => {
    const raw = JSON.stringify({
      version: 1,
      books: [sampleBook],
      updatedAt: '2026-02-02T00:00:00.000Z',
    });
    const data = parseStorageJson(raw);
    expect(data?.books).toEqual([sampleBook]);
    expect(data?.updatedAt).toBe('2026-02-02T00:00:00.000Z');
  });

  it('不正な JSON は null を返す', () => {
    expect(parseStorageJson('{not json')).toBeNull();
  });

  it('未知のバージョンは読み込まない', () => {
    expect(parseStorageJson(JSON.stringify({ version: 99, books: [] }))).toBeNull();
    expect(parseStorageJson(JSON.stringify({ version: 0, books: [] }))).toBeNull();
  });

  it('形式が不正な本は取り除き、正しい本だけを残す', () => {
    const raw = JSON.stringify({
      version: 1,
      books: [sampleBook, { id: 'x' }, { ...sampleBook, id: 'b2', status: 'unknown' }],
    });
    const data = parseStorageJson(raw);
    expect(data?.books).toEqual([sampleBook]);
  });

  it('評価が範囲外の本は取り除く', () => {
    const raw = JSON.stringify({ version: 1, books: [{ ...sampleBook, rating: 6 }] });
    expect(parseStorageJson(raw)?.books).toEqual([]);
  });

  it('updatedAt が日時として解釈できない場合は null（不明）にする', () => {
    const raw = JSON.stringify({ version: 1, books: [], updatedAt: 'not-a-date' });
    expect(parseStorageJson(raw)?.updatedAt).toBeNull();
  });
});

describe('保存と読み込み', () => {
  it('saveBooks した内容を loadBooks で読み戻せる', () => {
    saveBooks([sampleBook]);
    expect(loadBooks()).toEqual([sampleBook]);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { version: number };
    expect(saved.version).toBe(3);
  });

  it('保存されていない場合は空で開始する', () => {
    expect(loadStorageData()).toEqual({ books: [], updatedAt: null });
  });

  it('壊れたデータが保存されていても空で開始する', () => {
    localStorage.setItem(STORAGE_KEY, '{broken');
    expect(loadStorageData()).toEqual({ books: [], updatedAt: null });
  });

  it('serializeBooks は v3 形式の JSON を返す', () => {
    const parsed = JSON.parse(serializeBooks([sampleBook], '2026-02-02T00:00:00.000Z')) as {
      version: number;
      books: Book[];
      updatedAt: string;
    };
    expect(parsed.version).toBe(3);
    expect(parsed.books).toEqual([sampleBook]);
    expect(parsed.updatedAt).toBe('2026-02-02T00:00:00.000Z');
  });
});

describe('スキーマ v2 への移行', () => {
  const bookWithCover: Book = {
    ...sampleBook,
    isbn: '9784101010016',
    coverUrl: 'https://cover.openbd.jp/9784101010016.jpg',
  };

  it('v2 形式のデータ（isbn・coverUrl あり）を読み込める', () => {
    const raw = JSON.stringify({
      version: 2,
      books: [bookWithCover],
      updatedAt: '2026-02-02T00:00:00.000Z',
    });
    const data = parseStorageJson(raw);
    expect(data?.books).toEqual([bookWithCover]);
    expect(data?.updatedAt).toBe('2026-02-02T00:00:00.000Z');
  });

  it('v1 形式のデータもそのまま読み込める（移行は保存時に v2 で書き直される）', () => {
    const raw = JSON.stringify({ version: 1, books: [sampleBook] });
    const data = parseStorageJson(raw);
    expect(data?.books).toEqual([sampleBook]);
    // 読み込んだ本を保存し直すと現行（v3）形式になる
    saveBooks(data?.books ?? []);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { version: number };
    expect(saved.version).toBe(3);
  });

  it('localStorage に残った v1 データも読み込める', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, books: [sampleBook] }));
    expect(loadBooks()).toEqual([sampleBook]);
  });

  it('isbn が文字列でない本は取り除く', () => {
    const raw = JSON.stringify({
      version: 2,
      books: [{ ...bookWithCover, isbn: 9784101010016 }],
    });
    expect(parseStorageJson(raw)?.books).toEqual([]);
  });

  it('coverUrl が文字列でない本は取り除く', () => {
    const raw = JSON.stringify({
      version: 2,
      books: [{ ...bookWithCover, coverUrl: 42 }],
    });
    expect(parseStorageJson(raw)?.books).toEqual([]);
  });
});

describe('スキーマ v3 への移行', () => {
  const readingBook: Book = {
    ...sampleBook,
    status: 'reading',
    finishedDate: undefined,
    progress: '120ページまで',
  };

  it('v3 形式のデータ（progress あり）を読み込める', () => {
    const raw = JSON.stringify({
      version: 3,
      books: [readingBook],
      updatedAt: '2026-12-14T00:00:00.000Z',
    });
    const data = parseStorageJson(raw);
    expect(data?.books).toEqual([readingBook]);
  });

  it('v2 形式のデータもそのまま読み込める（移行は保存時に v3 で書き直される）', () => {
    const raw = JSON.stringify({ version: 2, books: [sampleBook] });
    const data = parseStorageJson(raw);
    expect(data?.books).toEqual([sampleBook]);
    saveBooks(data?.books ?? []);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { version: number };
    expect(saved.version).toBe(3);
  });

  it('progress が文字列でない本は取り除く', () => {
    const raw = JSON.stringify({
      version: 3,
      books: [{ ...readingBook, progress: 120 }],
    });
    expect(parseStorageJson(raw)?.books).toEqual([]);
  });
});

describe('parseBooksJson', () => {
  it('エクスポート形式の JSON から本の一覧を取り出せる', () => {
    expect(parseBooksJson(serializeBooks([sampleBook]))).toEqual([sampleBook]);
  });

  it('v1 形式の JSON もインポートできる', () => {
    const raw = JSON.stringify({ version: 1, books: [sampleBook] });
    expect(parseBooksJson(raw)).toEqual([sampleBook]);
  });

  it('v2 形式の JSON もインポートできる', () => {
    const raw = JSON.stringify({ version: 2, books: [sampleBook] });
    expect(parseBooksJson(raw)).toEqual([sampleBook]);
  });

  it('形式が不正なら null を返す', () => {
    expect(parseBooksJson('{}')).toBeNull();
  });
});

describe('年間読了目標の保存', () => {
  it('専用キーに保存して読み込める', () => {
    expect(ANNUAL_GOAL_KEY).toBe('reading-log-annual-goal');
    saveAnnualGoal(24);
    expect(localStorage.getItem(ANNUAL_GOAL_KEY)).toBe('24');
    expect(loadAnnualGoal()).toBe(24);
  });

  it('未設定の場合は null を返す', () => {
    expect(loadAnnualGoal()).toBeNull();
  });

  it('null を保存すると目標を解除する', () => {
    saveAnnualGoal(12);
    saveAnnualGoal(null);
    expect(localStorage.getItem(ANNUAL_GOAL_KEY)).toBeNull();
    expect(loadAnnualGoal()).toBeNull();
  });

  it('不正な保存値は未設定として扱う', () => {
    for (const raw of ['0', '-1', '1.5', 'abc', '']) {
      localStorage.setItem(ANNUAL_GOAL_KEY, raw);
      expect(loadAnnualGoal()).toBeNull();
    }
  });

  it('不正な目標を保存しようとすると解除として扱う', () => {
    saveAnnualGoal(12);
    saveAnnualGoal(0);
    expect(loadAnnualGoal()).toBeNull();
  });
});
