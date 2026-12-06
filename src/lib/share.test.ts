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

afterEach(() => {
  stubShare(undefined);
  stubClipboard(undefined);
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
