import type {
  Book,
  BookSort,
  BookStats,
  BookStatus,
  FinishedYearFilter,
  StatusFilter,
} from './types';

// フォームの入力値。評価は 0 = 未設定、読了日・進捗メモ・感想メモは空文字 = 未入力として扱う。
// isbn / coverUrl は候補検索で選んだときだけ入る値で、手入力欄はない
export interface BookFieldValues {
  title: string;
  author: string;
  status: BookStatus;
  rating: number;
  finishedDate: string;
  progress: string;
  memo: string;
  isbn?: string;
  coverUrl?: string;
}

// 本の保存フィールド（id と createdAt を除く部分）
export type BookFields = Omit<Book, 'id' | 'createdAt'>;

// フォーム入力を保存形式に整える。空白の除去と、状態に応じた読了日・進捗メモの保持を行う。
// 任意項目は「未設定なら undefined」で常にキーを持たせる（編集時に旧値を消せるようにするため）
export function buildBookFields(values: BookFieldValues): BookFields {
  const memo = values.memo.trim();
  const progress = values.progress.trim();
  const isbn = (values.isbn ?? '').trim();
  const coverUrl = (values.coverUrl ?? '').trim();
  return {
    title: values.title.trim(),
    author: values.author.trim(),
    status: values.status,
    rating: values.rating >= 1 && values.rating <= 5 ? values.rating : undefined,
    finishedDate:
      values.status === 'finished' && values.finishedDate !== '' ? values.finishedDate : undefined,
    progress: values.status === 'reading' && progress !== '' ? progress : undefined,
    memo: memo !== '' ? memo : undefined,
    isbn: isbn !== '' ? isbn : undefined,
    coverUrl: coverUrl !== '' ? coverUrl : undefined,
  };
}

export function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

// 検索の一致判定。大文字小文字を区別しない部分一致で、タイトル・著者・感想メモ・進捗メモを対象にする
export function matchesQuery(book: Book, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  if (book.title.toLowerCase().includes(q)) return true;
  if (book.author.toLowerCase().includes(q)) return true;
  if ((book.memo ?? '').toLowerCase().includes(q)) return true;
  return (book.progress ?? '').toLowerCase().includes(q);
}

export interface BookFilterCriteria {
  status: StatusFilter;
  query: string;
  sort: BookSort;
  finishedYear: FinishedYearFilter;
  // true のとき評価★4以上の本だけに絞り込む。未指定・false は評価で絞り込まない
  highRatingOnly?: boolean;
}

// 読了年。「読了」状態で読了日から年が取れる本だけが年を持ち、それ以外は null
// （読了日未設定の読了本や、読了以外の状態に読了日が残っている不正データを含む）
function finishedYearOf(book: Book): number | null {
  if (book.status !== 'finished' || book.finishedDate === undefined) return null;
  const match = /^(\d{4})-/.exec(book.finishedDate);
  return match === null ? null : Number(match[1]);
}

