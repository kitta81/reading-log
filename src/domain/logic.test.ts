import { describe, it, expect } from 'vitest';
import {
  annualGoalProgress,
  buildBookFields,
  computeBookStats,
  filterBooks,
  finishedYears,
  formatRatingDistribution,
  formatStatusSummary,
  matchesQuery,
  normalizeAnnualGoal,
  pickRandomWantBook,
  readingElapsedDays,
  todayString,
} from './logic';
import { statusLabel } from './types';
import type { Book, BookStatus } from './types';

function book(partial: Partial<Book>): Book {
  return {
    id: 'id-1',
    title: 'タイトル',
    author: '著者',
    status: 'want',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  };
}

describe('todayString', () => {
  it('YYYY-MM-DD 形式の文字列を返す', () => {
    expect(todayString()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('buildBookFields', () => {
  it('タイトル・著者・メモの前後の空白を取り除く', () => {
    const fields = buildBookFields({
      title: '  坊っちゃん  ',
      author: '  夏目漱石 ',
      status: 'want',
      rating: 0,
      finishedDate: '',
      progress: '',
      memo: '  面白かった ',
    });
    expect(fields.title).toBe('坊っちゃん');
    expect(fields.author).toBe('夏目漱石');
    expect(fields.memo).toBe('面白かった');
  });

  it('評価が 0 のときは評価なし（undefined）にする', () => {
    const fields = buildBookFields({
      title: '本',
      author: '',
      status: 'want',
      rating: 0,
      finishedDate: '',
      progress: '',
      memo: '',
    });
    expect(fields.rating).toBeUndefined();
    expect(fields.memo).toBeUndefined();
  });

  it('評価が 1〜5 のときはその値を保持する', () => {
    const fields = buildBookFields({
      title: '本',
      author: '',
      status: 'finished',
      rating: 4,
      finishedDate: '2026-02-01',
      progress: '',
      memo: '',
    });
    expect(fields.rating).toBe(4);
  });

  it('状態が「読了」のときだけ読了日を保持する', () => {
    const finished = buildBookFields({
      title: '本',
      author: '',
      status: 'finished',
      rating: 0,
      finishedDate: '2026-02-01',
      progress: '',
      memo: '',
    });
    expect(finished.finishedDate).toBe('2026-02-01');

    const reading = buildBookFields({
      title: '本',
      author: '',
      status: 'reading',
      rating: 0,
      finishedDate: '2026-02-01',
      progress: '',
      memo: '',
    });
    expect(reading.finishedDate).toBeUndefined();
  });

  it('候補から得た ISBN と表紙 URL を保持し、ISBN の前後の空白を取り除く', () => {
    const fields = buildBookFields({
      title: '本',
      author: '',
      status: 'want',
      rating: 0,
      finishedDate: '',
      progress: '',
      memo: '',
      isbn: '  9784101010016 ',
      coverUrl: 'https://cover.openbd.jp/9784101010016.jpg',
    });
    expect(fields.isbn).toBe('9784101010016');
    expect(fields.coverUrl).toBe('https://cover.openbd.jp/9784101010016.jpg');
  });

  it('ISBN と表紙 URL が未設定（空文字・未指定）なら undefined にする', () => {
    const fields = buildBookFields({
      title: '本',
      author: '',
      status: 'want',
      rating: 0,
      finishedDate: '',
      progress: '',
      memo: '',
      isbn: '  ',
      coverUrl: '',
    });
    expect(fields.isbn).toBeUndefined();
    expect(fields.coverUrl).toBeUndefined();

    const withoutOptionals = buildBookFields({
      title: '本',
      author: '',
      status: 'want',
      rating: 0,
      finishedDate: '',
      progress: '',
      memo: '',
    });
    expect(withoutOptionals.isbn).toBeUndefined();
    expect(withoutOptionals.coverUrl).toBeUndefined();
  });

  it('状態が「読書中」のときだけ進捗メモを保持し、前後の空白を取り除く', () => {
    const reading = buildBookFields({
      title: '本',
      author: '',
      status: 'reading',
      rating: 0,
      finishedDate: '',
      progress: '  120ページまで ',
      memo: '',
    });
    expect(reading.progress).toBe('120ページまで');

    const finished = buildBookFields({
      title: '本',
      author: '',
      status: 'finished',
      rating: 0,
      finishedDate: '2026-02-01',
      progress: '120ページまで',
      memo: '',
    });
    expect(finished.progress).toBeUndefined();

    const want = buildBookFields({
      title: '本',
      author: '',
      status: 'want',
      rating: 0,
      finishedDate: '',
      progress: '120ページまで',
      memo: '',
    });
    expect(want.progress).toBeUndefined();
  });

  it('進捗メモが空（空白のみ含む）なら未設定にする', () => {
    const fields = buildBookFields({
      title: '本',
      author: '',
      status: 'reading',
      rating: 0,
      finishedDate: '',
      progress: '  ',
      memo: '',
    });
    expect(fields.progress).toBeUndefined();
  });
});

describe('matchesQuery', () => {
  const target = book({ title: 'The Hobbit', author: 'J.R.R. Tolkien', memo: '冒険の物語' });

  it('空の検索語はすべてに一致する', () => {
    expect(matchesQuery(target, '')).toBe(true);
    expect(matchesQuery(target, '  ')).toBe(true);
  });

  it('タイトル・著者・メモを対象に、大文字小文字を区別せず部分一致する', () => {
    expect(matchesQuery(target, 'hobbit')).toBe(true);
    expect(matchesQuery(target, 'TOLKIEN')).toBe(true);
    expect(matchesQuery(target, '冒険')).toBe(true);
  });

  it('どれにも含まれなければ一致しない', () => {
    expect(matchesQuery(target, 'ガリバー')).toBe(false);
  });

  it('進捗メモも検索の対象になる', () => {
    const reading = book({ status: 'reading', progress: '第3章まで' });
    expect(matchesQuery(reading, '第3章')).toBe(true);
    expect(matchesQuery(reading, '第4章')).toBe(false);
  });
});

describe('filterBooks', () => {
  const books: Book[] = [
    book({ id: 'a', title: '古い本', status: 'want', createdAt: '2026-01-01T00:00:00.000Z' }),
    book({ id: 'b', title: '新しい本', status: 'reading', createdAt: '2026-03-01T00:00:00.000Z' }),
    book({ id: 'c', title: '中間の本', status: 'finished', createdAt: '2026-02-01T00:00:00.000Z' }),
  ];

  it('状態が all のときは全件を新しい順に返す', () => {
    const result = filterBooks(books, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'c', 'a']);
  });

  it('登録日時が同じ本は元の並びを保つ', () => {
    const sameTime = '2026-02-01T00:00:00.000Z';
    const tied = [book({ id: 'x', createdAt: sameTime }), book({ id: 'y', createdAt: sameTime })];
    const result = filterBooks(tied, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['x', 'y']);
  });

  it('状態で絞り込む', () => {
    const result = filterBooks(books, {
      status: 'reading',
      query: '',
      sort: 'created',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b']);
  });

  it('検索語と状態を組み合わせて絞り込む', () => {
    const result = filterBooks(books, {
      status: 'all',
      query: '本',
      sort: 'created',
      finishedYear: 'all',
    });
    expect(result).toHaveLength(3);
    const narrowed = filterBooks(books, {
      status: 'finished',
      query: '中間',
      sort: 'created',
      finishedYear: 'all',
    });
    expect(narrowed.map((b) => b.id)).toEqual(['c']);
  });

  it('読了日順は読了日の新しい順に並ぶ', () => {
    const sorted = [
      book({
        id: 'a',
        status: 'finished',
        finishedDate: '2026-01-10',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      book({
        id: 'b',
        status: 'finished',
        finishedDate: '2026-03-10',
        createdAt: '2026-03-01T00:00:00.000Z',
      }),
      book({
        id: 'c',
        status: 'finished',
        finishedDate: '2026-02-10',
        createdAt: '2026-02-01T00:00:00.000Z',
      }),
    ];
    const result = filterBooks(sorted, {
      status: 'all',
      query: '',
      sort: 'finished',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'c', 'a']);
  });

  it('読了日順では読了日がない本は後ろに並ぶ', () => {
    const sorted = [
      book({ id: 'a', status: 'want', createdAt: '2026-03-01T00:00:00.000Z' }),
      book({
        id: 'b',
        status: 'finished',
        finishedDate: '2026-01-10',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      book({ id: 'c', status: 'reading', createdAt: '2026-02-01T00:00:00.000Z' }),
    ];
    const result = filterBooks(sorted, {
      status: 'all',
      query: '',
      sort: 'finished',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'a', 'c']);
  });

  it('評価順は評価の高い順に並ぶ', () => {
    const sorted = [
      book({ id: 'a', rating: 3, createdAt: '2026-01-01T00:00:00.000Z' }),
      book({ id: 'b', rating: 5, createdAt: '2026-03-01T00:00:00.000Z' }),
      book({ id: 'c', rating: 4, createdAt: '2026-02-01T00:00:00.000Z' }),
    ];
    const result = filterBooks(sorted, {
      status: 'all',
      query: '',
      sort: 'rating',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'c', 'a']);
  });

  it('評価順では評価がない本は後ろに並ぶ', () => {
    const sorted = [
      book({ id: 'a', createdAt: '2026-03-01T00:00:00.000Z' }),
      book({ id: 'b', rating: 5, createdAt: '2026-01-01T00:00:00.000Z' }),
      book({ id: 'c', createdAt: '2026-02-01T00:00:00.000Z' }),
    ];
    const result = filterBooks(sorted, {
      status: 'all',
      query: '',
      sort: 'rating',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'a', 'c']);
  });

  it('同じ値の本同士は登録の新しい順になる', () => {
    const tied = [
      book({ id: 'a', rating: 4, createdAt: '2026-01-01T00:00:00.000Z' }),
      book({ id: 'b', rating: 4, createdAt: '2026-03-01T00:00:00.000Z' }),
      book({ id: 'c', rating: 4, createdAt: '2026-02-01T00:00:00.000Z' }),
    ];
    const result = filterBooks(tied, {
      status: 'all',
      query: '',
      sort: 'rating',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'c', 'a']);
  });

  it('並び替えは検索・状態フィルタと併用できる', () => {
    const sorted = [
      book({
        id: 'a',
        title: '本A',
        status: 'finished',
        rating: 3,
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      book({
        id: 'b',
        title: '本B',
        status: 'finished',
        rating: 5,
        createdAt: '2026-03-01T00:00:00.000Z',
      }),
      book({
        id: 'c',
        title: '本C',
        status: 'want',
        rating: 5,
        createdAt: '2026-02-01T00:00:00.000Z',
      }),
    ];
    const result = filterBooks(sorted, {
      status: 'finished',
      query: '本',
      sort: 'rating',
      finishedYear: 'all',
    });
    expect(result.map((b) => b.id)).toEqual(['b', 'a']);
  });

  it('読了年で絞り込むと、その年に読了した本だけが表示される', () => {
    const dated = [
      book({ id: 'a', status: 'finished', finishedDate: '2025-06-01' }),
      book({ id: 'b', status: 'finished', finishedDate: '2026-06-01' }),
      book({ id: 'c', status: 'finished', finishedDate: '2026-01-01' }),
    ];
    const result = filterBooks(dated, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 2026,
    });
    expect(result.map((b) => b.id).sort()).toEqual(['b', 'c']);
  });

  it('読了年を指定すると読了日が無い本は表示されず、「すべて」では表示される', () => {
    const mixed = [
      book({ id: 'a', status: 'finished', finishedDate: '2026-06-01' }),
      book({ id: 'b', status: 'finished', finishedDate: undefined }),
      book({ id: 'c', status: 'reading' }),
      book({ id: 'd', status: 'want' }),
    ];
    const byYear = filterBooks(mixed, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 2026,
    });
    expect(byYear.map((b) => b.id)).toEqual(['a']);
    const all = filterBooks(mixed, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 'all',
    });
    expect(all).toHaveLength(4);
  });

  it('読了以外の状態の本は読了日が残っていても読了年の絞り込みに一致しない', () => {
    const invalid = [book({ id: 'a', status: 'reading', finishedDate: '2026-06-01' })];
    const result = filterBooks(invalid, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 2026,
    });
    expect(result).toHaveLength(0);
  });

  it('読了年は検索・状態フィルタ・並び替えと併用できる', () => {
    const dated = [
      book({
        id: 'a',
        title: '本A',
        status: 'finished',
        rating: 3,
        finishedDate: '2026-06-01',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      book({
        id: 'b',
        title: '本B',
        status: 'finished',
        rating: 5,
        finishedDate: '2026-07-01',
        createdAt: '2026-02-01T00:00:00.000Z',
      }),
      book({
        id: 'c',
        title: '本C',
        status: 'finished',
        rating: 5,
        finishedDate: '2025-07-01',
        createdAt: '2026-03-01T00:00:00.000Z',
      }),
      book({
        id: 'd',
        title: '別の本',
        status: 'finished',
        rating: 5,
        finishedDate: '2026-08-01',
        createdAt: '2026-04-01T00:00:00.000Z',
      }),
    ];
    const result = filterBooks(dated, {
      status: 'finished',
      query: '本',
      sort: 'rating',
      finishedYear: 2026,
    });
    expect(result.map((b) => b.id)).toEqual(['d', 'b', 'a']);
  });
});

describe('filterBooks: ★4以上', () => {
  const rated: Book[] = [
    book({
      id: 'r5',
      title: '五つ星',
      status: 'finished',
      rating: 5,
      createdAt: '2026-01-05T00:00:00.000Z',
    }),
    book({
      id: 'r4',
      title: '四つ星',
      status: 'finished',
      rating: 4,
      createdAt: '2026-01-04T00:00:00.000Z',
    }),
    book({
      id: 'r3',
      title: '三つ星',
      status: 'finished',
      rating: 3,
      createdAt: '2026-01-03T00:00:00.000Z',
    }),
    book({ id: 'r0', title: '未評価', status: 'finished', createdAt: '2026-01-02T00:00:00.000Z' }),
    book({
      id: 'w5',
      title: '読みたい五つ星',
      status: 'want',
      rating: 5,
      createdAt: '2026-01-01T00:00:00.000Z',
    }),
  ];

  it('highRatingOnly が true なら★4・★5の本だけを返す', () => {
    const result = filterBooks(rated, {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 'all',
      highRatingOnly: true,
    });
    expect(result.map((b) => b.id)).toEqual(['r5', 'r4', 'w5']);
  });

  it('状態フィルタと併用でき、ANDで絞り込まれる', () => {
    const result = filterBooks(rated, {
      status: 'finished',
      query: '',
      sort: 'created',
      finishedYear: 'all',
      highRatingOnly: true,
    });
    expect(result.map((b) => b.id)).toEqual(['r5', 'r4']);
  });

  it('highRatingOnly が未指定・false なら評価で絞り込まない', () => {
    const baseCriteria = {
      status: 'all',
      query: '',
      sort: 'created',
      finishedYear: 'all',
    } as const;
    expect(filterBooks(rated, baseCriteria)).toHaveLength(5);
    expect(filterBooks(rated, { ...baseCriteria, highRatingOnly: false })).toHaveLength(5);
  });
});

describe('finishedYears', () => {
  it('読了本の読了日から年を重複なく新しい順に返す', () => {
    const dated = [
      book({ status: 'finished', finishedDate: '2024-12-31' }),
      book({ status: 'finished', finishedDate: '2026-01-01' }),
      book({ status: 'finished', finishedDate: '2026-06-01' }),
      book({ status: 'finished', finishedDate: '2025-06-01' }),
    ];
    expect(finishedYears(dated)).toEqual([2026, 2025, 2024]);
  });

  it('読了日が無い本と読了以外の状態の本は年として数えない', () => {
    const mixed = [
      book({ status: 'finished', finishedDate: undefined }),
      book({ status: 'reading', finishedDate: '2026-06-01' }),
      book({ status: 'want' }),
      book({ status: 'finished', finishedDate: '不明' }),
    ];
    expect(finishedYears(mixed)).toEqual([]);
  });

  it('本が無ければ空を返す', () => {
    expect(finishedYears([])).toEqual([]);
  });
});

describe('computeBookStats', () => {
  it('状態別の冊数と合計を数える', () => {
    const stats = computeBookStats(
      [
        book({ status: 'want' }),
        book({ status: 'want' }),
        book({ status: 'reading' }),
        book({ status: 'finished', finishedDate: '2026-05-01' }),
      ],
      2026,
    );
    expect(stats.total).toBe(4);
    expect(stats.byStatus).toEqual({ want: 2, reading: 1, finished: 1 });
  });

  it('今年の読了数は、読了状態で読了日が今年の本だけを数える', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-05-01' }),
        book({ status: 'finished', finishedDate: '2025-12-31' }),
        book({ status: 'finished', finishedDate: undefined }),
        book({ status: 'reading', finishedDate: '2026-05-01' }),
      ],
      2026,
    );
    expect(stats.finishedThisYear).toBe(1);
  });

  it('月別読了数は、読了状態で読了日がその月の本だけを数える', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-01-15' }),
        book({ status: 'finished', finishedDate: '2026-01-20' }),
        book({ status: 'finished', finishedDate: '2026-05-01' }),
        book({ status: 'finished', finishedDate: '2025-01-01' }),
        book({ status: 'finished', finishedDate: undefined }),
        book({ status: 'reading', finishedDate: '2026-03-01' }),
      ],
      2026,
    );
    expect(stats.monthlyFinished).toEqual([2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('ゼロ埋めされていない読了日でも月別に数える', () => {
    // JSON インポート経由では YYYY-M-D 形式が入りうる
    const stats = computeBookStats([book({ status: 'finished', finishedDate: '2026-1-15' })], 2026);
    expect(stats.finishedThisYear).toBe(1);
    expect(stats.monthlyFinished[0]).toBe(1);
  });

  it('評価別の冊数は、★1〜5と未評価を全ての本について数える', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 5 }),
        book({ status: 'reading', rating: 3 }),
        book({ status: 'want', rating: 1 }),
        book({ status: 'finished', rating: undefined }),
        book({ status: 'want', rating: undefined }),
      ],
      2026,
    );
    // index 0 が未評価、1〜5 が★1〜5
    expect(stats.byRating).toEqual([2, 1, 0, 1, 0, 2]);
  });

  it('範囲外・非整数の評価は未評価として数える', () => {
    const stats = computeBookStats(
      [book({ rating: 0 }), book({ rating: 6 }), book({ rating: 2.5 }), book({ rating: 4 })],
      2026,
    );
    expect(stats.byRating).toEqual([3, 0, 0, 0, 1, 0]);
  });

  it('著者別ランキングは読了のみを数え、冊数降順・同数は著者名昇順に並ぶ', () => {
    const stats = computeBookStats(
      [
        book({ author: 'いとう', status: 'finished' }),
        book({ author: 'いとう', status: 'finished' }),
        book({ author: ' あおき ', status: 'finished' }),
        book({ author: 'あおき', status: 'finished' }),
        book({ author: 'うえだ', status: 'finished' }),
        book({ author: 'うえだ', status: 'finished' }),
        book({ author: 'うえだ', status: 'finished' }),
        // 読了以外は数えない
        book({ author: 'えんどう', status: 'reading' }),
        book({ author: 'えんどう', status: 'reading' }),
        book({ author: 'えんどう', status: 'want' }),
        book({ author: 'あおき', status: 'reading' }),
        // 著者未入力（空白のみを含む）はランキングに入らない
        book({ author: '', status: 'finished' }),
        book({ author: '  ', status: 'finished' }),
      ],
      2026,
    );
    expect(stats.authorRanking).toEqual([
      { author: 'うえだ', count: 3 },
      { author: 'あおき', count: 2 },
      { author: 'いとう', count: 2 },
    ]);
  });

  it('登録著者数は全ステータスの著者を空白除去・重複除去して数える', () => {
    const stats = computeBookStats(
      [
        book({ author: 'あおき', status: 'finished' }),
        book({ author: ' あおき ', status: 'reading' }),
        book({ author: 'いとう', status: 'want' }),
        book({ author: 'うえだ', status: 'finished' }),
        // 著者未入力（空白のみを含む）は数えない
        book({ author: '', status: 'finished' }),
        book({ author: '  ', status: 'want' }),
      ],
      2026,
    );
    expect(stats.authorCount).toBe(3);
  });

  it('著者が入力された本がなければ登録著者数は0', () => {
    const stats = computeBookStats([book({ author: '' }), book({ author: '  ' })], 2026);
    expect(stats.authorCount).toBe(0);
  });

  it('読了ペースは今年の読了数を1月から現在の月までの月数で割る', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-01-15' }),
        book({ status: 'finished', finishedDate: '2026-03-15' }),
        book({ status: 'finished', finishedDate: '2026-06-15' }),
        book({ status: 'finished', finishedDate: '2025-06-15' }),
      ],
      2026,
      6,
    );
    expect(stats.elapsedMonths).toBe(6);
    expect(stats.monthlyAverageFinished).toBe(0.5);
  });

  it('現在の月が範囲外でも1〜12月に収めて月平均を出す', () => {
    const books = [book({ status: 'finished', finishedDate: '2026-01-15' })];
    expect(computeBookStats(books, 2026, 0).elapsedMonths).toBe(1);
    expect(computeBookStats(books, 2026, 0).monthlyAverageFinished).toBe(1);
    expect(computeBookStats(books, 2026, 13).elapsedMonths).toBe(12);
    expect(computeBookStats(books, 2026, 13).monthlyAverageFinished).toBeCloseTo(1 / 12);
  });

  it('読了本の平均評価は、読了で評価が★1〜5の整数の本だけを対象に計算する', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 4 }),
        book({ status: 'finished', rating: 4 }),
        // 未評価・範囲外・非整数の読了本は対象外
        book({ status: 'finished', rating: undefined }),
        book({ status: 'finished', rating: 6 }),
        book({ status: 'finished', rating: 2.5 }),
        // 読了以外の評価は対象外
        book({ status: 'reading', rating: 1 }),
        book({ status: 'want', rating: 1 }),
      ],
      2026,
    );
    expect(stats.ratedFinishedCount).toBe(3);
    expect(stats.averageFinishedRating).toBeCloseTo(13 / 3);
  });

  it('読了本の評価の中央値は、奇数冊では中央の値、偶数冊では中央2値の平均を返す', () => {
    const odd = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 3 }),
        book({ status: 'finished', rating: 4 }),
      ],
      2026,
    );
    expect(odd.medianFinishedRating).toBe(4);
    const even = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 4 }),
        book({ status: 'finished', rating: 4 }),
        book({ status: 'finished', rating: 2 }),
      ],
      2026,
    );
    expect(even.medianFinishedRating).toBe(4);
    const evenHalf = computeBookStats(
      [book({ status: 'finished', rating: 5 }), book({ status: 'finished', rating: 4 })],
      2026,
    );
    expect(evenHalf.medianFinishedRating).toBe(4.5);
  });

  it('中央値の対象は平均評価と同じで、未評価・範囲外・非整数・読了以外を含めない', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: undefined }),
        book({ status: 'finished', rating: 6 }),
        book({ status: 'finished', rating: 2.5 }),
        book({ status: 'reading', rating: 1 }),
        book({ status: 'want', rating: 1 }),
      ],
      2026,
    );
    expect(stats.medianFinishedRating).toBe(5);
  });

  it('平均評価の対象が0冊のときは平均を返さない', () => {
    const stats = computeBookStats(
      [book({ status: 'finished', rating: undefined }), book({ status: 'reading', rating: 5 })],
      2026,
    );
    expect(stats.ratedFinishedCount).toBe(0);
    expect(stats.averageFinishedRating).toBeNull();
    expect(stats.medianFinishedRating).toBeNull();
  });

  it('読了本に評価が付いた割合は、評価済み読了本を読了本で割って四捨五入した整数%を返す', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 3 }),
        book({ status: 'finished', rating: undefined }),
        // 範囲外・非整数の評価と読了以外の本は評価済みに数えない
        book({ status: 'finished', rating: 6 }),
        book({ status: 'finished', rating: 2.5 }),
        book({ status: 'reading', rating: 5 }),
      ],
      2026,
    );
    // 読了5冊中2冊が評価済み
    expect(stats.ratedFinishedRate).toBe(40);
  });

  it('評価なし読了本の冊数は、未評価・範囲外・非整数の読了本だけを数える', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: undefined }),
        book({ status: 'finished', rating: 6 }),
        book({ status: 'finished', rating: 2.5 }),
        book({ status: 'reading', rating: undefined }),
        book({ status: 'want', rating: undefined }),
      ],
      2026,
    );
    expect(stats.unratedFinishedCount).toBe(3);
    expect(computeBookStats([], 2026).unratedFinishedCount).toBe(0);
  });

  it('読了本が0冊のときは評価が付いた割合を返さない', () => {
    const stats = computeBookStats([book({ status: 'reading', rating: 5 })], 2026);
    expect(stats.ratedFinishedRate).toBeNull();
  });

  it('評価5の割合は、評価5の読了本を評価済み読了本で割って四捨五入した整数%を返す', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 4 }),
        book({ status: 'finished', rating: 3 }),
        // 未評価・範囲外・非整数の評価と読了以外の本は分子・分母どちらにも数えない
        book({ status: 'finished', rating: undefined }),
        book({ status: 'finished', rating: 6 }),
        book({ status: 'finished', rating: 2.5 }),
        book({ status: 'reading', rating: 5 }),
      ],
      2026,
    );
    // 評価済み3冊中1冊が評価5
    expect(stats.fiveStarFinishedCount).toBe(1);
    expect(stats.fiveStarFinishedRate).toBe(33);
  });

  it('評価4以上の割合は、評価4・5の読了本を評価済み読了本で割って四捨五入した整数%を返す', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5 }),
        book({ status: 'finished', rating: 4 }),
        book({ status: 'finished', rating: 3 }),
        // 未評価・範囲外・非整数の評価と読了以外の本は分子・分母どちらにも数えない
        book({ status: 'finished', rating: undefined }),
        book({ status: 'finished', rating: 6 }),
        book({ status: 'finished', rating: 4.5 }),
        book({ status: 'reading', rating: 5 }),
      ],
      2026,
    );
    // 評価済み3冊中2冊が評価4以上
    expect(stats.highRatedFinishedCount).toBe(2);
    expect(stats.highRatedFinishedRate).toBe(67);
  });

  it('評価済み読了本が0冊のときは評価4以上の割合を返さない', () => {
    const stats = computeBookStats(
      [book({ status: 'finished', rating: undefined }), book({ status: 'reading', rating: 5 })],
      2026,
    );
    expect(stats.highRatedFinishedCount).toBe(0);
    expect(stats.highRatedFinishedRate).toBeNull();
  });

  it('評価済み読了本が0冊のときは評価5の割合を返さない', () => {
    const stats = computeBookStats(
      [book({ status: 'finished', rating: undefined }), book({ status: 'reading', rating: 5 })],
      2026,
    );
    expect(stats.fiveStarFinishedCount).toBe(0);
    expect(stats.fiveStarFinishedRate).toBeNull();
  });

  it('読了間隔の平均日数は、読了日順に並べた隣り合う読了日の差の平均を返す', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-01-31' }),
        book({ status: 'finished', finishedDate: '2026-01-01' }),
        book({ status: 'finished', finishedDate: '2026-01-11' }),
      ],
      2026,
    );
    // 間隔は10日と20日で平均15日
    expect(stats.averageFinishedIntervalDays).toBe(15);
    expect(stats.finishedDateCount).toBe(3);
  });

  it('同じ日に複数冊読了した場合は読了間隔0日として数える', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-01-01' }),
        book({ status: 'finished', finishedDate: '2026-01-01' }),
        book({ status: 'finished', finishedDate: '2026-01-11' }),
      ],
      2026,
    );
    // 間隔は0日と10日で平均5日
    expect(stats.averageFinishedIntervalDays).toBe(5);
  });

  it('読了日未設定・形式不正・実在しない日付と読了以外の本は読了間隔の対象に含めない', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-01-01' }),
        book({ status: 'finished', finishedDate: '2026-01-21' }),
        book({ status: 'finished', finishedDate: undefined }),
        book({ status: 'finished', finishedDate: '2026/01/11' }),
        book({ status: 'finished', finishedDate: '2026-02-30' }),
        book({ status: 'reading', finishedDate: '2026-01-11' }),
      ],
      2026,
    );
    expect(stats.averageFinishedIntervalDays).toBe(20);
    expect(stats.finishedDateCount).toBe(2);
  });

  it('読了間隔の対象が2冊未満のときは平均を返さない', () => {
    const stats = computeBookStats(
      [book({ status: 'finished', finishedDate: '2026-01-01' })],
      2026,
    );
    expect(stats.averageFinishedIntervalDays).toBeNull();
    expect(stats.finishedDateCount).toBe(1);
  });

  it('読了月別の平均評価は今年の月ごとに評価済み読了本だけを対象に計算する', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', rating: 5, finishedDate: '2026-01-10' }),
        book({ status: 'finished', rating: 4, finishedDate: '2026-01-20' }),
        book({ status: 'finished', rating: 3, finishedDate: '2026-03-05' }),
        // 未評価・範囲外・非整数は対象外
        book({ status: 'finished', rating: undefined, finishedDate: '2026-01-15' }),
        book({ status: 'finished', rating: 6, finishedDate: '2026-03-06' }),
        book({ status: 'finished', rating: 2.5, finishedDate: '2026-03-07' }),
        // 今年以外・読了以外・読了日なしは対象外
        book({ status: 'finished', rating: 1, finishedDate: '2025-01-10' }),
        book({ status: 'reading', rating: 1, finishedDate: '2026-01-10' }),
        book({ status: 'finished', rating: 1, finishedDate: undefined }),
      ],
      2026,
    );
    expect(stats.monthlyAverageRatings[0]).toEqual({ average: 4.5, count: 2 });
    expect(stats.monthlyAverageRatings[1]).toBeNull();
    expect(stats.monthlyAverageRatings[2]).toEqual({ average: 3, count: 1 });
    expect(stats.monthlyAverageRatings).toHaveLength(12);
  });

  it('読了本の最古・最新読了日を返す', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-03-15' }),
        book({ status: 'finished', finishedDate: '2024-01-02' }),
        book({ status: 'finished', finishedDate: '2026-12-24' }),
      ],
      2026,
    );
    expect(stats.oldestFinishedDate).toBe('2024-01-02');
    expect(stats.latestFinishedDate).toBe('2026-12-24');
  });

  it('読了日未設定・形式不正の読了本と読了以外の本は最古・最新読了日の対象に含めない', () => {
    const stats = computeBookStats(
      [
        book({ status: 'finished', finishedDate: '2026-03-15' }),
        book({ status: 'finished', finishedDate: undefined }),
        book({ status: 'finished', finishedDate: '2026-1-5' }),
        book({ status: 'finished', finishedDate: 'not-a-date' }),
        book({ status: 'reading', finishedDate: '2020-01-01' }),
        book({ status: 'want', finishedDate: '2030-01-01' }),
      ],
      2026,
    );
    expect(stats.oldestFinishedDate).toBe('2026-03-15');
    expect(stats.latestFinishedDate).toBe('2026-03-15');
  });

  it('読了日のある読了本がなければ最古・最新読了日は null', () => {
    const stats = computeBookStats(
      [book({ status: 'finished' }), book({ status: 'reading' })],
      2026,
    );
    expect(stats.oldestFinishedDate).toBeNull();
    expect(stats.latestFinishedDate).toBeNull();
  });

  it('読了日の曜日別冊数は月曜始まりで、実在する読了日の読了本だけを数える', () => {
    const stats = computeBookStats(
      [
        // 2026-12-21 は月曜、2026-12-26 は土曜、2026-12-27 は日曜
        book({ status: 'finished', finishedDate: '2026-12-21' }),
        book({ status: 'finished', finishedDate: '2026-12-21' }),
        book({ status: 'finished', finishedDate: '2026-12-26' }),
        book({ status: 'finished', finishedDate: '2026-12-27' }),
        // 年が100未満でも2桁年として1900年代に寄せず、その年の月曜として数える
        book({ status: 'finished', finishedDate: '0026-12-21' }),
        // 読了日未設定・形式不正・実在しない日付・読了以外は数えない
        book({ status: 'finished', finishedDate: undefined }),
        book({ status: 'finished', finishedDate: '2026-2-3' }),
        book({ status: 'finished', finishedDate: '2026-02-30' }),
        book({ status: 'reading', finishedDate: '2026-12-21' }),
      ],
      2026,
    );
    // index 0 が月曜、6 が日曜
    expect(stats.finishedByWeekday).toEqual([3, 0, 0, 0, 0, 1, 1]);
  });

  it('著者別の平均評価は評価済み読了本だけを対象に平均降順・冊数降順・著者名昇順に並ぶ', () => {
    const stats = computeBookStats(
      [
        book({ author: 'うえだ', status: 'finished', rating: 5 }),
        book({ author: 'うえだ', status: 'finished', rating: 4 }),
        book({ author: ' あおき ', status: 'finished', rating: 5 }),
        book({ author: 'いとう', status: 'finished', rating: 4 }),
        book({ author: 'いとう', status: 'finished', rating: 5 }),
        book({ author: 'えんどう', status: 'finished', rating: 3 }),
        // 未評価・範囲外・読了以外・著者未入力は対象外
        book({ author: 'うえだ', status: 'finished', rating: undefined }),
        book({ author: 'うえだ', status: 'finished', rating: 6 }),
        book({ author: 'あおき', status: 'reading', rating: 1 }),
        book({ author: '', status: 'finished', rating: 5 }),
        book({ author: '  ', status: 'finished', rating: 5 }),
      ],
      2026,
    );
    expect(stats.authorAverageRatings).toEqual([
      { author: 'あおき', average: 5, count: 1 },
      { author: 'いとう', average: 4.5, count: 2 },
      { author: 'うえだ', average: 4.5, count: 2 },
      { author: 'えんどう', average: 3, count: 1 },
    ]);
  });

  it('本が0冊のときはすべて0', () => {
    const stats = computeBookStats([], 2026);
    expect(stats).toEqual({
      total: 0,
      byStatus: { want: 0, reading: 0, finished: 0 },
      finishedThisYear: 0,
      monthlyFinished: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      monthlyAverageRatings: Array.from({ length: 12 }, () => null),
      finishedByWeekday: [0, 0, 0, 0, 0, 0, 0],
      authorAverageRatings: [],
      byRating: [0, 0, 0, 0, 0, 0],
      authorRanking: [],
      authorFinishedRates: [],
      averageAuthorNameLength: null,
      authorCount: 0,
      elapsedMonths: 12,
      monthlyAverageFinished: 0,
      averageFinishedRating: null,
      medianFinishedRating: null,
      ratedFinishedCount: 0,
      ratedFinishedRate: null,
      unratedFinishedCount: 0,
      fiveStarFinishedCount: 0,
      fiveStarFinishedRate: null,
      highRatedFinishedCount: 0,
      highRatedFinishedRate: null,
      longestTitleBook: null,
      averageFinishedTitleLength: null,
      averageFinishedIntervalDays: null,
      finishedDateCount: 0,
      oldestFinishedDate: null,
      latestFinishedDate: null,
    });
  });
});

