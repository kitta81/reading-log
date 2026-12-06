import { buildShareText, SHARE_URL } from '../domain/share';
import type { Book } from '../domain/types';

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

// 本を共有する。Web Share API が使える環境では共有シートを開き、
// 使えない環境では共有文＋URL をクリップボードにコピーする。
// 共有シートのキャンセル（AbortError）は異常として扱わず、
// それ以外の失敗はクリップボードへフォールバックする
export async function shareBook(book: Book): Promise<ShareResult> {
  const text = buildShareText(book);
  if (typeof navigator === 'undefined') {
    return 'failed';
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: '読書記録', text, url: SHARE_URL });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      // 共有シートが開けなかった場合はクリップボードへフォールバックする
    }
  }
  if (typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(`${text} ${SHARE_URL}`);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}
