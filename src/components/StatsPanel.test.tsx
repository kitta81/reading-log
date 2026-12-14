import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { StatsPanel } from './StatsPanel';
import type { BookStats } from '../domain/types';

const stats: BookStats = {
  total: 3,
  byStatus: { want: 0, reading: 0, finished: 3 },
  finishedThisYear: 3,
  monthlyFinished: [2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
};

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

describe('StatsPanel の月別グラフ', () => {
  it('1月〜12月の棒グラフが表示される', () => {
    renderPanel();
    expect(screen.getByRole('img', { name: /2026年の月別読了数/ })).toBeVisible();
    expect(screen.getByText('1月')).toBeVisible();
    expect(screen.getByText('12月')).toBeVisible();
  });

  it('各月の読了数が棒の上に表示される', () => {
    renderPanel();
    // 1月2冊、5月1冊、それ以外の10か月は0冊
    expect(screen.getByText('2')).toBeVisible();
    expect(screen.getByText('1')).toBeVisible();
    expect(screen.getAllByText('0')).toHaveLength(10);
  });

  it('読了数が0の月も欠けずに表示される', () => {
    renderPanel({
      total: 0,
      byStatus: { want: 0, reading: 0, finished: 0 },
      finishedThisYear: 0,
      monthlyFinished: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    });
    expect(screen.getByRole('img', { name: /2026年の月別読了数/ })).toBeVisible();
    expect(screen.getAllByText('0')).toHaveLength(12);
  });
});

describe('StatsPanel の年間読了目標', () => {
  it('目標と今年の読了数から進捗バーと達成率を表示する', () => {
    renderPanel(stats, 12);
    expect(screen.getByLabelText('2026年の読了目標')).toHaveValue(12);
    expect(screen.getByText('2026年の読了目標 3 / 12 冊（25%）')).toBeVisible();
    expect(screen.getByRole('progressbar', { name: '2026年の読了目標の進捗' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
  });

  it('目標が未設定の場合は入力欄だけを表示し、進捗バーは表示しない', () => {
    renderPanel();
    expect(screen.getByLabelText('2026年の読了目標')).toHaveValue(null);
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
