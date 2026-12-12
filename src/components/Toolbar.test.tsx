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
    ...overrides,
  };
}

function renderToolbar(view: ViewSettings) {
  return render(
    <MantineProvider>
      <Toolbar
        totalCount={3}
        visibleCount={3}
        view={view}
        searchRef={createRef()}
        onExport={vi.fn()}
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
});
