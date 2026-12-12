import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Mock } from 'vitest';
import { useCloudSync } from './useCloudSync';
import type { AuthUser, SupabaseClientLike, UserDataRow } from '../lib/supabase';
import type { Book, BookStorage, StorageData } from '../domain/types';

const testUser: AuthUser = { id: 'user-1', email: 'a@example.com' };

interface FakeClient extends SupabaseClientLike {
  fetchUserData: Mock<(userId: string) => Promise<UserDataRow | null>>;
  upsertUserData: Mock<(userId: string, row: UserDataRow) => Promise<void>>;
}

function fakeClient(): FakeClient {
  return {
    getSessionUser: vi.fn(async () => null),
    onAuthStateChange: vi.fn(() => () => undefined),
    signInWithGoogle: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
    fetchUserData: vi.fn(async () => null),
    upsertUserData: vi.fn(async () => undefined),
  } as FakeClient;
}

function storageData(books: Book[], updatedAt: string | null): StorageData {
  return { books, updatedAt };
}

function remoteRow(books: Book[], updatedAt: string): UserDataRow {
  const data: BookStorage = { version: 2, books, updatedAt };
  return { schemaVersion: 2, data, updatedAt };
}

const localBook: Book = {
  id: 'a',
  title: 'ローカルの本',
  author: '著者A',
  status: 'reading',
  createdAt: '2026-12-01T00:00:00.000Z',
};
const remoteBook: Book = {
  id: 'b',
  title: 'クラウドの本',
  author: '著者B',
  status: 'finished',
  createdAt: '2026-12-01T00:00:00.000Z',
};
const addedBook: Book = {
  id: 'c',
  title: '追加した本',
  author: '',
  status: 'want',
  createdAt: '2026-12-02T00:00:00.000Z',
};

