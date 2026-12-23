import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, afterEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { BookList } from './BookList';
import type { Book } from '../domain/types';

const book: Book = {
  id: 'book-1',
  title: 'こころ',
  author: '夏目漱石',
  status: 'finished',
  rating: 4,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function stubShare(value: typeof navigator.share | undefined): void {
  Object.defineProperty(window.navigator, 'share', { value, configurable: true });
}

function stubClipboard(value: { writeText: (text: string) => Promise<void> } | undefined): void {
  Object.defineProperty(window.navigator, 'clipboard', { value, configurable: true });
}

afterEach(() => {
  vi.useRealTimers();
  stubShare(undefined);
  stubClipboard(undefined);
  vi.restoreAllMocks();
});

function renderList() {
  return render(
    <MantineProvider>
      <BookList
        books={[book]}
        totalCount={1}
        onEditingChange={() => undefined}
        onUpdateBook={() => undefined}
        onDeleteBook={() => undefined}
      />
    </MantineProvider>,
  );
}

describe('BookList の共有ボタン', () => {
  it('各本に「<タイトル> を共有」ボタンが表示される', () => {
    renderList();
    expect(screen.getByRole('button', { name: 'こころ を共有' })).toBeVisible();
  });

  it('navigator.share がある環境ではクリックで共有シートが開く', async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    renderList();

    await user.click(screen.getByRole('button', { name: 'こころ を共有' }));

    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('共有文をコピーしました')).not.toBeInTheDocument();
  });

  it('navigator.share が無い環境ではコピーされ、フィードバックが表示される', async () => {
    const user = userEvent.setup();
    stubShare(undefined);
    stubClipboard({ writeText: vi.fn().mockResolvedValue(undefined) });
    renderList();

    await user.click(screen.getByRole('button', { name: 'こころ を共有' }));

    expect(await screen.findByText('共有文をコピーしました')).toBeVisible();
  });

  it('共有シートをキャンセルした場合はフィードバックもエラーも表示されない', async () => {
    const user = userEvent.setup();
    stubShare(vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')));
    renderList();

    await user.click(screen.getByRole('button', { name: 'こころ を共有' }));

    expect(screen.queryByText('共有文をコピーしました')).not.toBeInTheDocument();
  });
});

describe('BookList の進捗メモ表示', () => {
  function renderWithProgress(progress: string | undefined) {
    return render(
      <MantineProvider>
        <BookList
          books={[{ ...book, status: 'reading', progress }]}
          totalCount={1}
          onEditingChange={() => undefined}
          onUpdateBook={() => undefined}
          onDeleteBook={() => undefined}
        />
      </MantineProvider>,
    );
  }

  it('進捗メモがある本は「進捗: ○○」と表示される', () => {
    renderWithProgress('120ページまで');
    expect(screen.getByText('進捗: 120ページまで')).toBeVisible();
  });

  it('進捗メモが空文字の本はラベルだけの表示にならない', () => {
    renderWithProgress('');
    expect(screen.queryByText(/^進捗:/)).not.toBeInTheDocument();
  });
});

describe('BookList の経過日数表示', () => {
  function renderBooks(books: Book[]) {
    return render(
      <MantineProvider>
        <BookList
          books={books}
          totalCount={books.length}
          onEditingChange={() => undefined}
          onUpdateBook={() => undefined}
          onDeleteBook={() => undefined}
        />
      </MantineProvider>,
    );
  }

  it('読書中の本は登録からの経過日数が表示される', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 18, 0));
    renderBooks([
      {
        ...book,
        status: 'reading',
        createdAt: new Date(2026, 11, 20, 9, 0).toISOString(),
      },
    ]);
    expect(screen.getByText('登録から4日')).toBeVisible();
  });

  it('読了の本には経過日数が表示されない', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 18, 0));
    renderBooks([
      {
        ...book,
        status: 'finished',
        createdAt: new Date(2026, 11, 20, 9, 0).toISOString(),
      },
    ]);
    expect(screen.queryByText(/^登録から/)).not.toBeInTheDocument();
  });
});