describe('formatStatusSummary', () => {
  it('合計とステータス別の冊数を1行ずつ改行区切りで表す', () => {
    expect(formatStatusSummary({ total: 6, byStatus: { want: 1, reading: 2, finished: 3 } })).toBe(
      '合計 6 冊\n読みたい 1 冊\n読書中 2 冊\n読了 3 冊',
    );
  });

  it('本が0冊でも0冊として表す', () => {
    expect(formatStatusSummary({ total: 0, byStatus: { want: 0, reading: 0, finished: 0 } })).toBe(
      '合計 0 冊\n読みたい 0 冊\n読書中 0 冊\n読了 0 冊',
    );
  });
});

describe('statusLabel', () => {
  it('状態に対応するラベルを返す', () => {
    expect(statusLabel('want')).toBe('読みたい');
    expect(statusLabel('reading')).toBe('読書中');
    expect(statusLabel('finished')).toBe('読了');
  });

  it('未知の状態ではそのまま返す', () => {
    expect(statusLabel('unknown' as BookStatus)).toBe('unknown');
  });
});

describe('annualGoalProgress', () => {
  it('今年の読了数と目標から達成率とバーの値を計算する', () => {
    expect(annualGoalProgress(3, 12)).toEqual({
      percent: 25,
      barValue: 25,
      achieved: false,
    });
  });

  it('目標を上回っても達成率は実績どおりで、バーは100で止まる', () => {
    expect(annualGoalProgress(15, 12)).toEqual({
      percent: 125,
      barValue: 100,
      achieved: true,
    });
  });

  it('目標が未設定または不正な場合は進捗を返さない', () => {
    expect(annualGoalProgress(3, null)).toBeNull();
    expect(annualGoalProgress(3, 0)).toBeNull();
    expect(annualGoalProgress(3, -1)).toBeNull();
    expect(annualGoalProgress(3, 1.5)).toBeNull();
  });
});

