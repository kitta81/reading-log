import { describe, it, expect, vi, afterEach } from 'vitest';
import { applyOpenBdCovers, fetchOpenBdCovers, parseOpenBdResponse } from './openBd';
import type { BookCandidate } from './googleBooks';

// openBD の実際のレスポンス形式に沿ったフィクスチャ。
// 9784022648716 は実在の書誌（表紙なし＝cover が空文字）、もう1件は表紙ありの例
const openBdFixture = [
  null,
  {
    onix: { RecordReference: '9784022648716' },
    summary: {
      isbn: '9784022648716',
      title: 'ブルーブラッド : 警視庁特別取締官',
      publisher: '朝日新聞出版',
      pubdate: '201712',
      cover: '',
      author: '六道,慧',
    },
  },
  {
    summary: {
      isbn: '9784101010016',
      title: '坊っちゃん',
      publisher: '新潮社',
      pubdate: '195001',
      cover: 'https://cover.openbd.jp/9784101010016.jpg',
      author: '夏目漱石',
    },
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseOpenBdResponse', () => {
  it('表紙がある書誌だけを ISBN → 表紙 URL の対応にする', () => {
    const covers = parseOpenBdResponse(openBdFixture);
    expect(covers.size).toBe(1);
    expect(covers.get('9784101010016')).toBe('https://cover.openbd.jp/9784101010016.jpg');
    expect(covers.has('9784022648716')).toBe(false);
  });

  it('形式が不正なレスポンスは空の対応を返す', () => {
    expect(parseOpenBdResponse(null).size).toBe(0);
    expect(parseOpenBdResponse({}).size).toBe(0);
    expect(parseOpenBdResponse([null, { summary: {} }, 'x']).size).toBe(0);
  });
});

describe('fetchOpenBdCovers', () => {
  it('複数 ISBN を1回のリクエストで取得する', async () => {
    let requestedUrl = '';
    const fetchMock = vi.fn(async (input: unknown) => {
      requestedUrl = String(input);
      return { ok: true, json: async () => openBdFixture };
    });
    vi.stubGlobal('fetch', fetchMock);

    const covers = await fetchOpenBdCovers(['9784022648716', '9784101010016']);
    expect(covers.get('9784101010016')).toBe('https://cover.openbd.jp/9784101010016.jpg');
    expect(requestedUrl).toContain('https://api.openbd.jp/v1/get');
    expect(requestedUrl).toContain('isbn=9784022648716,9784101010016');
  });

  it('ISBN が無ければリクエストしない', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchOpenBdCovers([])).resolves.toEqual(new Map());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('HTTP エラーや通信失敗でも例外にせず、空の対応を返す', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, json: async () => null })),
    );
    await expect(fetchOpenBdCovers(['9784101010016'])).resolves.toEqual(new Map());

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await expect(fetchOpenBdCovers(['9784101010016'])).resolves.toEqual(new Map());
  });
});

describe('applyOpenBdCovers', () => {
  const candidates: BookCandidate[] = [
    {
      id: 'a',
      title: '坊っちゃん',
      author: '夏目漱石',
      isbn: '9784101010016',
      coverUrl: 'https://books.google.com/thumb-a.jpg',
    },
    {
      id: 'b',
      title: '表紙が openBD に無い本',
      author: '',
      isbn: '9784022648716',
      coverUrl: 'https://books.google.com/thumb-b.jpg',
    },
    { id: 'c', title: 'ISBN が無い本', author: '' },
  ];

  it('openBD に表紙がある候補だけ表紙を差し替える', () => {
    const covers = new Map([['9784101010016', 'https://cover.openbd.jp/9784101010016.jpg']]);
    const merged = applyOpenBdCovers(candidates, covers);
    expect(merged[0].coverUrl).toBe('https://cover.openbd.jp/9784101010016.jpg');
    expect(merged[1].coverUrl).toBe('https://books.google.com/thumb-b.jpg');
    expect(merged[2].coverUrl).toBeUndefined();
  });

  it('元の候補は変更しない（イミュータブル）', () => {
    const covers = new Map([['9784101010016', 'https://cover.openbd.jp/9784101010016.jpg']]);
    applyOpenBdCovers(candidates, covers);
    expect(candidates[0].coverUrl).toBe('https://books.google.com/thumb-a.jpg');
  });
});
