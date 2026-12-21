import { useState } from 'react';
import type { BookSort, FinishedYearFilter, StatusFilter } from '../domain/types';

// 表示設定の状態管理。検索・絞り込み・並び替えは Toolbar と一覧の表示計算の両方から使うため、
// 専用フックに束ねて App 経由で共有する
export function useViewSettings() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [finishedYearFilter, setFinishedYearFilter] = useState<FinishedYearFilter>('all');
  const [highRatingOnly, setHighRatingOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookSort>('created');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const toggleSearchOpen = () => setSearchOpen((prev) => !prev);
  const toggleShowStats = () => setShowStats((prev) => !prev);

  return {
    statusFilter,
    setStatusFilter,
    finishedYearFilter,
    setFinishedYearFilter,
    highRatingOnly,
    setHighRatingOnly,
    query,
    setQuery,
    sort,
    setSort,
    searchOpen,
    setSearchOpen,
    toggleSearchOpen,
    showStats,
    toggleShowStats,
  };
}

export type ViewSettings = ReturnType<typeof useViewSettings>;
