import { render, screen, fireEvent } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect } from 'vitest';
import { BookCover } from './BookCover';

function renderCover(coverUrl?: string) {
  return render(
    <MantineProvider>
      <BookCover title="こころ" coverUrl={coverUrl} />
    </MantineProvider>,
  );
}

describe('BookCover', () => {
  it('coverUrl がある本は表紙画像が表示される', () => {
    renderCover('https://example.com/cover.jpg');
    expect(screen.getByRole('img', { name: 'こころ の表紙' })).toBeVisible();
  });

  it('coverUrl がない本は頭文字のプレースホルダが表示される', () => {
    renderCover();
    const placeholder = screen.getByRole('img', { name: '表紙なし' });
    expect(placeholder).toBeVisible();
    expect(placeholder).toHaveTextContent('こ');
  });

  it('画像の読み込みに失敗したらプレースホルダが表示される', () => {
    renderCover('https://example.com/broken.jpg');
    fireEvent.error(screen.getByRole('img', { name: 'こころ の表紙' }));
    const placeholder = screen.getByRole('img', { name: '表紙を表示できません' });
    expect(placeholder).toBeVisible();
    expect(placeholder).toHaveTextContent('こ');
  });

  it('プレースホルダには背表紙風のラインがある', () => {
    renderCover();
    const placeholder = screen.getByRole('img', { name: '表紙なし' });
    // toHaveStyle は var() 値の border ショートハンドを評価できないため、style 属性で確認する
    expect(placeholder.getAttribute('style')).toContain(
      'border-left: 3px solid var(--mantine-color-gray-4)',
    );
  });
});
