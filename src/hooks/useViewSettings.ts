import { useState } from 'react';
import type { StatusFilter } from '../domain/types';

// 表示設定の状態管理。検索・絞り込みは Toolbar と一覧の表示計算の両方から使うため、
// 専用フックに束ねて App 経由で共有する
export function useViewSettings() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const toggleSearchOpen = () => setSearchOpen((prev) => !prev);
  const toggleShowStats = () => setShowStats((prev) => !prev);

  return {
    statusFilter,
    setStatusFilter,
    query,
    setQuery,
    searchOpen,
    setSearchOpen,
    toggleSearchOpen,
    showStats,
    toggleShowStats,
  };
}

export type ViewSettings = ReturnType<typeof useViewSettings>;
