import { describe, it, expect } from 'vitest';
import { resolveInitialSync } from './sync';
import type { Book, StorageData } from './types';

function localData(books: Book[], updatedAt: string | null): StorageData {
  return { books, updatedAt };
}

const sampleBook: Book = {
  id: 'a',
  title: 'すべてがFになる',
  author: '森博嗣',
  status: 'finished',
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('resolveInitialSync（初回ログイン時の同期判定）', () => {
  it('クラウドが空でローカルにデータがあれば upload', () => {
    expect(resolveInitialSync(localData([sampleBook], '2026-12-02T00:00:00.000Z'), null)).toBe(
      'upload',
    );
  });

  it('クラウドが空でローカルも空なら none', () => {
    expect(resolveInitialSync(localData([], null), null)).toBe('none');
  });

  it('ローカルが空（本なし）なら、クラウドのデータを取り込む download', () => {
    const remote = {
      data: localData([sampleBook], '2026-12-01T00:00:00.000Z'),
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([], null), remote)).toBe('download');
    expect(resolveInitialSync(localData([], '2026-12-03T00:00:00.000Z'), remote)).toBe('download');
  });

  it('クラウドの方が新しければ download', () => {
    const remote = {
      data: localData([sampleBook], '2026-12-03T00:00:00.000Z'),
      updatedAt: '2026-12-03T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleBook], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'download',
    );
  });

  it('ローカルの方が新しければ upload', () => {
    const remote = {
      data: localData([sampleBook], '2026-12-01T00:00:00.000Z'),
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleBook], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'upload',
    );
  });

  it('更新日時が一致すれば none', () => {
    const remote = {
      data: localData([sampleBook], '2026-12-02T00:00:00.000Z'),
      updatedAt: '2026-12-02T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleBook], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'none',
    );
  });

  it('ローカルの更新日時が不明（旧形式）で両方にデータがあれば conflict', () => {
    const remote = {
      data: localData([sampleBook], '2026-12-01T00:00:00.000Z'),
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleBook], null), remote)).toBe('conflict');
  });

  it('日時として解釈できない値があれば conflict', () => {
    const remote = { data: localData([sampleBook], null), updatedAt: 'not-a-date' };
    expect(resolveInitialSync(localData([sampleBook], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'conflict',
    );
  });
});
