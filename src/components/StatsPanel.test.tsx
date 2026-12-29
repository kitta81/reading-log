import { render, screen, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, afterEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { StatsPanel } from './StatsPanel';
import type { BookStats } from '../domain/types';

const stats: BookStats = {
  total: 3,
  byStatus: { want: 0, reading: 0, finished: 3 },
  finishedThisYear: 3,
  monthlyFinished: [2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  byRating: [0, 0, 0, 1, 1, 1],
  elapsedMonths: 6,
  monthlyAverageFinished: 0.5,
  averageFinishedRating: 4,
  medianFinishedRating: 4,
  ratedFinishedCount: 3,
  ratedFinishedRate: 100,
  fiveStarFinishedCount: 1,
  fiveStarFinishedRate: 33,
  highRatedFinishedCount: 2,
  highRatedFinishedRate: 67,
  unratedFinishedCount: 0,
  longestTitleBook: { title: '長いタイトルの本', length: 8 },
  averageFinishedTitleLength: 6.5,
  averageFinishedIntervalDays: 15,
  finishedDateCount: 3,
  oldestFinishedDate: '2024-01-02',
  latestFinishedDate: '2026-12-24',
  authorCount: 6,
  averageAuthorNameLength: 3.5,
  finishedByWeekday: [2, 0, 1, 0, 0, 3, 1],
  monthlyAverageRatings: [
    { average: 4.5, count: 2 },
    null,
    null,
    null,
    { average: 3, count: 1 },
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ],
  authorAverageRatings: [
    { author: 'あおき', average: 5, count: 1 },
    { author: 'いとう', average: 4.5, count: 2 },
    { author: 'うえだ', average: 4.5, count: 2 },
    { author: 'えんどう', average: 3, count: 1 },
    { author: 'おおた', average: 2.5, count: 2 },
    { author: 'かとう', average: 1, count: 1 },
  ],
  authorRanking: [
    { author: 'うえだ', count: 3 },
    { author: 'あおき', count: 2 },
    { author: 'いとう', count: 2 },
    { author: 'えんどう', count: 1 },
    { author: 'おおた', count: 1 },
    { author: 'かとう', count: 1 },
  ],
  authorFinishedRates: [
    { author: 'さとう', rate: 100, finishedCount: 2, totalCount: 2 },
    { author: 'たなか', rate: 67, finishedCount: 2, totalCount: 3 },
    { author: 'はやし', rate: 50, finishedCount: 2, totalCount: 4 },
    { author: 'なかむら', rate: 50, finishedCount: 1, totalCount: 2 },
    { author: 'ふじい', rate: 25, finishedCount: 1, totalCount: 4 },
    { author: 'かとう', rate: 0, finishedCount: 0, totalCount: 1 },
  ],
};

function stubClipboard(value: { writeText: (text: string) => Promise<void> } | undefined): void {
  Object.defineProperty(window.navigator, 'clipboard', { value, configurable: true });
}

afterEach(() => {
  stubClipboard(undefined);
  vi.restoreAllMocks();
});

function renderPanel(
  s: BookStats = stats,
  annualGoal: number | null = null,
  onAnnualGoalChange: (goal: number | null) => void = () => undefined,
) {
  return render(
    <MantineProvider>
      <StatsPanel
        stats={s}
        year={2026}
        annualGoal={annualGoal}
        onAnnualGoalChange={onAnnualGoalChange}
      />
    </MantineProvider>,
  );
}

describe('StatsPanel の読了ペース', () => {
  it('月平均冊数と対象期間を表示する', () => {
    renderPanel();
    expect(screen.getByText('読了ペース: 月平均 0.5 冊（1月〜6月）')).toBeVisible();
  });

  it('読了数が0でも月平均0.0冊と表示する', () => {
    renderPanel({ ...stats, finishedThisYear: 0, elapsedMonths: 12, monthlyAverageFinished: 0 });
    expect(screen.getByText('読了ペース: 月平均 0.0 冊（1月〜12月）')).toBeVisible();
  });
});

describe('StatsPanel の読了本の平均評価', () => {
  it('平均評価を小数第1位まで対象冊数とともに表示する', () => {
    renderPanel({ ...stats, averageFinishedRating: 13 / 3, ratedFinishedCount: 3 });
    expect(screen.getByText('読了本の平均評価: ★4.3（評価済み 3 冊）')).toBeVisible();
  });

  it('対象が0冊の場合は平均ではなく対象がない旨を表示する', () => {
    renderPanel({ ...stats, averageFinishedRating: null, ratedFinishedCount: 0 });
    expect(screen.getByText('読了本の平均評価: 評価済みの読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の読了本に評価が付いた割合', () => {
  it('割合と評価済み・読了の冊数を表示する', () => {
    renderPanel({
      ...stats,
      byStatus: { want: 0, reading: 0, finished: 3 },
      ratedFinishedCount: 2,
      ratedFinishedRate: 67,
    });
    expect(
      screen.getByText('読了本に評価が付いた割合: 67%（評価済み 2 / 読了 3 冊）'),
    ).toBeVisible();
  });

  it('読了本が0冊の場合は割合ではなく対象がない旨を表示する', () => {
    renderPanel({
      ...stats,
      byStatus: { want: 1, reading: 0, finished: 0 },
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
    });
    expect(screen.getByText('読了本に評価が付いた割合: 読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の読了本の評価5の割合', () => {
  it('割合と評価5・評価済みの冊数を表示する', () => {
    renderPanel({
      ...stats,
      ratedFinishedCount: 3,
      fiveStarFinishedCount: 1,
      fiveStarFinishedRate: 33,
    });
    expect(screen.getByText('読了本の評価5の割合: 33%（評価5 1 / 評価済み 3 冊）')).toBeVisible();
  });

  it('評価済み読了本が0冊の場合は割合ではなく対象がない旨を表示する', () => {
    renderPanel({
      ...stats,
      ratedFinishedCount: 0,
      fiveStarFinishedCount: 0,
      fiveStarFinishedRate: null,
      highRatedFinishedCount: 0,
      highRatedFinishedRate: null,
    });
    expect(screen.getByText('読了本の評価5の割合: 評価済みの読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の読了本の評価4以上の割合', () => {
  it('割合と評価4以上・評価済みの冊数を表示する', () => {
    renderPanel({
      ...stats,
      ratedFinishedCount: 3,
      highRatedFinishedCount: 2,
      highRatedFinishedRate: 67,
    });
    expect(
      screen.getByText('読了本の評価4以上の割合: 67%（評価4以上 2 / 評価済み 3 冊）'),
    ).toBeVisible();
  });

  it('評価済み読了本が0冊の場合は割合ではなく対象がない旨を表示する', () => {
    renderPanel({
      ...stats,
      ratedFinishedCount: 0,
      highRatedFinishedCount: 0,
      highRatedFinishedRate: null,
    });
    expect(screen.getByText('読了本の評価4以上の割合: 評価済みの読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の読了間隔の平均日数', () => {
  it('平均日数を小数第1位まで対象冊数とともに表示する', () => {
    renderPanel({ ...stats, averageFinishedIntervalDays: 15, finishedDateCount: 3 });
    expect(screen.getByText('読了間隔の平均: 15.0 日（読了日が記録された 3 冊）')).toBeVisible();
  });

  it('対象が2冊未満の場合は平均ではなく対象が不足している旨を表示する', () => {
    renderPanel({ ...stats, averageFinishedIntervalDays: null, finishedDateCount: 1 });
    expect(screen.getByText('読了間隔の平均: 読了日が記録された読了本が2冊未満です')).toBeVisible();
  });
});

describe('StatsPanel の読了月別の平均評価', () => {
  it('対象のある月だけ平均評価と対象冊数を表示する', () => {
    renderPanel();
    expect(screen.getByText('2026年の読了月別の平均評価')).toBeVisible();
    expect(screen.getByText('1月 ★4.5（2冊）')).toBeVisible();
    expect(screen.getByText('5月 ★3.0（1冊）')).toBeVisible();
    expect(screen.queryByText(/2月 ★/)).not.toBeInTheDocument();
  });

  it('対象がない場合はその旨を表示する', () => {
    renderPanel({
      ...stats,
      monthlyAverageRatings: Array.from({ length: 12 }, () => null),
    });
    expect(screen.getByText('2026年の読了月別の平均評価')).toBeVisible();
    expect(screen.getByText('評価済みの読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の読了日の曜日別冊数', () => {
  it('月曜から日曜まで全曜日の冊数を表示する', () => {
    renderPanel();
    expect(screen.getByText('読了日の曜日別冊数')).toBeVisible();
    expect(screen.getByText('月曜 2冊')).toBeVisible();
    expect(screen.getByText('火曜 0冊')).toBeVisible();
    expect(screen.getByText('水曜 1冊')).toBeVisible();
    expect(screen.getByText('土曜 3冊')).toBeVisible();
    expect(screen.getByText('日曜 1冊')).toBeVisible();
  });

  it('対象がなくても全曜日を0冊と表示する', () => {
    renderPanel({ ...stats, finishedByWeekday: [0, 0, 0, 0, 0, 0, 0] });
    expect(screen.getByText('読了日の曜日別冊数')).toBeVisible();
    expect(screen.getByText('月曜 0冊')).toBeVisible();
    expect(screen.getByText('日曜 0冊')).toBeVisible();
  });
});

describe('StatsPanel の月別グラフ', () => {
  it('1月〜12月の棒グラフが表示される', () => {
    renderPanel();
    expect(screen.getByRole('img', { name: /2026年の月別読了数/ })).toBeVisible();
    expect(screen.getByText('1月')).toBeVisible();
    expect(screen.getByText('12月')).toBeVisible();
  });

  it('各月の読了数が棒の上に表示される', () => {
    renderPanel();
    const chart = within(screen.getByRole('img', { name: /2026年の月別読了数/ }));
    // 1月2冊、5月1冊、それ以外の10か月は0冊
    expect(chart.getByText('2')).toBeVisible();
    expect(chart.getByText('1')).toBeVisible();
    expect(chart.getAllByText('0')).toHaveLength(10);
  });

  it('読了数が0の月も欠けずに表示される', () => {
    renderPanel({
      total: 0,
      byStatus: { want: 0, reading: 0, finished: 0 },
      finishedThisYear: 0,
      monthlyFinished: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      byRating: [0, 0, 0, 0, 0, 0],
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
      authorCount: 0,
      monthlyAverageRatings: Array.from({ length: 12 }, () => null),
      finishedByWeekday: [0, 0, 0, 0, 0, 0, 0],
      authorAverageRatings: [],
      authorRanking: [],
      authorFinishedRates: [],
      averageAuthorNameLength: null,
    });
    const chart = within(screen.getByRole('img', { name: /2026年の月別読了数/ }));
    expect(chart.getAllByText('0')).toHaveLength(12);
  });
});

describe('StatsPanel の評価別分布', () => {
  it('★5〜★1と未評価の冊数が表示される', () => {
    renderPanel();
    const chart = within(
      screen.getByRole('img', {
        name: '評価別の冊数: ★5: 1冊、★4: 1冊、★3: 1冊、★2: 0冊、★1: 0冊、未評価: 0冊',
      }),
    );
    for (const label of ['★5', '★4', '★3', '★2', '★1', '未評価']) {
      expect(chart.getByText(label)).toBeVisible();
    }
    // ★5・★4・★3 が各1冊、★2・★1・未評価が各0冊
    expect(chart.getAllByText('1 冊')).toHaveLength(3);
    expect(chart.getAllByText('0 冊')).toHaveLength(3);
  });

  it('本が0冊でも分布がすべて0で表示される', () => {
    renderPanel({
      total: 0,
      byStatus: { want: 0, reading: 0, finished: 0 },
      finishedThisYear: 0,
      monthlyFinished: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      byRating: [0, 0, 0, 0, 0, 0],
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
      authorCount: 0,
      monthlyAverageRatings: Array.from({ length: 12 }, () => null),
      finishedByWeekday: [0, 0, 0, 0, 0, 0, 0],
      authorAverageRatings: [],
      authorRanking: [],
      authorFinishedRates: [],
      averageAuthorNameLength: null,
    });
    const chart = within(screen.getByRole('img', { name: /評価別の冊数/ }));
    expect(chart.getAllByText('0 冊')).toHaveLength(6);
  });
});

describe('StatsPanel の著者別読了ランキング', () => {
  it('上位5著者が順位・著者名・冊数付きで順番どおりに表示される', () => {
    renderPanel();
    expect(screen.getByText('著者別読了ランキング')).toBeVisible();
    // 著者別の平均評価もリストのため、先頭5件（読了ランキング分）だけを見る
    const items = screen.getAllByRole('listitem').slice(0, 5);
    expect(items.map((item) => item.textContent)).toEqual([
      '1位 うえだ 3 冊',
      '2位 あおき 2 冊',
      '3位 いとう 2 冊',
      '4位 えんどう 1 冊',
      '5位 おおた 1 冊',
    ]);
    expect(screen.queryByText(/かとう/)).not.toBeInTheDocument();
  });

  it('ランキング対象がない場合は空状態を表示する', () => {
    renderPanel({ ...stats, authorRanking: [] });
    expect(screen.getByText('著者別読了ランキング')).toBeVisible();
    expect(screen.getByText('読了した本がまだありません')).toBeVisible();
    expect(screen.queryByText(/位 .* 冊$/)).not.toBeInTheDocument();
  });
});

describe('StatsPanel の著者別の平均評価', () => {
  it('上位5著者が順位・著者名・平均評価・冊数付きで表示される', () => {
    renderPanel();
    expect(screen.getByText('著者別の平均評価')).toBeVisible();
    expect(screen.getByText('1位 あおき ★5.0（1冊）')).toBeVisible();
    expect(screen.getByText('2位 いとう ★4.5（2冊）')).toBeVisible();
    expect(screen.getByText('5位 おおた ★2.5（2冊）')).toBeVisible();
    expect(screen.queryByText(/かとう ★/)).not.toBeInTheDocument();
  });

  it('対象がない場合は空状態を表示する', () => {
    renderPanel({ ...stats, authorAverageRatings: [] });
    expect(screen.getByText('著者別の平均評価')).toBeVisible();
    expect(screen.getByText('評価済みの読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の年間読了目標', () => {
  it('目標と今年の読了数から進捗バーと達成率を表示する', () => {
    renderPanel(stats, 12);
    expect(screen.getByLabelText('2026年の読了目標')).toHaveValue('12');
    expect(screen.getByText('2026年の読了目標 3 / 12 冊（25%）')).toBeVisible();
    expect(screen.getByRole('progressbar', { name: '2026年の読了目標の進捗' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
  });

  it('目標が未設定の場合は入力欄だけを表示し、進捗バーは表示しない', () => {
    renderPanel();
    expect(screen.getByLabelText('2026年の読了目標')).toHaveValue('');
    expect(screen.getByText('目標を設定すると進捗バーが表示されます')).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('目標を入力・解除すると変更を通知する', async () => {
    const user = userEvent.setup();
    const onAnnualGoalChange = vi.fn();
    renderPanel(stats, null, onAnnualGoalChange);
    await user.type(screen.getByLabelText('2026年の読了目標'), '20');
    expect(onAnnualGoalChange).toHaveBeenLastCalledWith(20);

    onAnnualGoalChange.mockClear();
    await user.clear(screen.getByLabelText('2026年の読了目標'));
    expect(onAnnualGoalChange).toHaveBeenLastCalledWith(null);
  });

  it('目標を上回ると達成を表示し、バーは満タンになる', () => {
    renderPanel({ ...stats, finishedThisYear: 15 }, 12);
    expect(screen.getByText('2026年の読了目標 15 / 12 冊（125%）')).toBeVisible();
    expect(screen.getByText('目標達成')).toBeVisible();
    expect(screen.getByRole('progressbar', { name: '2026年の読了目標の進捗' })).toHaveAttribute(
      'aria-valuenow',
      '100',
    );
  });
});

describe('StatsPanel の読了日の範囲', () => {
  it('最古・最新読了日を表示する', () => {
    renderPanel();
    expect(screen.getByText('読了日の範囲: 2024-01-02 〜 2026-12-24')).toBeVisible();
  });

  it('読了日のある読了本がなければ対象がない旨を表示する', () => {
    renderPanel({ ...stats, oldestFinishedDate: null, latestFinishedDate: null });
    expect(screen.getByText('読了日の範囲: 読了日が記録された読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel のステータス別冊数サマリーのコピー', () => {
  it('ボタンを押すと合計とステータス別の冊数がコピーされ、成功メッセージが表示される', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    stubClipboard({ writeText });
    renderPanel({ ...stats, total: 6, byStatus: { want: 1, reading: 2, finished: 3 } });
    await user.click(screen.getByRole('button', { name: 'ステータス別冊数をコピー' }));
    expect(writeText).toHaveBeenCalledWith('合計 6 冊\n読みたい 1 冊\n読書中 2 冊\n読了 3 冊');
    expect(await screen.findByText('ステータス別冊数をコピーしました')).toBeVisible();
  });

  it('コピーに失敗した場合は失敗メッセージが表示される', async () => {
    const user = userEvent.setup();
    stubClipboard({
      writeText: vi.fn(async () => {
        throw new Error('denied');
      }),
    });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'ステータス別冊数をコピー' }));
    expect(await screen.findByText('コピーに失敗しました')).toBeVisible();
  });
});

describe('StatsPanel の読了本の評価の中央値', () => {
  it('中央値を小数第1位まで対象冊数とともに表示する', () => {
    renderPanel({ ...stats, medianFinishedRating: 4.5, ratedFinishedCount: 4 });
    expect(screen.getByText('読了本の評価の中央値: ★4.5（評価済み 4 冊）')).toBeVisible();
  });

  it('対象が0冊の場合は中央値ではなく対象がない旨を表示する', () => {
    renderPanel({ ...stats, medianFinishedRating: null, ratedFinishedCount: 0 });
    expect(screen.getByText('読了本の評価の中央値: 評価済みの読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の登録著者数', () => {
  it('登録著者数を表示する', () => {
    renderPanel({ ...stats, authorCount: 6 });
    expect(screen.getByText('登録著者数: 6 人')).toBeVisible();
  });

  it('著者がいなければ0人と表示する', () => {
    renderPanel({ ...stats, authorCount: 0 });
    expect(screen.getByText('登録著者数: 0 人')).toBeVisible();
  });
});

describe('StatsPanel の評価なし読了本の冊数', () => {
  it('評価なしの読了本の冊数を表示する', () => {
    renderPanel({ ...stats, unratedFinishedCount: 2 });
    expect(screen.getByText('評価なしの読了本: 2冊')).toBeVisible();
  });
  it('0冊でも表示する', () => {
    renderPanel({ ...stats, unratedFinishedCount: 0 });
    expect(screen.getByText('評価なしの読了本: 0冊')).toBeVisible();
  });
});

describe('StatsPanel の最も長いタイトルの本', () => {
  it('タイトルと文字数を表示する', () => {
    renderPanel({ ...stats, longestTitleBook: { title: 'とても長いタイトル', length: 9 } });
    expect(screen.getByText('最も長いタイトルの本: とても長いタイトル（9文字）')).toBeVisible();
  });
  it('本が0冊の場合は対象がない旨を表示する', () => {
    renderPanel({ ...stats, longestTitleBook: null });
    expect(screen.getByText('最も長いタイトルの本: 本がありません')).toBeVisible();
  });
});

describe('StatsPanel の読了本のタイトル平均文字数', () => {
  it('平均文字数と読了冊数を表示する', () => {
    renderPanel({ ...stats, averageFinishedTitleLength: 6.5 });
    expect(screen.getByText('読了本のタイトル平均文字数: 6.5文字（読了 3 冊）')).toBeVisible();
  });
  it('読了本がなければ対象がない旨を表示する', () => {
    renderPanel({ ...stats, averageFinishedTitleLength: null });
    expect(screen.getByText('読了本のタイトル平均文字数: 読了本がありません')).toBeVisible();
  });
});

describe('StatsPanel の著者別の読了割合', () => {
  it('上位5著者が順位・著者名・割合・読了/全冊数付きで表示される', () => {
    renderPanel();
    expect(screen.getByText('著者別の読了割合')).toBeVisible();
    expect(screen.getByText('1位 さとう 100%（読了 2 / 全 2 冊）')).toBeVisible();
    expect(screen.getByText('2位 たなか 67%（読了 2 / 全 3 冊）')).toBeVisible();
    expect(screen.getByText('5位 ふじい 25%（読了 1 / 全 4 冊）')).toBeVisible();
    expect(screen.queryByText(/かとう 0%/)).not.toBeInTheDocument();
  });
  it('対象がない場合は空状態を表示する', () => {
    renderPanel({ ...stats, authorFinishedRates: [] });
    expect(screen.getByText('著者別の読了割合')).toBeVisible();
    expect(screen.getByText('著者が入力された本がありません')).toBeVisible();
  });
});

describe('StatsPanel の著者名の平均文字数', () => {
  it('平均文字数と登録著者数を表示する', () => {
    renderPanel({ ...stats, averageAuthorNameLength: 3.5, authorCount: 6 });
    expect(screen.getByText('著者名の平均文字数: 3.5文字（登録著者 6 人）')).toBeVisible();
  });
  it('対象がなければその旨を表示する', () => {
    renderPanel({ ...stats, averageAuthorNameLength: null, authorCount: 0 });
    expect(screen.getByText('著者名の平均文字数: 著者が入力された本がありません')).toBeVisible();
  });
});

describe('StatsPanel の評価分布のコピー', () => {
  it('ボタンを押すと評価分布がコピーされ、成功メッセージが表示される', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    stubClipboard({ writeText });
    renderPanel({ ...stats, byRating: [2, 1, 0, 3, 4, 5] });
    await user.click(screen.getByRole('button', { name: '評価分布をコピー' }));
    expect(writeText).toHaveBeenCalledWith(
      '★5 5 冊\n★4 4 冊\n★3 3 冊\n★2 0 冊\n★1 1 冊\n未評価 2 冊',
    );
    expect(await screen.findByText('評価分布をコピーしました')).toBeVisible();
  });
  it('コピーに失敗した場合は失敗メッセージが表示される', async () => {
    const user = userEvent.setup();
    stubClipboard({
      writeText: vi.fn(async () => {
        throw new Error('denied');
      }),
    });
    renderPanel();
    await user.click(screen.getByRole('button', { name: '評価分布をコピー' }));
    expect(await screen.findByText('コピーに失敗しました')).toBeVisible();
  });
});