describe('normalizeAnnualGoal', () => {
  it('数値と数値文字列の正の整数を目標として受け付ける', () => {
    expect(normalizeAnnualGoal(12)).toBe(12);
    expect(normalizeAnnualGoal('12')).toBe(12);
  });

  it('空文字・0以下・小数・数値でない文字列は未設定にする', () => {
    expect(normalizeAnnualGoal('')).toBeNull();
    expect(normalizeAnnualGoal(0)).toBeNull();
    expect(normalizeAnnualGoal(-1)).toBeNull();
    expect(normalizeAnnualGoal(1.5)).toBeNull();
    expect(normalizeAnnualGoal('abc')).toBeNull();
  });
});

describe('pickRandomWantBook', () => {
  const wantA = book({ id: 'a', title: 'A', status: 'want' });
  const wantB = book({ id: 'b', title: 'B', status: 'want' });
  const reading = book({ id: 'c', title: 'C', status: 'reading' });

  it('読みたい本の中から乱数に応じた1冊を選ぶ', () => {
    expect(pickRandomWantBook([wantA, reading, wantB], () => 0)).toBe(wantA);
    expect(pickRandomWantBook([wantA, reading, wantB], () => 0.99)).toBe(wantB);
  });

  it('読みたい本がなければ null を返す', () => {
    expect(pickRandomWantBook([reading], () => 0)).toBeNull();
    expect(pickRandomWantBook([], () => 0)).toBeNull();
  });

  it('除外指定した本は、他に候補があれば選ばない', () => {
    expect(pickRandomWantBook([wantA, wantB], () => 0, 'a')).toBe(wantB);
  });

  it('候補が除外指定の1冊だけならその本を返す', () => {
    expect(pickRandomWantBook([wantA], () => 0, 'a')).toBe(wantA);
  });

  it('乱数が1以上でも範囲内に収める', () => {
    expect(pickRandomWantBook([wantA, wantB], () => 1)).toBe(wantB);
  });
});

