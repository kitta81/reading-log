import { useEffect, useState } from 'react';
import { searchGoogleBooks } from '../lib/googleBooks';
import type { BookCandidate } from '../lib/googleBooks';
import { applyOpenBdCovers, fetchOpenBdCovers } from '../lib/openBd';

// タイトル入力に対する候補検索。入力が落ち着いてから検索する（デバウンス）
const DEBOUNCE_MS = 300;

interface SearchResult {
  // 検索したクエリ。現在の入力と一致する結果だけを表示に使う
  query: string;
  candidates: BookCandidate[];
}

// タイトル文字列で書誌候補を検索するフック。
// Google Books で候補を取り、ISBN がある候補は openBD の表紙で差し替える。
// 検索の失敗は「候補なし」として扱い、例外にはしない（手入力を妨げない）
export function useBookSearch(query: string): {
  candidates: BookCandidate[];
  isSearching: boolean;
} {
  const [result, setResult] = useState<SearchResult>({ query: '', candidates: [] });
  const [searchingQuery, setSearchingQuery] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q === '') return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearchingQuery(q);
      void (async () => {
        try {
          const results = await searchGoogleBooks(q, controller.signal);
          const isbns = [
            ...new Set(
              results.map((r) => r.isbn).filter((isbn): isbn is string => isbn !== undefined),
            ),
          ];
          const covers = await fetchOpenBdCovers(isbns, controller.signal);
          if (cancelled) return;
          setResult({ query: q, candidates: applyOpenBdCovers(results, covers) });
        } catch {
          if (!cancelled) setResult({ query: q, candidates: [] });
        } finally {
          if (!cancelled) setSearchingQuery(null);
        }
      })();
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
      // このクエリの検索中表示が残っていたら消す（クエリが変わった・消えた場合に古い状態を残さない）
      setSearchingQuery((prev) => (prev === q ? null : prev));
    };
  }, [query]);

  const q = query.trim();
  return {
    candidates: q !== '' && result.query === q ? result.candidates : [],
    isSearching: searchingQuery !== null && searchingQuery === q,
  };
}
