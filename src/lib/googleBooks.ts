// Google Books API のクライアント。タイトル検索で書誌候補を取得する。
// API キーは任意（環境変数 VITE_GOOGLE_BOOKS_API_KEY）。キーなしでも検索できるが、
// 共有クォータの都合で失敗することがある。失敗は「候補なし」として扱い、本体の入力は妨げない

export interface BookCandidate {
  // Google Books のボリューム ID
  id: string;
  title: string;
  // 著者。複数いる場合はカンマ区切りでつないだ文字列
  author: string;
  // 出版年（YYYY）。レスポンスから年が取れた場合のみ
  year?: string;
  // ISBN。ISBN_13 を優先し、無ければ ISBN_10
  isbn?: string;
  // 表紙画像の URL（https 化済み）
  coverUrl?: string;
}

const API_BASE = 'https://www.googleapis.com/books/v1/volumes';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toHttps(url: string): string {
  return url.startsWith('http://') ? `https://${url.slice('http://'.length)}` : url;
}

function pickIsbn(identifiers: unknown): string | undefined {
  if (!Array.isArray(identifiers)) return undefined;
  let isbn10: string | undefined;
  for (const entry of identifiers) {
    if (!isRecord(entry) || typeof entry.identifier !== 'string') continue;
    if (entry.type === 'ISBN_13') return entry.identifier;
    if (entry.type === 'ISBN_10') isbn10 = entry.identifier;
  }
  return isbn10;
}

function pickYear(publishedDate: unknown): string | undefined {
  if (typeof publishedDate !== 'string') return undefined;
  const match = publishedDate.match(/^\d{4}/);
  return match === null ? undefined : match[0];
}

function pickCoverUrl(imageLinks: unknown): string | undefined {
  if (!isRecord(imageLinks)) return undefined;
  const url =
    typeof imageLinks.thumbnail === 'string'
      ? imageLinks.thumbnail
      : typeof imageLinks.smallThumbnail === 'string'
        ? imageLinks.smallThumbnail
        : undefined;
  return url === undefined ? undefined : toHttps(url);
}

// Google Books API のレスポンスを候補の配列に正規化する。形式が不正な要素は候補にしない
export function parseGoogleBooksResponse(json: unknown): BookCandidate[] {
  if (!isRecord(json) || !Array.isArray(json.items)) return [];
  const candidates: BookCandidate[] = [];
  for (const item of json.items) {
    if (!isRecord(item) || !isRecord(item.volumeInfo)) continue;
    const info = item.volumeInfo;
    if (typeof info.title !== 'string' || info.title === '') continue;
    const authors = Array.isArray(info.authors)
      ? info.authors.filter((a): a is string => typeof a === 'string')
      : [];
    candidates.push({
      id: typeof item.id === 'string' ? item.id : '',
      title: info.title,
      author: authors.join(', '),
      year: pickYear(info.publishedDate),
      isbn: pickIsbn(info.industryIdentifiers),
      coverUrl: pickCoverUrl(info.imageLinks),
    });
  }
  return candidates;
}

// タイトルで候補を検索する。HTTP エラー時は空の候補を返し、通信自体の失敗は例外として投げる
export async function searchGoogleBooks(
  query: string,
  signal?: AbortSignal,
): Promise<BookCandidate[]> {
  const params = new URLSearchParams({
    q: `intitle:${query}`,
    maxResults: '10',
    langRestrict: 'ja',
  });
  const apiKey = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY as string | undefined;
  if (apiKey !== undefined && apiKey !== '') {
    params.set('key', apiKey);
  }
  const res = await fetch(`${API_BASE}?${params.toString()}`, { signal });
  if (!res.ok) return [];
  return parseGoogleBooksResponse(await res.json());
}