describe('readingElapsedDays', () => {
  const today = new Date(2026, 11, 24, 18, 0);

  it('読書中の本は登録日から今日までの経過日数を返す', () => {
    const b = book({
      status: 'reading',
      createdAt: new Date(2026, 11, 20, 9, 0).toISOString(),
    });
    expect(readingElapsedDays(b, today)).toBe(4);
  });

  it('登録当日は0日を返す', () => {
    const b = book({
      status: 'reading',
      createdAt: new Date(2026, 11, 24, 9, 0).toISOString(),
    });
    expect(readingElapsedDays(b, today)).toBe(0);
  });

  it('登録日時が未来でも0日を返す', () => {
    const b = book({
      status: 'reading',
      createdAt: new Date(2026, 11, 25, 9, 0).toISOString(),
    });
    expect(readingElapsedDays(b, today)).toBe(0);
  });

  it('読書中以外の本は null を返す', () => {
    const createdAt = new Date(2026, 11, 20, 9, 0).toISOString();
    expect(readingElapsedDays(book({ status: 'want', createdAt }), today)).toBeNull();
    expect(readingElapsedDays(book({ status: 'finished', createdAt }), today)).toBeNull();
  });

  it('登録日時が不正な本は null を返す', () => {
    const b = book({ status: 'reading', createdAt: 'invalid' });
    expect(readingElapsedDays(b, today)).toBeNull();
  });
});

