import { buildShareText, SHARE_URL } from '../domain/share';
import type { Book } from '../domain/types';

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

type ShareAttempt = 'shared' | 'cancelled' | 'failed';

// 表紙画像の MIME タイプから、共有用ファイルの名前を決める
function coverFileName(type: string): string {
  switch (type) {
    case 'image/png':
      return 'cover.png';
    case 'image/webp':
      return 'cover.webp';
    case 'image/gif':
      return 'cover.gif';
    default:
      return 'cover.jpg';
  }
}

// 表紙画像を共有用の File として取得する。
// ファイル共有に対応しない環境（canShare が無い・false）では取得自体を行わず、
// 取得に失敗した場合（CORS・ネットワーク・HTTP エラー）も undefined を返して、
// テキストのみの共有へフォールバックさせる。
// 直接取得できない配信元（Google Books 等、CORS 非対応）については、
// 直接取得に失敗したときにプロキシ経由の再取得を試みる
async function fetchCoverFile(book: Book): Promise<File | undefined> {
  if (book.coverUrl === undefined || book.coverUrl === '') {
    return undefined;
  }
  if (typeof navigator.canShare !== 'function') {
    return undefined;
  }
  // 実ファイルを取得する前に、空の File でファイル共有の可否を確認する
  const probe = new File([], 'cover.jpg', { type: 'image/jpeg' });
  if (!navigator.canShare({ files: [probe] })) {
    return undefined;
  }
  try {
    const res = await fetch(book.coverUrl);
    if (res.ok) {
      const blob = await res.blob();
      return new File([blob], coverFileName(blob.type), { type: blob.type });
    }
    if (res.status === 404) {
      // 画像自体が存在しないため、プロキシ経由でも取得できない
      return undefined;
    }
  } catch {
    // 直接取得に失敗した場合はプロキシ経由を試みる
  }
  return fetchCoverFileViaProxy(book.coverUrl);
}

// 表紙画像をプロキシ経由で取得する。プロキシは Supabase Edge Function
// （cover-proxy）で、ブラウザからは CORS で読めない配信元の画像を中継する。
// 接続情報は環境変数 VITE_COVER_PROXY_URL / VITE_COVER_PROXY_KEY（anon キー）で、
// どちらかでも未設定ならプロキシは使わない。取得に失敗した場合も undefined を
// 返して、テキストのみの共有へフォールバックさせる
async function fetchCoverFileViaProxy(coverUrl: string): Promise<File | undefined> {
  const proxyUrl = import.meta.env.VITE_COVER_PROXY_URL as string | undefined;
  const proxyKey = import.meta.env.VITE_COVER_PROXY_KEY as string | undefined;
  if (proxyUrl === undefined || proxyUrl === '' || proxyKey === undefined || proxyKey === '') {
    return undefined;
  }
  try {
    const endpoint = new URL(proxyUrl);
    endpoint.searchParams.set('url', coverUrl);
    const res = await fetch(endpoint.toString(), {
      headers: { apikey: proxyKey, Authorization: `Bearer ${proxyKey}` },
    });
    if (!res.ok) {
      return undefined;
    }
    const blob = await res.blob();
    return new File([blob], coverFileName(blob.type), { type: blob.type });
  } catch {
    return undefined;
  }
}

// 共有シートを1回開く。キャンセル（AbortError）は正常系として切り分ける
async function tryShare(data: ShareData): Promise<ShareAttempt> {
  try {
    await navigator.share(data);
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return 'cancelled';
    }
    return 'failed';
  }
}

// 本を共有する。Web Share API が使える環境では共有シートを開き、
// 表紙がある本では表紙画像ファイルも一緒に渡す。
// 使えない環境では共有文＋URL をクリップボードにコピーする。
// 共有シートのキャンセル（AbortError）は異常として扱わず、
// それ以外の失敗は一段ずつフォールバックする（files 付き → テキストのみ → クリップボード）
export async function shareBook(book: Book): Promise<ShareResult> {
  const text = buildShareText(book);
  if (typeof navigator === 'undefined') {
    return 'failed';
  }
  if (typeof navigator.share === 'function') {
    const base: ShareData = { title: '読書記録', text, url: SHARE_URL };
    const file = await fetchCoverFile(book);
    if (file !== undefined) {
      const withFile = await tryShare({ ...base, files: [file] });
      if (withFile !== 'failed') {
        return withFile;
      }
      // ファイル付きで開けなかった場合は、テキストのみで共有し直す
    }
    const textOnly = await tryShare(base);
    if (textOnly !== 'failed') {
      return textOnly;
    }
    // 共有シートが開けなかった場合はクリップボードへフォールバックする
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
