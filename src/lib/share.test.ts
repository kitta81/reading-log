import { describe, it, expect, afterEach, vi } from 'vitest';
import { shareBook } from './share';
import { buildShareText, SHARE_URL } from '../domain/share';
import type { Book } from '../domain/types';

const book: Book = {
  id: 'book-1',
  title: 'こころ',
  author: '夏目漱石',
  status: 'finished',
  rating: 4,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function stubShare(value: typeof navigator.share | undefined): void {
  Object.defineProperty(window.navigator, 'share', { value, configurable: true });
}

function stubClipboard(value: { writeText: (text: string) => Promise<void> } | undefined): void {
  Object.defineProperty(window.navigator, 'clipboard', { value, configurable: true });
}

function stubCanShare(value: ((data?: ShareData) => boolean) | undefined): void {
  Object.defineProperty(window.navigator, 'canShare', { value, configurable: true });
}

afterEach(() => {
  stubShare(undefined);
  stubClipboard(undefined);
  stubCanShare(undefined);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shareBook', () => {
  it('navigator.share が使える環境では title / text / url を渡して共有シートを開く', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);

    await expect(shareBook(book)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: '読書記録',
      text: buildShareText(book),
      url: SHARE_URL,
    });
  });

  it('共有シートをキャンセル（AbortError）した場合は cancelled を返し、クリップボードへは回さない', async () => {
    stubShare(vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')));
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });

    await expect(shareBook(book)).resolves.toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('navigator.share が無い環境では共有文＋URL をクリップボードにコピーする', async () => {
    stubShare(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });

    await expect(shareBook(book)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`${buildShareText(book)} ${SHARE_URL}`);
  });

  it('navigator.share が AbortError 以外で失敗した場合はクリップボードへフォールバックする', async () => {
    stubShare(vi.fn().mockRejectedValue(new Error('share failed')));
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });

    await expect(shareBook(book)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`${buildShareText(book)} ${SHARE_URL}`);
  });

  it('共有もクリップボードも使えない環境では failed を返す', async () => {
    stubShare(undefined);
    stubClipboard(undefined);

    await expect(shareBook(book)).resolves.toBe('failed');
  });

  it('クリップボードへのコピーが失敗した場合は failed を返す', async () => {
    stubShare(undefined);
    stubClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) });

    await expect(shareBook(book)).resolves.toBe('failed');
  });

  it('navigator 自体が無い環境では failed を返す', async () => {
    vi.stubGlobal('navigator', undefined);
    try {
      await expect(shareBook(book)).resolves.toBe('failed');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('shareBook（表紙画像つき共有）', () => {
  const bookWithCover: Book = {
    ...book,
    coverUrl: 'https://cover.openbd.jp/9784779115035.jpg',
  };

  function stubFetchImage(type = 'image/jpeg') {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['cover-image'], { type })),
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('表紙がある本では、画像を取得して File 化し files 付きで共有する', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(() => true);
    const fetchMock = stubFetchImage();

    await expect(shareBook(bookWithCover)).resolves.toBe('shared');
    expect(fetchMock).toHaveBeenCalledWith(bookWithCover.coverUrl);
    expect(share).toHaveBeenCalledTimes(1);
    const data = share.mock.calls[0][0] as ShareData;
    expect(data.title).toBe('読書記録');
    expect(data.text).toBe(buildShareText(bookWithCover));
    expect(data.url).toBe(SHARE_URL);
    expect(data.files).toHaveLength(1);
    const file = data.files?.[0];
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe('cover.jpg');
    expect(file?.type).toBe('image/jpeg');
  });

  it('表紙の MIME タイプに応じてファイル名の拡張子を変える', async () => {
    const cases: Array<[string, string]> = [
      ['image/png', 'cover.png'],
      ['image/webp', 'cover.webp'],
      ['image/gif', 'cover.gif'],
      ['image/avif', 'cover.jpg'],
    ];
    for (const [type, name] of cases) {
      const share = vi.fn().mockResolvedValue(undefined);
      stubShare(share);
      stubCanShare(() => true);
      stubFetchImage(type);

      await expect(shareBook(bookWithCover)).resolves.toBe('shared');
      const data = share.mock.calls[0][0] as ShareData;
      expect(data.files?.[0]?.name).toBe(name);
      expect(data.files?.[0]?.type).toBe(type);
    }
  });

  it('canShare が false の環境では画像を取得せずテキストのみで共有する', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(() => false);
    const fetchMock = stubFetchImage();

    await expect(shareBook(bookWithCover)).resolves.toBe('shared');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledWith({
      title: '読書記録',
      text: buildShareText(bookWithCover),
      url: SHARE_URL,
    });
  });

  it('canShare が無い環境では画像を取得せずテキストのみで共有する', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(undefined);
    const fetchMock = stubFetchImage();

    await expect(shareBook(bookWithCover)).resolves.toBe('shared');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledWith({
      title: '読書記録',
      text: buildShareText(bookWithCover),
      url: SHARE_URL,
    });
  });

  it('画像の取得に失敗した場合はテキストのみで共有する', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(() => true);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(shareBook(bookWithCover)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: '読書記録',
      text: buildShareText(bookWithCover),
      url: SHARE_URL,
    });
  });

  it('画像の取得が HTTP エラーの場合はテキストのみで共有する', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(() => true);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, blob: () => Promise.resolve(new Blob([])) }),
    );

    await expect(shareBook(bookWithCover)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: '読書記録',
      text: buildShareText(bookWithCover),
      url: SHARE_URL,
    });
  });

  it('files 付き共有をキャンセルした場合は cancelled を返し、再試行もクリップボードもしない', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    stubShare(share);
    stubCanShare(() => true);
    stubFetchImage();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });

    await expect(shareBook(bookWithCover)).resolves.toBe('cancelled');
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0]).toHaveProperty('files');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('files 付き共有が失敗した場合はテキストのみで共有し直す', async () => {
    const share = vi
      .fn()
      .mockRejectedValueOnce(new Error('files not supported'))
      .mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(() => true);
    stubFetchImage();

    await expect(shareBook(bookWithCover)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledTimes(2);
    expect(share.mock.calls[0][0]).toHaveProperty('files');
    expect(share.mock.calls[1][0]).toEqual({
      title: '読書記録',
      text: buildShareText(bookWithCover),
      url: SHARE_URL,
    });
  });

  it('表紙がある本でも navigator.share が無い環境では画像を取得せずクリップボードにコピーする', async () => {
    stubShare(undefined);
    stubCanShare(() => true);
    const fetchMock = stubFetchImage();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });

    await expect(shareBook(bookWithCover)).resolves.toBe('copied');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith(`${buildShareText(bookWithCover)} ${SHARE_URL}`);
  });

  it('表紙が無い本では canShare があっても画像を取得しない', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    stubCanShare(() => true);
    const fetchMock = stubFetchImage();

    await expect(shareBook(book)).resolves.toBe('shared');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledWith({
      title: '読書記録',
      text: buildShareText(book),
      url: SHARE_URL,
    });
  });
});
