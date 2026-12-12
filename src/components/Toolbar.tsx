import { useRef } from 'react';
import type { RefObject } from 'react';
import {
  ActionIcon,
  Collapse,
  Group,
  Menu,
  NativeSelect,
  SegmentedControl,
  Text,
  TextInput,
} from '@mantine/core';
import { BOOK_SORTS, BOOK_STATUSES } from '../domain/types';
import type { BookSort, StatusFilter } from '../domain/types';
import type { ViewSettings } from '../hooks/useViewSettings';

interface ToolbarProps {
  totalCount: number;
  visibleCount: number;
  view: ViewSettings;
  searchRef: RefObject<HTMLInputElement | null>;
  onExport: () => void;
  onImportFile: (file: File | null) => void;
  importError: string | null;
}

// 検索・状態フィルタ・統計切替・エクスポート/インポートを束ねたツールバー
export function Toolbar({
  totalCount,
  visibleCount,
  view,
  searchRef,
  onExport,
  onImportFile,
  importError,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    statusFilter,
    setStatusFilter,
    query,
    setQuery,
    sort,
    setSort,
    searchOpen,
    toggleSearchOpen,
    showStats,
    toggleShowStats,
  } = view;

  return (
    <>
      <Group justify="space-between" align="center" mt="md" mb="xs" wrap="wrap">
        <Text size="sm" c="dimmed" aria-live="polite">
          全 {totalCount} 冊{visibleCount !== totalCount ? `（${visibleCount} 冊を表示）` : ''}
        </Text>
        <Group gap="xs">
          <ActionIcon
            variant="default"
            size="lg"
            onClick={toggleSearchOpen}
            aria-label="検索欄を表示"
            aria-expanded={searchOpen}
          >
            🔍
          </ActionIcon>
          <ActionIcon
            variant="default"
            size="lg"
            onClick={toggleShowStats}
            aria-label="統計を表示"
            aria-expanded={showStats}
          >
            📊
          </ActionIcon>
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon variant="default" size="lg" aria-label="その他の操作">
                ⋯
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item onClick={onExport}>エクスポート</Menu.Item>
              <Menu.Item onClick={() => fileInputRef.current?.click()}>インポート</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>
      <SegmentedControl
        value={statusFilter}
        onChange={(value) => setStatusFilter(value as StatusFilter)}
        data={[
          { value: 'all', label: 'すべて' },
          ...BOOK_STATUSES.map((s) => ({ value: s.key, label: s.label })),
        ]}
        aria-label="状態で絞り込み"
        size="sm"
        fullWidth
        mb="xs"
      />
      <NativeSelect
        value={sort}
        onChange={(e) => setSort(e.target.value as BookSort)}
        data={BOOK_SORTS.map((s) => ({ value: s.key, label: s.label }))}
        aria-label="並び替え"
        size="sm"
        mb="xs"
      />
      <Collapse expanded={searchOpen} transitionDuration={0}>
        <TextInput
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="タイトル・著者・メモで検索"
          aria-label="検索"
          size="md"
          mb="xs"
        />
      </Collapse>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          void onImportFile(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      {importError !== null && (
        <Text size="sm" c="red" role="alert" mb="xs">
          {importError}
        </Text>
      )}
    </>
  );
}
