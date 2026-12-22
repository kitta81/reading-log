import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useBooks } from './useBooks';
import type { BookFormValues } from './useBooks';
import { STORAGE_KEY } from '../domain/storage';

beforeEach(() => {
  localStorage.clear();
});

const wantValues: BookFormValues = {
  title: '読みたい本',
  author: '著者A',
  status: 'want',
  rating: 0,
  finishedDate: '',
  progress: '',
  memo: '',
};

describe('useBooks', () => {
  it('初期状態は空', () => {
    const { result } = renderHook(() => useBooks());
    expect(result.current.books).toEqual([]);
    expect(result.current.undoSnapshot).toBeNull();
    expect(result.current.importError).toBeNull();
  });

  it('addBook で追加され、localStorage に v3 形式で保存される', () => {
    const { result } = renderHook(() => useBooks());
    let added = false;
    act(() => {
      added = result.current.addBook(wantValues);
    });
    expect(added).toBe(true);
    expect(result.current.books).toHaveLength(1);
    expect(result.current.books[0]).toMatchObject({
      title: '読みたい本',
      author: '著者A',
      status: 'want',
    });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      version: number;
      books: { title: string }[];
    };
    expect(saved.version).toBe(3);
    expect(saved.books[0].title).toBe('読みたい本');
  });

  it('タイトルが空白だけの本は追加されない', () => {
    const { result } = renderHook(() => useBooks());
    let added = true;
    act(() => {
      added = result.current.addBook({ ...wantValues, title: '  ' });
    });
    expect(added).toBe(false);
    expect(result.current.books).toEqual([]);
  });

  it('読了で追加すると読了日と評価が保持される', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook({
        title: '読了した本',
        author: '',
        status: 'finished',
        rating: 5,
        finishedDate: '2026-03-01',
        progress: '',
        memo: '最高',
      });
    });
    expect(result.current.books[0]).toMatchObject({
      status: 'finished',
      rating: 5,
      finishedDate: '2026-03-01',
      progress: undefined,
      memo: '最高',
    });
  });

  it('updateBook で編集でき、読了から読書中に変えると読了日が消える', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook({
        title: '対象の本',
        author: '著者',
        status: 'finished',
        rating: 3,
        finishedDate: '2026-03-01',
        progress: '',
        memo: '',
      });
    });
    const id = result.current.books[0].id;
    act(() => {
      result.current.updateBook(id, {
        title: '対象の本（改）',
        author: '著者',
        status: 'reading',
        rating: 3,
        finishedDate: '2026-03-01',
        progress: '',
        memo: '読み直し中',
      });
    });
    expect(result.current.books[0].title).toBe('対象の本（改）');
    expect(result.current.books[0].status).toBe('reading');
    expect(result.current.books[0].finishedDate).toBeUndefined();
    expect(result.current.books[0].memo).toBe('読み直し中');
  });

  it('タイトルを空にする編集は反映されない', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    const id = result.current.books[0].id;
    act(() => {
      result.current.updateBook(id, { ...wantValues, title: ' ' });
    });
    expect(result.current.books[0].title).toBe('読みたい本');
  });

  it('deleteBook のあと undoDelete で復元される', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    const id = result.current.books[0].id;
    act(() => {
      result.current.deleteBook(id);
    });
    expect(result.current.books).toEqual([]);
    expect(result.current.undoSnapshot?.action).toBe('delete');
    act(() => {
      result.current.undoDelete();
    });
    expect(result.current.books).toHaveLength(1);
    expect(result.current.books[0].title).toBe('読みたい本');
  });

  it('importBooks で v1 形式のファイルを取り込める', async () => {
    const { result } = renderHook(() => useBooks());
    const file = new File(
      [
        JSON.stringify({
          version: 1,
          books: [
            {
              id: 'imported-1',
              title: '取り込んだ本',
              author: '著者B',
              status: 'reading',
              createdAt: '2026-01-01T00:00:00.000Z',
            },
          ],
          updatedAt: '2026-01-02T00:00:00.000Z',
        }),
      ],
      'books.json',
      { type: 'application/json' },
    );
    await act(async () => {
      await result.current.importBooks(file);
    });
    expect(result.current.importError).toBeNull();
    expect(result.current.books).toHaveLength(1);
    expect(result.current.books[0].title).toBe('取り込んだ本');
    expect(result.current.undoSnapshot?.action).toBe('import');
  });

  it('importBooks で形式が不正なファイルはエラーになり、データは変わらない', async () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    const file = new File(['{"version": 42}'], 'books.json', { type: 'application/json' });
    await act(async () => {
      await result.current.importBooks(file);
    });
    expect(result.current.importError).toBe('ファイルの形式が正しくありません');
    expect(result.current.books).toHaveLength(1);
    expect(result.current.books[0].title).toBe('読みたい本');
  });

  it('importBooks で読み込み自体に失敗したファイルも形式エラーになる', async () => {
    const { result } = renderHook(() => useBooks());
    const brokenFile = {
      text: () => Promise.reject(new Error('read failed')),
    } as unknown as File;
    await act(async () => {
      await result.current.importBooks(brokenFile);
    });
    expect(result.current.importError).toBe('ファイルの形式が正しくありません');
    expect(result.current.books).toHaveLength(0);
  });

  it('exportBooks は JSON ファイルのダウンロードを開始する', () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    act(() => {
      result.current.exportBooks();
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('exportFinishedCsv は読了本の CSV ファイルのダウンロードを開始する', async () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:mock');
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL: vi.fn() });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook({
        ...wantValues,
        title: '読んだ本',
        status: 'finished',
        rating: 4,
        finishedDate: '2026-02-03',
      });
    });
    act(() => {
      result.current.exportFinishedCsv();
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toBe('text/csv');
    expect(await blob.text()).toContain('読んだ本,著者A,2026-02-03,4,,');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('copyFinishedTitles は読了本タイトル一覧をクリップボードにコピーする', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook({
        ...wantValues,
        title: '読んだ本',
        status: 'finished',
        finishedDate: '2026-02-03',
      });
    });
    act(() => {
      result.current.addBook({ ...wantValues, title: '読みたい本' });
    });
    await expect(result.current.copyFinishedTitles()).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith('読んだ本');
  });

  it('copyFinishedTitles は読了本が無いとコピーせず empty を返す', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { result } = renderHook(() => useBooks());
    await expect(result.current.copyFinishedTitles()).resolves.toBe('empty');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copyFinishedTitles はコピー失敗時に failed を返す', async () => {
    const writeText = vi.fn(async () => {
      throw new Error('denied');
    });
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook({ ...wantValues, title: '読んだ本', status: 'finished' });
    });
    await expect(result.current.copyFinishedTitles()).resolves.toBe('failed');
  });

  it('adoptData でクラウドのデータに置き換わり、更新日時も引き継がれる', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    expect(result.current.books).toHaveLength(1);
    const remoteBook = {
      id: 'remote-1',
      title: 'クラウドの本',
      author: '著者B',
      status: 'finished' as const,
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    act(() => {
      result.current.adoptData({ books: [remoteBook], updatedAt: '2026-12-03T00:00:00.000Z' });
    });
    expect(result.current.books).toEqual([remoteBook]);
    expect(result.current.dataUpdatedAt).toBe('2026-12-03T00:00:00.000Z');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      books: { title: string }[];
      updatedAt: string;
    };
    expect(saved.books[0].title).toBe('クラウドの本');
    expect(saved.updatedAt).toBe('2026-12-03T00:00:00.000Z');
  });

  it('adoptData で同じ配列参照でも、更新日時が変われば保存が走る', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    const books = result.current.books;
    act(() => {
      result.current.adoptData({ books, updatedAt: '2026-12-05T00:00:00.000Z' });
    });
    // 同じ配列参照でも、新しい配列として扱われて保存 effect が走ること
    expect(result.current.dataUpdatedAt).toBe('2026-12-05T00:00:00.000Z');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      updatedAt: string;
    };
    expect(saved.updatedAt).toBe('2026-12-05T00:00:00.000Z');
  });

  it('resetToGuest で本の一覧が空になり、ローカルキャッシュも空データで上書きされる', () => {
    const { result } = renderHook(() => useBooks());
    act(() => {
      result.current.addBook(wantValues);
    });
    expect(result.current.books).toHaveLength(1);
    act(() => {
      result.current.resetToGuest();
    });
    expect(result.current.books).toEqual([]);
    expect(result.current.undoSnapshot).toBeNull();
    // 保存 effect が空データを書き戻す（更新日時はそのときの現在時刻になる）
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      books: unknown[];
      updatedAt: string;
    };
    expect(saved.books).toEqual([]);
    expect(result.current.dataUpdatedAt).toBe(saved.updatedAt);
  });
});
