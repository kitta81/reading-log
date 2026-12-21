import { act, renderHook } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { useViewSettings } from './useViewSettings';

describe('useViewSettings', () => {
  it('初期状態は状態フィルタ all／読了年フィルタ all／検索クエリなし／並び替えは登録順／検索と統計は閉じている', () => {
    const { result } = renderHook(() => useViewSettings());
    expect(result.current.statusFilter).toBe('all');
    expect(result.current.finishedYearFilter).toBe('all');
    expect(result.current.query).toBe('');
    expect(result.current.sort).toBe('created');
    expect(result.current.searchOpen).toBe(false);
    expect(result.current.showStats).toBe(false);
    expect(result.current.highRatingOnly).toBe(false);
  });

  it('状態フィルタと検索クエリを変更できる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => {
      result.current.setStatusFilter('finished');
    });
    expect(result.current.statusFilter).toBe('finished');
    act(() => {
      result.current.setQuery('坊っちゃん');
    });
    expect(result.current.query).toBe('坊っちゃん');
  });

  it('並び替えを変更できる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => {
      result.current.setSort('rating');
    });
    expect(result.current.sort).toBe('rating');
    act(() => {
      result.current.setSort('finished');
    });
    expect(result.current.sort).toBe('finished');
  });

  it('読了年フィルタを変更できる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => {
      result.current.setFinishedYearFilter(2025);
    });
    expect(result.current.finishedYearFilter).toBe(2025);
    act(() => {
      result.current.setFinishedYearFilter('all');
    });
    expect(result.current.finishedYearFilter).toBe('all');
  });

  it('★4以上のみの絞り込みを変更できる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => {
      result.current.setHighRatingOnly(true);
    });
    expect(result.current.highRatingOnly).toBe(true);
    act(() => {
      result.current.setHighRatingOnly(false);
    });
    expect(result.current.highRatingOnly).toBe(false);
  });

  it('検索と統計の開閉をトグルできる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => {
      result.current.toggleSearchOpen();
    });
    expect(result.current.searchOpen).toBe(true);
    act(() => {
      result.current.toggleShowStats();
    });
    expect(result.current.showStats).toBe(true);
    act(() => {
      result.current.toggleShowStats();
    });
    expect(result.current.showStats).toBe(false);
  });
});