describe('computeBookStats の最も長いタイトルの本', () => {
  it('全ステータスを対象に、最も長いタイトルと文字数を返す', () => {
    const stats = computeBookStats(
      [
        book({ title: '短い', status: 'finished' }),
        book({ title: 'いちばん長いタイトル', status: 'want' }),
        book({ title: '中くらいです', status: 'reading' }),
      ],
      2026,
    );
    expect(stats.longestTitleBook).toEqual({ title: 'いちばん長いタイトル', length: 10 });
  });
  it('同じ長さでは先に登録された本を優先し、絵文字は1文字として数える', () => {
    const stats = computeBookStats(
      [
        book({ title: 'かきくけ', createdAt: '2026-02-01T00:00:00.000Z' }),
        book({ title: 'あいう📚', createdAt: '2026-01-01T00:00:00.000Z' }),
      ],
      2026,
    );
    expect(stats.longestTitleBook).toEqual({ title: 'あいう📚', length: 4 });
    expect(computeBookStats([], 2026).longestTitleBook).toBeNull();
  });
});

describe('computeBookStats の読了本のタイトル平均文字数', () => {
  it('読了本だけを対象に平均し、絵文字は1文字として数える', () => {
    const stats = computeBookStats(
      [
        book({ title: 'あいうえ', status: 'finished' }),
        book({ title: 'かき📚', status: 'finished' }),
        book({ title: 'とても長いタイトルです', status: 'reading' }),
        book({ title: '読みたい本の長いタイトル', status: 'want' }),
      ],
      2026,
    );
    // (4 + 3) / 2 = 3.5
    expect(stats.averageFinishedTitleLength).toBe(3.5);
  });
  it('読了本が0冊なら null', () => {
    expect(
      computeBookStats([book({ title: 'あ', status: 'reading' })], 2026)
        .averageFinishedTitleLength,
    ).toBeNull();
    expect(computeBookStats([], 2026).averageFinishedTitleLength).toBeNull();
  });
});

