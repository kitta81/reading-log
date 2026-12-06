import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useBookSearch } from './useBookSearch';
import type { BookCandidate } from '../lib/googleBooks';

const { searchMock, coversMock } = vi.hoisted(() => ({
  searchMock: vi.fn(),
  coversMock: vi.fn(),
}));

vi.mock('../lib/googleBooks', () => ({
  searchGoogleBooks: searchMock,
}));

vi.mock('../lib/openBd', () => ({
  fetchOpenBdCovers: coversMock,
  // マージ処理自体は openBd.test.ts で検証するため、ここでは単純な差し替えで代用する
  applyOpenBdCovers: (candidates: BookCandidate[], covers: Map<string, string>) =>
    candidates.map((c) => {
      const cover = c.isbn !== undefined ? covers.get(c.isbn) : undefined;
      return cover !== undefined ? { ...c, coverUrl: cover } : c;
    }),
}));

const candidateA: BookCandidate = {
  id: 'a',
  title: '坊っちゃん',
  author: '夏目漱石',
  isbn: '9784101010016',
  coverUrl: 'https://books.google.com/thumb-a.jpg',
};
const candidateB: BookCandidate = { id: 'b', title: '坊っちゃん（新版）', author: '夏目漱石' };

beforeEach(() => {
  vi.useFakeTimers();
  searchMock.mockReset();
  coversMock.mockReset();
  coversMock.mockResolvedValue(new Map());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useBookSearch', () => {
  it('クエリが空なら検索しない', async () => {
    const { result } = renderHook(() => useBookSearch('  '));
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(searchMock).not.toHaveBeenCalled();
    expect(result.current.candidates).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it('入力から 300ms 経つまでは検索せず、経過後に検索して候補を返す', async () => {
    searchMock.mockResolvedValue([candidateA]);
    const { result } = renderHook(() => useBookSearch('坊っちゃん'));
    expect(searchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(299);
    });
    expect(searchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(searchMock).toHaveBeenCalledTimes(1);
    expect(searchMock.mock.calls[0][0]).toBe('坊っちゃん');
    expect(result.current.candidates).toEqual([candidateA]);
    expect(result.current.isSearching).toBe(false);
  });

  it('検索中は isSearching が true になる', async () => {
    let resolveSearch: (v: BookCandidate[]) => void = () => undefined;
    searchMock.mockImplementation(
      () =>
        new Promise<BookCandidate[]>((resolve) => {
          resolveSearch = resolve;
        }),
    );
    const { result } = renderHook(() => useBookSearch('坊っちゃん'));
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.isSearching).toBe(true);

    await act(async () => {
      resolveSearch([]);
    });
    expect(result.current.isSearching).toBe(false);
  });

  it('候補の ISBN について openBD の表紙を取得し、表紙を差し替える', async () => {
    searchMock.mockResolvedValue([candidateA]);
    coversMock.mockResolvedValue(
      new Map([['9784101010016', 'https://cover.openbd.jp/9784101010016.jpg']]),
    );
    const { result } = renderHook(() => useBookSearch('坊っちゃん'));
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(coversMock).toHaveBeenCalledWith(['9784101010016'], expect.anything());
    expect(result.current.candidates[0].coverUrl).toBe('https://cover.openbd.jp/9784101010016.jpg');
  });

  it('検索が失敗しても例外にならず、候補は空になる', async () => {
    searchMock.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useBookSearch('坊っちゃん'));
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.candidates).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it('古い検索の応答が、新しい検索の結果を上書きしない', async () => {
    let resolveFirst: (v: BookCandidate[]) => void = () => undefined;
    searchMock.mockImplementationOnce(
      () =>
        new Promise<BookCandidate[]>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    searchMock.mockResolvedValueOnce([candidateB]);
    const { result, rerender } = renderHook(({ q }) => useBookSearch(q), {
      initialProps: { q: '坊' },
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    rerender({ q: '坊っちゃん' });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.candidates).toEqual([candidateB]);

    await act(async () => {
      resolveFirst([candidateA]);
    });
    expect(result.current.candidates).toEqual([candidateB]);
  });

  it('クエリを消すと候補も消える', async () => {
    searchMock.mockResolvedValue([candidateA]);
    const { result, rerender } = renderHook(({ q }) => useBookSearch(q), {
      initialProps: { q: '坊っちゃん' },
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.candidates).toEqual([candidateA]);

    rerender({ q: '' });
    expect(result.current.candidates).toEqual([]);
  });

  it('古い検索の失敗が、新しい検索の結果を消さない', async () => {
    let rejectFirst: (e: Error) => void = () => undefined;
    searchMock.mockImplementationOnce(
      () =>
        new Promise<BookCandidate[]>((_resolve, reject) => {
          rejectFirst = reject;
        }),
    );
    searchMock.mockResolvedValueOnce([candidateB]);
    const { result, rerender } = renderHook(({ q }) => useBookSearch(q), {
      initialProps: { q: '坊' },
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    rerender({ q: '坊っちゃん' });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.candidates).toEqual([candidateB]);

    await act(async () => {
      rejectFirst(new Error('offline'));
    });
    expect(result.current.candidates).toEqual([candidateB]);
    expect(result.current.isSearching).toBe(false);
  });

  it('検索中にクエリを消して同じ文字を入れ直しても、デバウンス中は検索中にならない', async () => {
    searchMock.mockImplementation(() => new Promise<BookCandidate[]>(() => undefined));
    const { result, rerender } = renderHook(({ q }) => useBookSearch(q), {
      initialProps: { q: '坊' },
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.isSearching).toBe(true);

    rerender({ q: '' });
    rerender({ q: '坊' });
    // 前回の検索中状態が残っていると、まだ検索が始まっていないのに true になってしまう
    expect(result.current.isSearching).toBe(false);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.isSearching).toBe(true);
  });
});
