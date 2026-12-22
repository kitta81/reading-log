import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Toolbar } from './Toolbar';
import type { ViewSettings } from '../hooks/useViewSettings';

function viewStub(overrides: Partial<ViewSettings> = {}): ViewSettings {
  return {
    statusFilter: 'all',
    setStatusFilter: vi.fn(),
    query: '',
    setQuery: vi.fn(),
    searchOpen: false,
    setSearchOpen: vi.fn(),
    toggleSearchOpen: vi.fn(),
    showStats: false,
    toggleShowStats: vi.fn(),
    sort: 'created',
    setSort: vi.fn(),
    finishedYearFilter: 'all',
    setFinishedYearFilter: vi.fn(),
    highRatingOnly: false,
    setHighRatingOnly: vi.fn(),
    ...overrides,
  };
}

function renderToolbar(
  view: ViewSettings,
  finishedYears: number[] = [],
  onExportCsv = vi.fn(),
  onCopyFinishedTitles: () => Promise<'copied' | 'empty' | 'failed'> = vi.fn(
    async () => 'copied' as const,
  ),
) {
  return render(
    <MantineProvider>
      <Toolbar
        totalCount={3}
        visibleCount={3}
        view={view}
        finishedYears={finishedYears}
        searchRef={createRef()}
        onExport={vi.fn()}
        onExportCsv={onExportCsv}
        onCopyFinishedTitles={onCopyFinishedTitles}
        onImportFile={vi.fn()}
        importError={null}
      />
    </MantineProvider>,
  );
}

describe('Toolbar', () => {
  it('並び替えは既定で登録順になっている', () => {
    renderToolbar(viewStub());
    expect(screen.getByLabelText('並び替え')).toHaveValue('created');
  });

  it('並び替えを選ぶと setSort が呼ばれる', async () => {
    const user = userEvent.setup();
    const setSort = vi.fn();
    renderToolbar(viewStub({ setSort }));
    await user.selectOptions(screen.getByLabelText('並び替え'), 'rating');
    expect(setSort).toHaveBeenCalledWith('rating');
  });

  it('読了年の選択肢は「すべて」とデータに存在する年（新しい順）になる', () => {
    renderToolbar(viewStub(), [2026, 2025]);
    const select = screen.getByLabelText('読了年で絞り込み');
    expect(select).toHaveValue('all');
    const options = [...select.querySelectorAll('option')].map((o) => [o.value, o.textContent]);
    expect(options).toEqual([
      ['all', 'すべて'],
      ['2026', '2026年'],
      ['2025', '2025年'],
    ]);
  });

  it('その他メニューから読了本CSVエクスポートを選ぶと onExportCsv が呼ばれる', async () => {
    const user = userEvent.setup();
    const onExportCsv = vi.fn();
    renderToolbar(viewStub(), [], onExportCsv);
    await user.click(screen.getByRole('button', { name: 'その他の操作' }));
    await user.click(
      await screen.findByRole('menuitem', { name: '読了本をCSVエクスポート' }, { timeout: 5000 }),
    );
    expect(onExportCsv).toHaveBeenCalledTimes(1);
  });

  it('その他メニューから読了本タイトル一覧のコピーを選ぶと成功メッセージが表示される', async () => {
    const user = userEvent.setup();
    const onCopyFinishedTitles = vi.fn(async () => 'copied' as const);
    renderToolbar(viewStub(), [], vi.fn(), onCopyFinishedTitles);
    await user.click(screen.getByRole('button', { name: 'その他の操作' }));
    await user.click(
      await screen.findByRole(
        'menuitem',
        { name: '読了本タイトル一覧をコピー' },
        { timeout: 5000 },
      ),
    );
    expect(onCopyFinishedTitles).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('読了本タイトル一覧をコピーしました')).toBeVisible();
  });

  it('読了本が無い場合はその旨が表示される', async () => {
    const user = userEvent.setup();
    const onCopyFinishedTitles = vi.fn(async () => 'empty' as const);
    renderToolbar(viewStub(), [], vi.fn(), onCopyFinishedTitles);
    await user.click(screen.getByRole('button', { name: 'その他の操作' }));
    await user.click(
      await screen.findByRole(
        'menuitem',
        { name: '読了本タイトル一覧をコピー' },
        { timeout: 5000 },
      ),
    );
    expect(await screen.findByText('読了本がありません')).toBeVisible();
  });

  it('コピーに失敗した場合は失敗メッセージが表示される', async () => {
    const user = userEvent.setup();
    const onCopyFinishedTitles = vi.fn(async () => 'failed' as const);
    renderToolbar(viewStub(), [], vi.fn(), onCopyFinishedTitles);
    await user.click(screen.getByRole('button', { name: 'その他の操作' }));
    await user.click(
      await screen.findByRole(
        'menuitem',
        { name: '読了本タイトル一覧をコピー' },
        { timeout: 5000 },
      ),
    );
    expect(await screen.findByText('コピーに失敗しました')).toBeVisible();
  });

  it('「★4以上のみ」スイッチは既定でオフで、オンにすると setHighRatingOnly が呼ばれる', async () => {
    const user = userEvent.setup();
    const setHighRatingOnly = vi.fn();
    renderToolbar(viewStub({ setHighRatingOnly }));
    const toggle = screen.getByRole('switch', { name: '★4以上のみ' });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(setHighRatingOnly).toHaveBeenCalledWith(true);
  });

  it('highRatingOnly が true なら「★4以上のみ」スイッチがオンで表示される', () => {
    renderToolbar(viewStub({ highRatingOnly: true }));
    expect(screen.getByRole('switch', { name: '★4以上のみ' })).toBeChecked();
  });

  it('読了年を選ぶと setFinishedYearFilter が数値で呼ばれ、「すべて」では all が渡る', async () => {
    const user = userEvent.setup();
    const setFinishedYearFilter = vi.fn();
    renderToolbar(viewStub({ setFinishedYearFilter, finishedYearFilter: 2026 }), [2026, 2025]);
    const select = screen.getByLabelText('読了年で絞り込み');
    expect(select).toHaveValue('2026');
    await user.selectOptions(select, '2025');
    expect(setFinishedYearFilter).toHaveBeenCalledWith(2025);
    await user.selectOptions(select, 'all');
    expect(setFinishedYearFilter).toHaveBeenCalledWith('all');
  });
});