describe('computeBookStats の著者別の読了割合', () => {
  it('全ステータスを分母に割合降順・全冊数降順・著者名昇順に並ぶ', () => {
    const stats = computeBookStats(
      [
        book({ author: 'いとう', status: 'finished' }),
        book({ author: 'いとう', status: 'finished' }),
        book({ author: ' あおき ', status: 'finished' }),
        book({ author: 'あおき', status: 'finished' }),
        book({ author: 'あおき', status: 'reading' }),
        book({ author: 'おおた', status: 'finished' }),
        book({ author: 'おおた', status: 'finished' }),
        book({ author: 'おおた', status: 'want' }),
        book({ author: 'おおた', status: 'want' }),
        book({ author: 'えんどう', status: 'finished' }),
        book({ author: 'えんどう', status: 'reading' }),
        book({ author: 'うえだ', status: 'finished' }),
        book({ author: 'うえだ', status: 'want' }),
        book({ author: 'うえだ', status: 'want' }),
        book({ author: 'うえだ', status: 'want' }),
        book({ author: 'きむら', status: 'want' }),
        book({ author: 'かとう', status: 'want' }),
        // 著者未入力（空白のみを含む）は含めない
        book({ author: '', status: 'finished' }),
        book({ author: '  ', status: 'want' }),
      ],
      2026,
    );
    expect(stats.authorFinishedRates).toEqual([
      { author: 'いとう', rate: 100, finishedCount: 2, totalCount: 2 },
      { author: 'あおき', rate: 67, finishedCount: 2, totalCount: 3 },
      { author: 'おおた', rate: 50, finishedCount: 2, totalCount: 4 },
      { author: 'えんどう', rate: 50, finishedCount: 1, totalCount: 2 },
      { author: 'うえだ', rate: 25, finishedCount: 1, totalCount: 4 },
      { author: 'かとう', rate: 0, finishedCount: 0, totalCount: 1 },
      { author: 'きむら', rate: 0, finishedCount: 0, totalCount: 1 },
    ]);
  });
  it('著者が入力された本がなければ空配列', () => {
    expect(computeBookStats([], 2026).authorFinishedRates).toEqual([]);
    expect(
      computeBookStats([book({ author: '' }), book({ author: '  ' })], 2026).authorFinishedRates,
    ).toEqual([]);
  });
});

