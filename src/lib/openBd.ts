// openBD（https://openbd.jp）のクライアント。ISBN から書誌を取得し、表紙画像の URL を得る。
// 表紙が無い・取得できない場合は Google Books の表紙にフォールバックするため、
// このモジュールの関数は失敗しても例外を投げず、空の結果を返す
import type { BookCandidate } from './googleBooks';

const API_URL = 'https://api.openbd.jp/v1/get';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// openBD のレスポンス（書誌の配列。該当なしは null）から、表紙がある書誌だけを
// ISBN → 表紙 URL の対応に変換する
export function parseOpenBdResponse(json: unknown): Map<string, string> {
  const covers = new Map<string, string>();
  if (!Array.isArray(json)) return covers;
  for (const item of json) {
    if (!isRecord(item) || !isRecord(item.summary)) continue;
    const { isbn, cover } = item.summary;
    if (typeof isbn === 'string' && typeof cover === 'string' && cover !== '') {
      covers.set(isbn, cover);
    }
  }
  return covers;
}

// 複数 ISBN の表紙を1回のリクエストで取得する
export async function fetchOpenBdCovers(
  isbns: string[],
  signal?: AbortSignal,
): Promise<Map<string, string>> {
  if (isbns.length === 0) return new Map();
  try {
    const res = await fetch(`${API_URL}?isbn=${isbns.join(',')}`, { signal });
    if (!res.ok) return new Map();
    return parseOpenBdResponse(await res.json());
  } catch {
    return new Map();
  }
}

// openBD に表紙がある候補だけ、表紙 URL を差し替える（元の候補は変更しない）
export function applyOpenBdCovers(
  candidates: BookCandidate[],
  covers: Map<string, string>,
): BookCandidate[] {
  return candidates.map((candidate) => {
    const cover = candidate.isbn !== undefined ? covers.get(candidate.isbn) : undefined;
    return cover !== undefined ? { ...candidate, coverUrl: cover } : candidate;
  });
}