function baseProps(client: FakeClient) {
  return {
    user: testUser,
    client,
    data: storageData([localBook], '2026-12-02T00:00:00.000Z'),
    onAdoptRemote: vi.fn(),
  };
}

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useCloudSync の初回同期', () => {
  it('未ログインなら何もしない', async () => {
    const client = fakeClient();
    renderHook(() =>
      useCloudSync({
        user: null,
        client,
        data: storageData([localBook], null),
        onAdoptRemote: vi.fn(),
      }),
    );
    await act(async () => undefined);
    expect(client.fetchUserData).not.toHaveBeenCalled();
  });

  it('クラウドが空ならローカルのデータがアップロードされる', async () => {
    const client = fakeClient();
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.upsertUserData).toHaveBeenCalled());
    const [userId, row] = client.upsertUserData.mock.calls[0];
    expect(userId).toBe('user-1');
    expect(row.schemaVersion).toBe(2);
    expect(row.updatedAt).toBe('2026-12-02T00:00:00.000Z');
    expect(row.data.books).toEqual([localBook]);
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('クラウドの方が新しければクラウドのデータが取り込まれる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-03T00:00:00.000Z'));
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(props.onAdoptRemote).toHaveBeenCalled());
    const [data] = (props.onAdoptRemote as Mock).mock.calls[0] as [StorageData];
    expect(data.books).toEqual([remoteBook]);
    expect(data.updatedAt).toBe('2026-12-03T00:00:00.000Z');
    expect(client.upsertUserData).not.toHaveBeenCalled();
  });

  it('ローカルの方が新しければローカルがアップロードされる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-01T00:00:00.000Z'));
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.upsertUserData).toHaveBeenCalled());
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('更新日時が一致すれば何もしない', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-02T00:00:00.000Z'));
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.fetchUserData).toHaveBeenCalled());
    await act(async () => undefined);
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('ローカルが空ならクラウドのデータが取り込まれる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([], null) };
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(props.onAdoptRemote).toHaveBeenCalled());
  });

  it('更新日時がないローカルデータの初回アップロードでは、アップロードした日時が刻まれる', async () => {
    const client = fakeClient();
    const props = { ...baseProps(client), data: storageData([localBook], null) };
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.upsertUserData).toHaveBeenCalled());
    expect(props.onAdoptRemote).toHaveBeenCalled();
    const [adopted] = (props.onAdoptRemote as Mock).mock.calls[0] as [StorageData];
    expect(adopted.books).toEqual([localBook]);
    expect(adopted.updatedAt).not.toBeNull();
    const [, row] = client.upsertUserData.mock.calls[0];
    expect(row.updatedAt).toBe(adopted.updatedAt);
  });

  it('クラウドのデータを解釈できない場合は、どちらにも触らず同期を中止する', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue({
      schemaVersion: 99,
      data: { version: 99, books: [] },
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.fetchUserData).toHaveBeenCalled());
    await act(async () => undefined);
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('クラウドの取得に失敗しても例外にならず、ローカルはそのまま使える', async () => {
    const client = fakeClient();
    client.fetchUserData.mockRejectedValue(new Error('network error'));
    const props = baseProps(client);
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.fetchUserData).toHaveBeenCalled());
    await act(async () => undefined);
    expect(result.current.conflict).toBeNull();
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('更新日時が比較できない場合は競合になり、解決するまで何もしない', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([localBook], null) };
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('競合でクラウドを選ぶとクラウドのデータが取り込まれる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([localBook], null) };
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    act(() => {
      result.current.resolveConflict('remote');
    });
    expect(result.current.conflict).toBeNull();
    expect(props.onAdoptRemote).toHaveBeenCalled();
    const [data] = (props.onAdoptRemote as Mock).mock.calls[0] as [StorageData];
    expect(data.books).toEqual([remoteBook]);
    expect(data.updatedAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it('競合でローカルを選ぶとローカルのデータがアップロードされる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([localBook], null) };
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    await act(async () => {
      result.current.resolveConflict('local');
    });
    expect(result.current.conflict).toBeNull();
    expect(client.upsertUserData).toHaveBeenCalled();
    // クラウドのデータが取り込まれていないこと（adopt が呼ばれてもローカルのデータであること）
    const adoptCalls = (props.onAdoptRemote as Mock).mock.calls as [StorageData][];
    for (const [adopted] of adoptCalls) {
      expect(adopted.books).not.toEqual([remoteBook]);
    }
  });

  it('競合解決のアップロードに失敗した場合は、同期済み扱いにならず再送される', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-01T00:00:00.000Z'));
    client.upsertUserData.mockRejectedValueOnce(new Error('network error'));
    const props = { ...baseProps(client), data: storageData([localBook], null) };
    const { result, rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    await act(async () => undefined);
    expect(result.current.conflict).not.toBeNull();
    await act(async () => {
      result.current.resolveConflict('local');
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 失敗したので同期済み扱いにならず、刻まれた更新日時を持つデータへの変化で再送される
    const adopted = (props.onAdoptRemote as Mock).mock.calls[0][0] as StorageData;
    rerender({ ...props, data: adopted });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(2);
  });
});

describe('useCloudSync のログイン中の保存', () => {
  it('初回同期後の変更はデバウンスしてクラウドへ保存される', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // 初回同期（アップロード）の完了を待つ
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    client.upsertUserData.mockClear();
    // ローカルを変更する
    const changed = {
      ...props,
      data: storageData(
        [
          localBook,
          {
            id: 'c',
            title: '追加した本',
            author: '',
            status: 'want' as const,
            createdAt: '2026-12-02T00:00:00.000Z',
          },
        ],
        '2026-12-02T01:00:00.000Z',
      ),
    };
    rerender(changed);
    // デバウンス中はまだ送られない
    expect(client.upsertUserData).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    const [, row] = client.upsertUserData.mock.calls[0];
    expect(row.updatedAt).toBe('2026-12-02T01:00:00.000Z');
    expect(row.data.books).toHaveLength(2);
  });

  it('保存が重なっても順番に実行され、古い保存が新しい保存を上書きしない', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // 初回同期（アップロード）の完了を待つ
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    client.upsertUserData.mockClear();
    // 1回目の保存を遅延させる（解決を手動で制御）
    let resolveFirst!: () => void;
    client.upsertUserData.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    const changedA = {
      ...props,
      data: storageData([localBook], '2026-12-02T01:00:00.000Z'),
    };
    rerender(changedA);
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 1回目が未完了のうちにさらに変更する
    const changedB = {
      ...props,
      data: storageData([localBook, addedBook], '2026-12-02T02:00:00.000Z'),
    };
    rerender(changedB);
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    // 1回目が終わるまで2回目は始まらない
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveFirst();
    });
    // 1回目の解決で、待っていた2回目の保存が走る
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(2);
    const [, rowB] = client.upsertUserData.mock.calls[1];
    expect(rowB.updatedAt).toBe('2026-12-02T02:00:00.000Z');
    expect(rowB.data.books).toHaveLength(2);
  });

  it('別ユーザーへの切り替え後に前のユーザーの取得が失敗しても、新しいユーザーの同期状態はリセットされない', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    let rejectFirst!: (error: unknown) => void;
    const firstFetch = new Promise<UserDataRow | null>((_resolve, reject) => {
      rejectFirst = reject;
    });
    client.fetchUserData.mockImplementationOnce(() => firstFetch);
    const propsA = baseProps(client);
    const userB: AuthUser = { id: 'user-2', email: 'b@example.com' };
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: propsA });
    await act(async () => undefined);
    expect(client.fetchUserData).toHaveBeenCalledTimes(1);
    // ユーザーBへ切り替える。B の初回同期はクラウドが空として進む
    const propsB = { ...propsA, user: userB };
    rerender(propsB);
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalled();
    client.upsertUserData.mockClear();
    // ここで A の取得が失敗する
    await act(async () => {
      rejectFirst(new Error('network error'));
    });
    // B の変更はデバウンス保存される（同期状態がリセットされていたら保存されない）
    const changedB = {
      ...propsB,
      data: storageData([localBook, addedBook], '2026-12-02T01:00:00.000Z'),
    };
    rerender(changedB);
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
  });

  it('クラウドから取り込んだデータはそのまま送り返されない', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteBook], '2026-12-03T00:00:00.000Z'));
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    await act(async () => undefined);
    expect(props.onAdoptRemote).toHaveBeenCalled();
    // 取り込みを反映した状態（同じ更新日時）へ更新しても、保存は走らない
    rerender({ ...props, data: storageData([remoteBook], '2026-12-03T00:00:00.000Z') });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).not.toHaveBeenCalled();
  });
});