// 絞り込みの選択肢に使う読了年の一覧。データに存在する年を重複なく新しい順に返す
export function finishedYears(books: Book[]): number[] {
  const years = new Set<number>();
  for (const book of books) {
    const year = finishedYearOf(book);
    if (year !== null) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

// 並び替えの比較。同じ値の本同士や、並び替えのキーを持たない本同士は登録の新しい順にする。
// 読了日順では読了日がない本、評価順では評価がない本を後ろに置く
function compareBySort(a: Book, b: Book, sort: BookSort): number {
  if (sort === 'finished') {
    const fa = a.finishedDate ?? '';
    const fb = b.finishedDate ?? '';
    if (fa === '' && fb !== '') return 1;
    if (fa !== '' && fb === '') return -1;
    if (fa !== fb) return fa < fb ? 1 : -1;
  }
  if (sort === 'rating') {
    const ra = a.rating ?? 0;
    const rb = b.rating ?? 0;
    if (ra !== rb) return rb - ra;
  }
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

// 表示用の一覧を作る絞り込み。絞り込みの後に、指定された並び替えで並べる
export function filterBooks(books: Book[], criteria: BookFilterCriteria): Book[] {
  return books
    .filter((b) => criteria.status === 'all' || b.status === criteria.status)
    .filter((b) => criteria.finishedYear === 'all' || finishedYearOf(b) === criteria.finishedYear)
    .filter((b) => !criteria.highRatingOnly || (b.rating !== undefined && b.rating >= 4))
    .filter((b) => matchesQuery(b, criteria.query))
    .sort((a, b) => compareBySort(a, b, criteria.sort));
}

// 統計表示用の集計。今年の読了数は「読了」状態で読了日が今年の本だけを数える
export function computeBookStats(books: Book[], year: number, currentMonth = 12): BookStats {
  const byStatus: Record<BookStatus, number> = { want: 0, reading: 0, finished: 0 };
  let finishedThisYear = 0;
  const monthlyFinished: number[] = Array.from({ length: 12 }, () => 0);
  const monthlyRatingTotals: number[] = Array.from({ length: 12 }, () => 0);
  const monthlyRatingCounts: number[] = Array.from({ length: 12 }, () => 0);
  const finishedByWeekday: number[] = Array.from({ length: 7 }, () => 0);
  const byRating: number[] = Array.from({ length: 6 }, () => 0);
  const finishedByAuthor = new Map<string, number>();
  const totalsByAuthor = new Map<string, { finished: number; total: number }>();
  const ratingByAuthor = new Map<string, { total: number; count: number }>();
  const authors = new Set<string>();
  let ratedFinishedCount = 0;
  let fiveStarFinishedCount = 0;
  let highRatedFinishedCount = 0;
  let ratedFinishedTotal = 0;
  const ratedFinishedRatings: number[] = [];
  let longestTitleBook: { title: string; length: number; createdAt: string } | null = null;
  let finishedTitleLengthTotal = 0;
  let oldestFinishedDate: string | null = null;
  let latestFinishedDate: string | null = null;
  // 読了間隔の計算用。実在する読了日をエポックからの日数で集める
  const finishedDateDays: number[] = [];
  for (const b of books) {
    byStatus[b.status] += 1;
    // 最も長いタイトル。文字数はコードポイント数で、同点は登録が古い本を優先する
    const titleLength = [...b.title].length;
    if (
      longestTitleBook === null ||
      titleLength > longestTitleBook.length ||
      (titleLength === longestTitleBook.length && b.createdAt < longestTitleBook.createdAt)
    ) {
      longestTitleBook = { title: b.title, length: titleLength, createdAt: b.createdAt };
    }
    // 登録著者数は全ステータス対象。空白を取り除き、著者未入力は数えない
    const trimmedAuthor = b.author.trim();
    if (trimmedAuthor !== '') {
      authors.add(trimmedAuthor);
      // 著者別の読了割合は全ステータスを分母にする
      const entry = totalsByAuthor.get(trimmedAuthor) ?? { finished: 0, total: 0 };
      entry.total += 1;
      if (b.status === 'finished') entry.finished += 1;
      totalsByAuthor.set(trimmedAuthor, entry);
    }
    // 範囲外・非整数の評価は未評価として数える（インポート経由の不正値対策）
    const rating =
      b.rating !== undefined && Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 5
        ? b.rating
        : 0;
    byRating[rating] += 1;
    if (b.status === 'finished') {
      // タイトル平均文字数の対象は読了本のみ（文字数はコードポイント数）
      finishedTitleLengthTotal += titleLength;
      // 平均評価の対象は評価が★1〜5の整数の読了本のみ（rating は正規化済みで0が未評価・不正値）
      if (rating >= 1) {
        ratedFinishedCount += 1;
        if (rating >= 4) {
          highRatedFinishedCount += 1;
          if (rating === 5) {
            fiveStarFinishedCount += 1;
          }
        }
        ratedFinishedTotal += rating;
        ratedFinishedRatings.push(rating);
      }
      // 読了日の範囲。YYYY-MM-DD 形式のときだけ対象にする（文字列比較で最古・最新を決める）
      if (b.finishedDate !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(b.finishedDate)) {
        if (oldestFinishedDate === null || b.finishedDate < oldestFinishedDate) {
          oldestFinishedDate = b.finishedDate;
        }
        if (latestFinishedDate === null || b.finishedDate > latestFinishedDate) {
          latestFinishedDate = b.finishedDate;
        }
      }
      // 曜日別冊数。実在する日付のときだけ数える（2026-02-30 のような繰り上がりは対象外）
      if (b.finishedDate !== undefined) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.finishedDate);
        if (match !== null) {
          const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
          // Date.UTC は年0〜99を1900年代に寄せるため、うるう年の2000年で作ってから年を設定する
          const date = new Date(Date.UTC(2000, m - 1, d));
          date.setUTCFullYear(y);
          if (
            date.getUTCFullYear() === y &&
            date.getUTCMonth() === m - 1 &&
            date.getUTCDate() === d
          ) {
            // getUTCDay は 0 が日曜。月曜始まりの index に直す
            finishedByWeekday[(date.getUTCDay() + 6) % 7] += 1;
            finishedDateDays.push(Math.round(date.getTime() / 86_400_000));
          }
        }
      }
      const author = b.author.trim();
      if (author !== '') {
        finishedByAuthor.set(author, (finishedByAuthor.get(author) ?? 0) + 1);
      }
      // 著者別の平均評価は評価が★1〜5の整数の読了本だけを対象にする
      if (author !== '' && rating >= 1) {
        const entry = ratingByAuthor.get(author) ?? { total: 0, count: 0 };
        entry.total += rating;
        entry.count += 1;
        ratingByAuthor.set(author, entry);
      }
    }
    if (b.status === 'finished' && b.finishedDate?.startsWith(`${year}-`)) {
      finishedThisYear += 1;
      const month = Number(b.finishedDate.split('-')[1]);
      if (month >= 1 && month <= 12) {
        monthlyFinished[month - 1] += 1;
        // 読了月別の平均評価も全体の平均評価と同じく★1〜5の整数だけを対象にする
        if (rating >= 1) {
          monthlyRatingTotals[month - 1] += rating;
          monthlyRatingCounts[month - 1] += 1;
        }
      }
    }
  }
  // 冊数降順、同数は著者名昇順（文字列比較）で決定的に並べる
  const authorRanking = [...finishedByAuthor.entries()]
    .map(([author, count]) => ({ author, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.author < b.author ? -1 : a.author > b.author ? 1 : 0;
    });
  // 割合降順、同率は全冊数降順、それも同数は著者名昇順で決定的に並べる
  const authorFinishedRates = [...totalsByAuthor.entries()]
    .map(([author, entry]) => ({
      author,
      rate: Math.round((entry.finished / entry.total) * 100),
      finishedCount: entry.finished,
      totalCount: entry.total,
    }))
    .sort((a, b) => {
      if (b.rate !== a.rate) return b.rate - a.rate;
      if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
      return a.author < b.author ? -1 : a.author > b.author ? 1 : 0;
    });
  // 平均降順、同点は冊数降順、それも同数は著者名昇順で決定的に並べる
  const authorAverageRatings = [...ratingByAuthor.entries()]
    .map(([author, entry]) => ({ author, average: entry.total / entry.count, count: entry.count }))
    .sort((a, b) => {
      if (b.average !== a.average) return b.average - a.average;
      if (b.count !== a.count) return b.count - a.count;
      return a.author < b.author ? -1 : a.author > b.author ? 1 : 0;
    });
  // 中央値は評価を昇順に並べ、奇数冊では中央の値、偶数冊では中央2値の平均
  const sortedRatings = ratedFinishedRatings.sort((a, b) => a - b);
  const mid = Math.floor(sortedRatings.length / 2);
  const medianFinishedRating =
    sortedRatings.length === 0
      ? null
      : sortedRatings.length % 2 === 1
        ? (sortedRatings[mid] ?? null)
        : ((sortedRatings[mid - 1] ?? 0) + (sortedRatings[mid] ?? 0)) / 2;
  // 読了間隔の平均は、読了日順に並べた隣り合う読了日の差の平均（同日は0日）。
  // 差の合計は最新と最古の差に等しいため、その差を間隔の数で割る
  const sortedFinishedDays = finishedDateDays.sort((a, b) => a - b);
  const averageFinishedIntervalDays =
    sortedFinishedDays.length < 2
      ? null
      : ((sortedFinishedDays[sortedFinishedDays.length - 1] ?? 0) - (sortedFinishedDays[0] ?? 0)) /
        (sortedFinishedDays.length - 1);
  // 読了ペースは1月から現在の月までの月平均。月が範囲外でも1〜12月に収める
  const elapsedMonths = Math.min(12, Math.max(1, Math.trunc(currentMonth) || 1));
  return {
    total: books.length,
    byStatus,
    finishedThisYear,
    monthlyFinished,
    finishedByWeekday,
    monthlyAverageRatings: monthlyRatingCounts.map((count, i) =>
      count === 0 ? null : { average: monthlyRatingTotals[i] / count, count },
    ),
    byRating,
    authorRanking,
    authorFinishedRates,
    authorAverageRatings,
    authorCount: authors.size,
    averageAuthorNameLength:
      authors.size === 0
        ? null
        : [...authors].reduce((sum, author) => sum + [...author].length, 0) / authors.size,
    elapsedMonths,
    monthlyAverageFinished: finishedThisYear / elapsedMonths,
    averageFinishedRating:
      ratedFinishedCount === 0 ? null : ratedFinishedTotal / ratedFinishedCount,
    medianFinishedRating,
    ratedFinishedCount,
    // 読了本に評価が付いた割合。分母は読了本の冊数で、0冊のときは割合を出さない
    ratedFinishedRate:
      byStatus.finished === 0 ? null : Math.round((ratedFinishedCount / byStatus.finished) * 100),
    // 評価なしの読了本。読了本から評価済み読了本を引いた冊数
    unratedFinishedCount: byStatus.finished - ratedFinishedCount,
    fiveStarFinishedCount,
    // 読了本の評価5の割合。分母は評価済み読了本の冊数で、0冊のときは割合を出さない
    fiveStarFinishedRate:
      ratedFinishedCount === 0
        ? null
        : Math.round((fiveStarFinishedCount / ratedFinishedCount) * 100),
    highRatedFinishedCount,
    // 読了本の評価4以上の割合。分母は評価済み読了本の冊数で、0冊のときは割合を出さない
    highRatedFinishedRate:
      ratedFinishedCount === 0
        ? null
        : Math.round((highRatedFinishedCount / ratedFinishedCount) * 100),
    longestTitleBook:
      longestTitleBook === null
        ? null
        : { title: longestTitleBook.title, length: longestTitleBook.length },
    averageFinishedTitleLength:
      byStatus.finished === 0 ? null : finishedTitleLengthTotal / byStatus.finished,
    averageFinishedIntervalDays,
    finishedDateCount: sortedFinishedDays.length,
    oldestFinishedDate,
    latestFinishedDate,
  };
}

// 評価分布をコピー用のテキストにする。★5〜★1と未評価の冊数を1行ずつ表す
export function formatRatingDistribution(stats: Pick<BookStats, 'byRating'>): string {
  return [5, 4, 3, 2, 1, 0]
    .map((rating) =>
      rating === 0
        ? `未評価 ${stats.byRating[0] ?? 0} 冊`
        : `★${rating} ${stats.byRating[rating] ?? 0} 冊`,
    )
    .join('\n');
}

// ステータス別冊数サマリーをコピー用のテキストにする。合計とステータス別の冊数を1行ずつ表す
export function formatStatusSummary(stats: Pick<BookStats, 'total' | 'byStatus'>): string {
  return [
    `合計 ${stats.total} 冊`,
    `読みたい ${stats.byStatus.want} 冊`,
    `読書中 ${stats.byStatus.reading} 冊`,
    `読了 ${stats.byStatus.finished} 冊`,
  ].join('\n');
}

export interface AnnualGoalProgress {
  // 達成率（%）。目標を上回った場合は100を超える
  percent: number;
  // 進捗バーに渡す値。0〜100に収める
  barValue: number;
  achieved: boolean;
}

// 年間読了目標に対する進捗。目標が未設定・不正な場合は null
export function annualGoalProgress(
  finishedThisYear: number,
  annualGoal: number | null,
): AnnualGoalProgress | null {
  if (annualGoal === null || !Number.isInteger(annualGoal) || annualGoal <= 0) return null;
  const percent = Math.round((finishedThisYear / annualGoal) * 100);
  return {
    percent,
    barValue: Math.min(100, Math.max(0, percent)),
    achieved: finishedThisYear >= annualGoal,
  };
}

// NumberInput の onChange は number | string を返すため、入力値を目標冊数へ正規化する
export function normalizeAnnualGoal(value: number | string): number | null {
  const goal = typeof value === 'string' ? Number(value) : value;
  return Number.isInteger(goal) && goal > 0 ? goal : null;
}

// 「読みたい」本からランダムに1冊選ぶ。候補がなければ null。
// excludeId を指定すると、他に候補がある限りその本は選ばない（引き直しで同じ本を避けるため）。
// random はテストで決定的に検証できるよう注入可能にする（既定は Math.random）
export function pickRandomWantBook(
  books: Book[],
  random: () => number = Math.random,
  excludeId?: string,
): Book | null {
  const wants = books.filter((b) => b.status === 'want');
  if (wants.length === 0) return null;
  const candidates =
    excludeId !== undefined && wants.length > 1 ? wants.filter((b) => b.id !== excludeId) : wants;
  const index = Math.min(
    candidates.length - 1,
    Math.max(0, Math.floor(random() * candidates.length)),
  );
  return candidates[index] ?? null;
}

// 読書中の本の、登録日（ローカル日付）から指定日までの経過日数。
// 読書開始日は保持していないため起点は登録日時とする。登録当日と未来の登録日時は0日。
// 読書中以外の本と、登録日時が不正な本は null（表示しない）
export function readingElapsedDays(book: Book, today: Date): number | null {
  if (book.status !== 'reading') return null;
  const created = new Date(book.createdAt);
  if (Number.isNaN(created.getTime())) return null;
  // 時刻の差ではなくローカル日付同士の差にする（正午で生成して夏時間の移行日のずれを避ける）
  const createdDay = new Date(created.getFullYear(), created.getMonth(), created.getDate(), 12);
  const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const days = Math.round((todayDay.getTime() - createdDay.getTime()) / 86_400_000);
  return Math.max(0, days);
}
