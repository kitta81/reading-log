import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect } from 'vitest';
import { StatsPanel } from './StatsPanel';
import type { BookStats } from '../domain/types';

const stats: BookStats = {
  total: 3,
  byStatus: { want: 0, reading: 0, finished: 3 },
  finishedThisYear: 3,
  monthlyFinished: [2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
};

function renderPanel(s: BookStats = stats) {
  return render(
    <MantineProvider>
      <StatsPanel stats={s} year={2026} />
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
