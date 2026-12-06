import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseGoogleBooksResponse, searchGoogleBooks } from './googleBooks';

// Google Books API の実際のレスポンス形式（公式仕様どおり）に沿ったフィクスチャ
const googleBooksFixture = {
  kind: 'books#volumes',
  totalItems: 2,
  items: [
    {
      kind: 'books#volume',
      id: 'vol-1',
      volumeInfo: {
        title: '坊っちゃん',
        authors: ['夏目漱石'],
        publisher: '新潮社',
        publishedDate: '1950-01-01',
        industryIdentifiers: [
          { type: 'ISBN_10', identifier: '4101010013' },
          { type: 'ISBN_13', identifier: '9784101010016' },
        ],
        imageLinks: {
          smallThumbnail:
            'http://books.google.com/books/content?id=vol-1&printsec=frontcover&img=1&zoom=5&edge=curl&source=gbs_api',
          thumbnail:
            'http://books.google.com/books/content?id=vol-1&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api',
        },
      },
    },
    {
      kind: 'books#volume',
      id: 'vol-2',
      volumeInfo: {
        title: '坊っちゃん（青空文庫）',
        publishedDate: '2012',
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('parseGoogleBooksResponse', () => {
  it('候補にタイトル・著者・出版年・ISBN・表紙を正規化する', () => {
    const candidates = parseGoogleBooksResponse(googleBooksFixture);
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toEqual({
      id: 'vol-1',
      title: '坊っちゃん',
      author: '夏目漱石',
      year: '1950',
      isbn: '9784101010016',
      coverUrl:
        'https://books.google.com/books/content?id=vol-1&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api',
    });
  });

  it('ISBN は ISBN_13 を優先し、無ければ ISBN_10 を使う', () => {
    const candidates = parseGoogleBooksResponse({
      items: [
        {
          id: 'a',
          volumeInfo: {
            title: '本',
            industryIdentifiers: [{ type: 'ISBN_10', identifier: '4101010013' }],
          },
        },
      ],
    });
    expect(candidates[0].isbn).toBe('4101010013');
  });

  it('著者が複数ならカンマ区切りでつなぎ、欠けている項目は未設定にする', () => {
    const candidates = parseGoogleBooksResponse(googleBooksFixture);
    expect(candidates[1]).toEqual({
      id: 'vol-2',
      title: '坊っちゃん（青空文庫）',
      author: '',
      year: '2012',
      isbn: undefined,
      coverUrl: undefined,
    });

    const multi = parseGoogleBooksResponse({
      items: [{ id: 'm', volumeInfo: { title: '共著', authors: ['著者A', '著者B'] } }],
    });
    expect(multi[0].author).toBe('著者A, 著者B');
  });

  it('表紙は thumbnail を優先し、無ければ smallThumbnail を使う。http は https に置換する', () => {
    const candidates = parseGoogleBooksResponse({
      items: [
        {
          id: 's',
          volumeInfo: {
            title: '本',
            imageLinks: { smallThumbnail: 'http://example.com/small.jpg' },
          },
        },
      ],
    });
    expect(candidates[0].coverUrl).toBe('https://example.com/small.jpg');
  });

  it('形式が不正なレスポンスやタイトルが無い項目は候補にしない', () => {
    expect(parseGoogleBooksResponse(null)).toEqual([]);
    expect(parseGoogleBooksResponse('text')).toEqual([]);
    expect(parseGoogleBooksResponse({})).toEqual([]);
    expect(parseGoogleBooksResponse({ items: 'x' })).toEqual([]);
    expect(
      parseGoogleBooksResponse({
        items: [{ id: 'x', volumeInfo: {} }, { volumeInfo: { title: '本' } }],
      }),
    ).toEqual([
      { id: '', title: '本', author: '', year: undefined, isbn: undefined, coverUrl: undefined },
    ]);
  });
});

describe('searchGoogleBooks', () => {
  it('タイトル検索の URL で取得し、正規化した候補を返す', async () => {
    let requestedUrl = '';
    const fetchMock = vi.fn(async (input: unknown) => {
      requestedUrl = String(input);
      return { ok: true, json: async () => googleBooksFixture };
    });
    vi.stubGlobal('fetch', fetchMock);

    const candidates = await searchGoogleBooks('坊っちゃん');
    expect(candidates).toHaveLength(2);
    expect(requestedUrl).toContain('https://www.googleapis.com/books/v1/volumes');
    expect(requestedUrl).toContain(encodeURIComponent('intitle:坊っちゃん'));
  });

  it('HTTP エラー（429 等）のときは空の候補を返す', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) })),
    );
    await expect(searchGoogleBooks('坊っちゃん')).resolves.toEqual([]);
  });

  it('通信自体が失敗したときは例外を投げる（呼び出し側で握る）', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await expect(searchGoogleBooks('坊っちゃん')).rejects.toThrow('offline');
  });

  it('API キーが環境変数にあれば key パラメータを付ける', async () => {
    vi.stubEnv('VITE_GOOGLE_BOOKS_API_KEY', 'test-api-key');
    let requestedUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        requestedUrl = String(input);
        return { ok: true, json: async () => ({ items: [] }) };
      }),
    );
    await searchGoogleBooks('坊っちゃん');
    expect(requestedUrl).toContain('key=test-api-key');
  });

  it('API キーが空文字なら key パラメータを付けない', async () => {
    vi.stubEnv('VITE_GOOGLE_BOOKS_API_KEY', '');
    let requestedUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        requestedUrl = String(input);
        return { ok: true, json: async () => ({ items: [] }) };
      }),
    );
    await searchGoogleBooks('坊っちゃん');
    expect(requestedUrl).not.toContain('key=');
  });
});
