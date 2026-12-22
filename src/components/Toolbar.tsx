import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
  ActionIcon,
  Collapse,
  Group,
  Menu,
  NativeSelect,
  SegmentedControl,
  Switch,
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
  // 読了年の選択肢（データに存在する年、新しい順）。「すべて」は Toolbar 側で足す
  finishedYears: number[];
  searchRef: RefObject<HTMLInputElement | null>;
  onExport: () => void;
  onExportCsv: () => void;
  onCopyFinishedTitles: () => Promise<'copied' | 'empty' | 'failed'>;
  onImportFile: (file: File | null) => void;
  importError: string | null;
}

// 検索・状態フィルタ・読了年フィルタ・並び替え・統計切替・エクスポート/インポートを束ねたツールバー
export function Toolbar({
  totalCount,
  visibleCount,
  view,
  finishedYears,
  searchRef,
  onExport,
  onExportCsv,
  onCopyFinishedTitles,
  onImportFile,
  importError,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  // 読了本タイトル一覧コピーの結果メッセージ。共有時のフィードバックと同じく3秒で消す
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  useEffect(() => {
    if (copyMessage === null) return undefined;
    const timer = window.setTimeout(() => setCopyMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [copyMessage]);
  const handleCopyFinishedTitles = async () => {
    const result = await onCopyFinishedTitles();
    setCopyMessage(
      result === 'copied'
        ? '読了本タイトル一覧をコピーしました'
        : result === 'empty'
          ? '読了本がありません'
          : 'コピーに失敗しました',
    );
  };
  const {
    statusFilter,
    setStatusFilter,
    query,
    setQuery,
    sort,
    setSort,
    finishedYearFilter,
    setFinishedYearFilter,
    highRatingOnly,
    setHighRatingOnly,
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
              <Menu.Item onClick={onExportCsv}>読了本をCSVエクスポート</Menu.Item>
              <Menu.Item onClick={() => void handleCopyFinishedTitles()}>
                読了本タイトル一覧をコピー
              </Menu.Item>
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
      <Group gap="xs" mb="xs" grow>
        <NativeSelect
          value={String(finishedYearFilter)}
          onChange={(e) =>
            setFinishedYearFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
          }
          data={[
            { value: 'all', label: 'すべて' },
            ...finishedYears.map((year) => ({ value: String(year), label: `${year}年` })),
          ]}
          aria-label="読了年で絞り込み"
          size="sm"
        />
        <NativeSelect
          value={sort}
          onChange={(e) => setSort(e.target.value as BookSort)}
          data={BOOK_SORTS.map((s) => ({ value: s.key, label: s.label }))}
          aria-label="並び替え"
          size="sm"
        />
      </Group>
      <Switch
        label="★4以上のみ"
        checked={highRatingOnly}
        onChange={(e) => setHighRatingOnly(e.currentTarget.checked)}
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
      {copyMessage !== null && (
        <Text size="sm" aria-live="polite" mb="xs">
          {copyMessage}
        </Text>
      )}
      {importError !== null && (
        <Text size="sm" c="red" role="alert" mb="xs">
          {importError}
        </Text>
      )}
    </>
  );
}
