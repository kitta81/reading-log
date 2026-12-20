import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { RandomPickPanel } from './RandomPickPanel';
import type { Book } from '../domain/types';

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

const wantA = book({ id: 'a', title: '本A', author: '著者A' });
const wantB = book({ id: 'b', title: '本B', author: '' });

function renderPanel(books: Book[], random: () => number = () => 0) {
  return render(
    <MantineProvider>
      <RandomPickPanel books={books} random={random} />
    </MantineProvider>,
  );
}

describe('RandomPickPanel', () => {
  it('読みたい本がなければ何も表示しない', () => {
    renderPanel([book({ status: 'finished' })]);
    expect(screen.queryByRole('button', { name: 'ランダムにおすすめ' })).not.toBeInTheDocument();
  });

  it('ボタンで読みたい本から1冊をタイトル・著者付きで表示する', async () => {
    const user = userEvent.setup();
    renderPanel([wantA, wantB]);
    await user.click(screen.getByRole('button', { name: 'ランダムにおすすめ' }));
    expect(screen.getByText(/本A/)).toBeInTheDocument();
    expect(screen.getByText(/著者A/)).toBeInTheDocument();
  });

  it('引き直すと直前と違う本を表示し、著者が空なら著者を表示しない', async () => {
    const user = userEvent.setup();
    renderPanel([wantA, wantB]);
    await user.click(screen.getByRole('button', { name: 'ランダムにおすすめ' }));
    await user.click(screen.getByRole('button', { name: '別の本' }));
    expect(screen.getByText(/本B/)).toBeInTheDocument();
    expect(screen.queryByText(/著者A/)).not.toBeInTheDocument();
  });

  it('表示中の本が読みたいでなくなったら表示を消す', async () => {
    const user = userEvent.setup();
    const { rerender } = renderPanel([wantA, wantB]);
    await user.click(screen.getByRole('button', { name: 'ランダムにおすすめ' }));
    expect(screen.getByText(/本A/)).toBeInTheDocument();
    rerender(
      <MantineProvider>
        <RandomPickPanel books={[{ ...wantA, status: 'reading' }, wantB]} random={() => 0} />
      </MantineProvider>,
    );
    expect(screen.queryByText(/本A/)).not.toBeInTheDocument();
    // 再び読みたいに戻っても、ボタンを押すまではおすすめとして再表示しない
    rerender(
      <MantineProvider>
        <RandomPickPanel books={[wantA, wantB]} random={() => 0} />
      </MantineProvider>,
    );
    expect(screen.queryByText(/本A/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ランダムにおすすめ' })).toBeInTheDocument();
  });
});