describe('computeBookStats の著者名の平均文字数', () => {
  it('登録著者を重複除去して平均し、絵文字は1文字として数える', () => {
    const stats = computeBookStats(
      [
        book({ author: 'あおき', status: 'finished' }),
        // 同じ著者の本が複数あっても1人として数える（空白除去後）
        book({ author: ' あおき ', status: 'reading' }),
        book({ author: 'いとう📚', status: 'want' }),
        // 著者未入力（空白のみを含む）は含めない
        book({ author: '', status: 'finished' }),
        book({ author: '  ', status: 'want' }),
      ],
      2026,
    );
    // (3 + 4) / 2 = 3.5
    expect(stats.averageAuthorNameLength).toBe(3.5);
    expect(stats.authorCount).toBe(2);
  });
  it('著者が入力された本がなければ null', () => {
    expect(computeBookStats([], 2026).averageAuthorNameLength).toBeNull();
    expect(
      computeBookStats([book({ author: '' }), book({ author: '  ' })], 2026)
        .averageAuthorNameLength,
    ).toBeNull();
  });
});

describe('formatRatingDistribution', () => {
  it('★5から未評価まで1行ずつ改行区切りで表す', () => {
    expect(formatRatingDistribution({ byRating: [2, 1, 0, 3, 4, 5] })).toBe(
      '★5 5 冊\n★4 4 冊\n★3 3 冊\n★2 0 冊\n★1 1 冊\n未評価 2 冊',
    );
  });
  it('本が0冊でも0冊として表す', () => {
    expect(formatRatingDistribution({ byRating: [0, 0, 0, 0, 0, 0] })).toBe(
      '★5 0 冊\n★4 0 冊\n★3 0 冊\n★2 0 冊\n★1 0 冊\n未評価 0 冊',
    );
  });
});
