import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import App from './App';
import { STORAGE_KEY } from './domain/storage';
import type { Book } from './domain/types';

const { createClientMock, fakeSupabaseState } = vi.hoisted(() => {
  const fakeSupabaseState: {
    sessionUser: { id: string; email?: string } | null;
    row: unknown;
    signedOut: boolean;
  } = { sessionUser: null, row: null, signedOut: false };
  const client = {
    auth: {
      getSession: async () => ({
        data: {
          session: fakeSupabaseState.sessionUser ? { user: fakeSupabaseState.sessionUser } : null,
        },
      }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => undefined } },
      }),
      signInWithOAuth: async () => ({}),
      signOut: async () => {
        fakeSupabaseState.signedOut = true;
        return {};
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: fakeSupabaseState.row, error: null }),
        }),
      }),
      upsert: async () => ({ error: null }),
    }),
  };
  return { createClientMock: vi.fn(() => client), fakeSupabaseState };
});
vi.mock('@supabase/supabase-js', () => ({ createClient: createClientMock }));

beforeEach(() => {
  localStorage.clear();
  // loadSupabaseClient がクライアントをキャッシュするため、テスト間で同じ
  // フェイクを使い回し、状態だけをテストごとに初期化する
  fakeSupabaseState.sessionUser = null;
  fakeSupabaseState.row = null;
  fakeSupabaseState.signedOut = false;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

type User = ReturnType<typeof userEvent.setup>;

// 追加フォームの詳細設定を開く
const openAddDetails = async (user: User) => {
  await user.click(screen.getByRole('button', { name: /詳細設定/ }));
};

const savedBooks = (): Book[] => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return [];
  return (JSON.parse(raw) as { books: Book[] }).books;
};

// Mantine Rating は radio 本体ではなくラベルのクリックで値が変わるため、
// value に対応するラベルを引いてクリックする
const pickStar = (n: number) => {
  const input = [...document.querySelectorAll<HTMLInputElement>('form input[type="radio"]')].find(
    (el) => el.value === String(n),
  );
  const label = document.querySelector<HTMLLabelElement>(`label[for="${input?.id ?? ''}"]`);
  fireEvent.click(label as HTMLLabelElement);
};

describe('App', () => {
  it('本を追加すると一覧と件数に反映される', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      screen.getByText('本が登録されていません。上のフォームから追加してください。'),
    ).toBeVisible();

    await user.type(screen.getByLabelText('タイトル'), '坊っちゃん');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    expect(screen.getByText('坊っちゃん')).toBeVisible();
    expect(screen.getByText('全 1 冊')).toBeVisible();
    expect(savedBooks()).toHaveLength(1);
    expect(savedBooks()[0].title).toBe('坊っちゃん');
  });

  it('タイトルが空では追加できず、エラーが表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    expect(screen.getByText('タイトルを入力してください')).toBeVisible();
    expect(savedBooks()).toHaveLength(0);
    // 入力を始めるとエラーは消える
    await user.type(screen.getByLabelText('タイトル'), 'x');
    expect(screen.queryByText('タイトルを入力してください')).not.toBeInTheDocument();
  });

  it('詳細設定で著者・状態・評価・読了日・メモ付きで追加できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), 'こころ');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('著者'), '夏目漱石');
    await user.selectOptions(screen.getByLabelText('状態'), 'finished');
    // 読了を選ぶと読了日の入力欄が出る
    const dateInput = screen.getByLabelText('読了日');
    fireEvent.change(dateInput, { target: { value: '2026-03-01' } });
    await user.type(screen.getByLabelText('感想メモ'), '静かな読後感');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    expect(screen.getByText('こころ')).toBeVisible();
    expect(screen.getByText('夏目漱石')).toBeVisible();
    expect(screen.getByText('読了日: 2026-03-01')).toBeVisible();
    expect(screen.getByText('静かな読後感')).toBeVisible();
    const [book] = savedBooks();
    expect(book.status).toBe('finished');
    expect(book.finishedDate).toBe('2026-03-01');
  });

  it('読書中の本に進捗メモを付けて追加でき、一覧に表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '坊っちゃん');
    await openAddDetails(user);
    // 「読みたい」の間は進捗メモの入力欄は出ない
    expect(screen.queryByLabelText('進捗メモ')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('状態'), 'reading');
    await user.type(screen.getByLabelText('進捗メモ'), '120ページまで');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    expect(screen.getByText('進捗: 120ページまで')).toBeVisible();
    const [book] = savedBooks();
    expect(book.status).toBe('reading');
    expect(book.progress).toBe('120ページまで');
  });

  it('状態フィルタで絞り込める', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '読みたい本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    await user.type(screen.getByLabelText('タイトル'), '読む本');
    await openAddDetails(user);
    await user.selectOptions(screen.getByLabelText('状態'), 'reading');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    const filter = within(screen.getByLabelText('状態で絞り込み'));
    await user.click(filter.getByText('読書中'));
    expect(screen.getByText('読む本')).toBeVisible();
    expect(screen.queryByText('読みたい本')).not.toBeInTheDocument();
    expect(screen.getByText('全 2 冊（1 冊を表示）')).toBeVisible();

    await user.click(filter.getByText('すべて'));
    expect(screen.getByText('読みたい本')).toBeVisible();
    expect(screen.getByText('読む本')).toBeVisible();
  });

  it('検索でタイトル・著者を絞り込める', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '銀河鉄道の夜');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('著者'), '宮沢賢治');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    await user.type(screen.getByLabelText('タイトル'), '坊っちゃん');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    await user.click(screen.getByRole('button', { name: '検索欄を表示' }));
    await user.type(screen.getByLabelText('検索'), '賢治');
    expect(screen.getByText('銀河鉄道の夜')).toBeVisible();
    expect(screen.queryByText('坊っちゃん')).not.toBeInTheDocument();
  });

  it('統計パネルに状態別の冊数と今年の読了数が出る', async () => {
    const user = userEvent.setup();
    render(<App />);
    const year = new Date().getFullYear();
    await user.type(screen.getByLabelText('タイトル'), '今年読了した本');
    await openAddDetails(user);
    await user.selectOptions(screen.getByLabelText('状態'), 'finished');
    fireEvent.change(screen.getByLabelText('読了日'), { target: { value: `${year}-01-10` } });
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    await user.type(screen.getByLabelText('タイトル'), '読みたい本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    await user.click(screen.getByRole('button', { name: '統計を表示' }));
    const panel = within(screen.getByRole('region', { name: '統計情報' }));
    expect(panel.getByText('合計 2 冊')).toBeVisible();
    expect(panel.getByText('読みたい 1 冊 ・ 読書中 0 冊 ・ 読了 1 冊')).toBeVisible();
    expect(panel.getByText(`${year}年の読了 1 冊`)).toBeVisible();
  });

  it('統計パネルで年間読了目標を設定すると保存され進捗が表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    const year = new Date().getFullYear();
    await user.click(screen.getByRole('button', { name: '統計を表示' }));
    const panel = within(screen.getByRole('region', { name: '統計情報' }));
    await user.type(panel.getByLabelText(`${year}年の読了目標`), '12');
    expect(localStorage.getItem('reading-log-annual-goal')).toBe('12');
    expect(panel.getByText(`${year}年の読了目標 0 / 12 冊（0%）`)).toBeVisible();
    expect(panel.getByRole('progressbar', { name: `${year}年の読了目標の進捗` })).toBeVisible();
  });

  it('編集して保存できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '編集前の本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    await user.click(screen.getByRole('button', { name: '編集前の本 を編集' }));
    const titleInputs = screen.getAllByLabelText('タイトル');
    // 編集フォームは一覧の中に開く（追加フォームの次）
    const editTitle = titleInputs[titleInputs.length - 1];
    await user.clear(editTitle);
    await user.type(editTitle, '編集後の本');
    await user.click(screen.getByRole('button', { name: /^保存$/ }));

    expect(screen.getByText('編集後の本')).toBeVisible();
    expect(screen.queryByText('編集前の本')).not.toBeInTheDocument();
    expect(savedBooks()[0].title).toBe('編集後の本');
  });

  it('読了年で絞り込め、選択中の年が消えたら「すべて」に戻る', async () => {
    const seed: Book[] = [
      {
        id: 'y2025',
        title: '去年読んだ本',
        author: '',
        status: 'finished',
        finishedDate: '2025-06-01',
        createdAt: '2025-06-01T00:00:00.000Z',
      },
      {
        id: 'y2026',
        title: '今年読んだ本',
        author: '',
        status: 'finished',
        finishedDate: '2026-06-01',
        createdAt: '2026-06-01T00:00:00.000Z',
      },
      {
        id: 'nodate',
        title: '読了日なしの本',
        author: '',
        status: 'finished',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'reading',
        title: '読んでいる本',
        author: '',
        status: 'reading',
        createdAt: '2026-08-01T00:00:00.000Z',
      },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 3, books: seed }));
    const user = userEvent.setup();
    render(<App />);

    const yearSelect = screen.getByLabelText('読了年で絞り込み');
    expect(yearSelect).toHaveValue('all');
    expect(screen.getByText('読了日なしの本')).toBeVisible();

    await user.selectOptions(yearSelect, '2025');
    expect(screen.getByText('去年読んだ本')).toBeVisible();
    expect(screen.queryByText('今年読んだ本')).not.toBeInTheDocument();
    expect(screen.queryByText('読了日なしの本')).not.toBeInTheDocument();
    expect(screen.queryByText('読んでいる本')).not.toBeInTheDocument();
    // 総冊数は絞り込みの影響を受けない
    expect(screen.getByText(/全 4 冊/)).toBeVisible();

    // 選択中の年の本を削除すると、その年が選択肢から消えて「すべて」に戻る
    await user.click(screen.getByRole('button', { name: '去年読んだ本 を削除' }));
    expect(screen.getByLabelText('読了年で絞り込み')).toHaveValue('all');
    expect(screen.getByText('今年読んだ本')).toBeVisible();
    expect(screen.getByText('読んでいる本')).toBeVisible();
  });

  it('削除して元に戻せる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '消える本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));

    await user.click(screen.getByRole('button', { name: '消える本 を削除' }));
    expect(screen.queryByText('消える本')).not.toBeInTheDocument();
    expect(screen.getByText('削除しました')).toBeVisible();

    await user.click(screen.getByRole('button', { name: '元に戻す' }));
    expect(screen.getByText('消える本')).toBeVisible();
  });

  it('再マウントしても保存した本が残る', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '残る本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    first.unmount();

    render(<App />);
    expect(screen.getByText('残る本')).toBeVisible();
  });

  it('ダークモードに切り替えられる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'ダークモードに切り替え' }));
    expect(screen.getByRole('button', { name: 'ライトモードに切り替え' })).toBeVisible();
    expect(localStorage.getItem('reading-log-theme')).toBe('dark');
  });

  it('絞り込みで0件のときはその旨が表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '読みたい本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    const filter = within(screen.getByLabelText('状態で絞り込み'));
    await user.click(filter.getByText('読了'));
    expect(screen.getByText('条件に合う本がありません。')).toBeVisible();
  });

  it('編集をキャンセルすると変更は反映されない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), 'そのままの本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    await user.click(screen.getByRole('button', { name: 'そのままの本 を編集' }));
    await user.click(screen.getByRole('button', { name: /^キャンセル$/ }));
    expect(screen.getByText('そのままの本')).toBeVisible();
    expect(savedBooks()[0].title).toBe('そのままの本');
  });

  it('評価を付けて追加できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '評価する本');
    await openAddDetails(user);
    pickStar(4);
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    expect(savedBooks()[0].rating).toBe(4);
  });

  it('評価をクリアしてから追加すると評価なしで保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '評価しない本');
    await openAddDetails(user);
    pickStar(5);
    await user.click(screen.getByRole('button', { name: '評価をクリア' }));
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    expect(savedBooks()[0].rating).toBeUndefined();
  });

  it('キーボードショートカットが効く（n で入力欄、? で一覧）', async () => {
    render(<App />);
    fireEvent.keyDown(window, { key: 'n' });
    expect(screen.getByLabelText('タイトル')).toHaveFocus();
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.getByText(/タイトルの入力欄へ移動/)).toBeVisible();
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.queryByText(/タイトルの入力欄へ移動/)).not.toBeInTheDocument();
  });

  it('/ キーで検索欄が開く', async () => {
    render(<App />);
    fireEvent.keyDown(window, { key: '/' });
    expect(screen.getByLabelText('検索')).toBeVisible();
  });

  it('ツールバーのボタンでもショートカット一覧を開閉できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'キーボードショートカットを表示' }));
    expect(screen.getByText(/タイトルの入力欄へ移動/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'キーボードショートカットを表示' }));
    expect(screen.queryByText(/タイトルの入力欄へ移動/)).not.toBeInTheDocument();
  });

  it('編集中はキーボードショートカットが発火しない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '編集中の本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    await user.click(screen.getByRole('button', { name: '編集中の本 を編集' }));
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.queryByText(/タイトルの入力欄へ移動/)).not.toBeInTheDocument();
  });

  it('その他メニューからエクスポートできる', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => 'blob:mock');
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL: vi.fn() });
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '出す本');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    await user.click(screen.getByRole('button', { name: 'その他の操作' }));
    await user.click(await screen.findByRole('menuitem', { name: 'エクスポート' }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('その他メニューからインポートでき、不正なファイルではエラーが出る', async () => {
    const user = userEvent.setup();
    render(<App />);
    // インポートのメニュー項目がファイル選択を開くところまで確認する
    await user.click(screen.getByRole('button', { name: 'その他の操作' }));
    await user.click(await screen.findByRole('menuitem', { name: 'インポート' }));
    const fileInput = document.querySelector<HTMLInputElement>('input[type="file"]');
    expect(fileInput).not.toBeNull();
    const valid = new File(
      [
        JSON.stringify({
          version: 1,
          books: [
            {
              id: 'imp-1',
              title: '取り込んだ本',
              author: '著者',
              status: 'want',
              createdAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        }),
      ],
      'books.json',
      { type: 'application/json' },
    );
    await user.upload(fileInput as HTMLInputElement, valid);
    expect(await screen.findByText('取り込んだ本')).toBeVisible();
    expect(screen.getByText('インポートしました')).toBeVisible();

    const invalid = new File(['{"version": 42}'], 'books.json', { type: 'application/json' });
    await user.upload(fileInput as HTMLInputElement, invalid);
    expect(await screen.findByText('ファイルの形式が正しくありません')).toBeVisible();
  });

  describe('候補検索と表紙', () => {
    const openBdCover = 'https://cover.openbd.jp/9784101010016.jpg';
    const googleFixture = {
      items: [
        {
          id: 'vol-1',
          volumeInfo: {
            title: '坊っちゃん',
            authors: ['夏目漱石'],
            publishedDate: '1950-01-01',
            industryIdentifiers: [{ type: 'ISBN_13', identifier: '9784101010016' }],
            imageLinks: { thumbnail: 'http://books.google.com/thumb.jpg' },
          },
        },
      ],
    };

    // Google Books と openBD への通信を再現する fetch スタブ
    const stubBookApis = () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: unknown) => {
          const url = String(input);
          const host = (() => {
            try {
              return new URL(url).hostname;
            } catch {
              return '';
            }
          })();
          if (host === 'www.googleapis.com') {
            return { ok: true, json: async () => googleFixture };
          }
          if (host === 'api.openbd.jp') {
            return {
              ok: true,
              json: async () => [{ summary: { isbn: '9784101010016', cover: openBdCover } }],
            };
          }
          throw new Error(`unexpected fetch: ${url}`);
        }),
      );
    };

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('タイトル入力で候補が表示され、選ぶと著者まで入力されて表紙付きで保存される', async () => {
      stubBookApis();
      const user = userEvent.setup();
      render(<App />);

      await user.type(screen.getByLabelText('タイトル'), '坊っちゃん');
      const candidate = await screen.findByRole('button', { name: /夏目漱石/ });
      // 候補には表紙サムネイルと出版年も表示される
      expect(within(candidate).getByAltText('坊っちゃん の表紙')).toHaveAttribute(
        'src',
        openBdCover,
      );
      expect(within(candidate).getByText(/1950/)).toBeVisible();

      await user.click(candidate);
      // 候補リストは閉じ、著者が自動入力される
      expect(screen.queryByRole('button', { name: /夏目漱石/ })).not.toBeInTheDocument();
      expect(screen.getByLabelText('著者')).toHaveValue('夏目漱石');

      await user.click(screen.getByRole('button', { name: /^追加$/ }));
      expect(savedBooks()[0]).toMatchObject({ isbn: '9784101010016', coverUrl: openBdCover });
      // 一覧にも表紙が表示される（openBD の表紙が Google の表紙より優先される）
      expect(screen.getByAltText('坊っちゃん の表紙')).toHaveAttribute('src', openBdCover);
    });

    it('編集フォームでも候補から選んで表紙を付けられる', async () => {
      stubBookApis();
      const user = userEvent.setup();
      render(<App />);
      await user.type(screen.getByLabelText('タイトル'), '編集前の本');
      await user.click(screen.getByRole('button', { name: /^追加$/ }));

      await user.click(screen.getByRole('button', { name: '編集前の本 を編集' }));
      const titleInputs = screen.getAllByLabelText('タイトル');
      const editTitle = titleInputs[titleInputs.length - 1];
      await user.clear(editTitle);
      await user.type(editTitle, '坊っちゃん');
      await user.click(await screen.findByRole('button', { name: /夏目漱石/ }));
      await user.click(screen.getByRole('button', { name: /^保存$/ }));

      expect(savedBooks()[0]).toMatchObject({
        title: '坊っちゃん',
        author: '夏目漱石',
        isbn: '9784101010016',
        coverUrl: openBdCover,
      });
    });

    it('検索 API が失敗しても、候補が出ないだけで手入力で追加できる', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new Error('offline');
        }),
      );
      const user = userEvent.setup();
      render(<App />);

      await user.type(screen.getByLabelText('タイトル'), '手で入れる本');
      // デバウンスと検索失敗が終わるまで待つ
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 600));
      });
      expect(screen.queryByRole('button', { name: /夏目漱石/ })).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^追加$/ }));
      expect(savedBooks()).toHaveLength(1);
      expect(savedBooks()[0].title).toBe('手で入れる本');
      expect(savedBooks()[0].coverUrl).toBeUndefined();
    });

    it('表紙が無い本はプレースホルダが表示され、表紙がある本は画像が表示される', () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 2,
          books: [
            {
              id: 'p1',
              title: '表紙なしの本',
              author: '',
              status: 'want',
              createdAt: '2026-01-01T00:00:00.000Z',
            },
            {
              id: 'p2',
              title: '表紙ありの本',
              author: '',
              status: 'want',
              coverUrl: openBdCover,
              createdAt: '2026-01-02T00:00:00.000Z',
            },
          ],
        }),
      );
      render(<App />);
      expect(screen.getByLabelText('表紙なし')).toBeVisible();
      expect(screen.getByAltText('表紙ありの本 の表紙')).toHaveAttribute('src', openBdCover);
    });

    it('表紙・著者・出版年が無い候補でも、選んでそのまま保存できる', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: unknown) => {
          const url = String(input);
          const host = (() => {
            try {
              return new URL(url).hostname;
            } catch {
              return '';
            }
          })();
          if (host === 'www.googleapis.com') {
            return {
              ok: true,
              json: async () => ({
                items: [{ id: 'vol-x', volumeInfo: { title: '情報の少ない本' } }],
              }),
            };
          }
          throw new Error(`unexpected fetch: ${url}`);
        }),
      );
      const user = userEvent.setup();
      render(<App />);

      await user.type(screen.getByLabelText('タイトル'), '情報の少ない本');
      const candidate = await screen.findByRole('button', { name: /情報の少ない本/ });
      // 表紙が無い候補には画像が出ない
      expect(within(candidate).queryByRole('img')).not.toBeInTheDocument();
      await user.click(candidate);

      await user.click(screen.getByRole('button', { name: /^追加$/ }));
      expect(savedBooks()[0].title).toBe('情報の少ない本');
      expect(savedBooks()[0].isbn).toBeUndefined();
      expect(savedBooks()[0].coverUrl).toBeUndefined();
    });

    it('検索が終わるまでは「本を検索中…」と表示される', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => new Promise(() => undefined)),
      );
      const user = userEvent.setup();
      render(<App />);

      await user.type(screen.getByLabelText('タイトル'), '検索中の本');
      expect(await screen.findByText('本を検索中…')).toBeVisible();
    });

    it('候補を選んだ後にタイトルを書き換えると、ISBN と表紙は破棄される', async () => {
      stubBookApis();
      const user = userEvent.setup();
      render(<App />);

      await user.type(screen.getByLabelText('タイトル'), '坊っちゃん');
      await user.click(await screen.findByRole('button', { name: /夏目漱石/ }));
      await user.type(screen.getByLabelText('タイトル'), '（改題）');
      await user.click(screen.getByRole('button', { name: /^追加$/ }));

      expect(savedBooks()[0].title).toBe('坊っちゃん（改題）');
      expect(savedBooks()[0].isbn).toBeUndefined();
      expect(savedBooks()[0].coverUrl).toBeUndefined();
    });
  });
});

describe('App のクラウド同期の配線', () => {
  const stubSupabaseEnv = () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
  };

  it('ログイン中にログアウトすると本の一覧が空になり、ゲスト状態に戻る', async () => {
    stubSupabaseEnv();
    fakeSupabaseState.sessionUser = { id: 'user-1', email: 'a@example.com' };
    fakeSupabaseState.row = null;
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('タイトル'), '坊っちゃん');
    await user.click(screen.getByRole('button', { name: /^追加$/ }));
    expect(screen.getByText('坊っちゃん')).toBeVisible();

    const logoutButton = await screen.findByRole('button', { name: 'ログアウト' });
    await user.click(logoutButton);
    await waitFor(() =>
      expect(
        screen.getByText('本が登録されていません。上のフォームから追加してください。'),
      ).toBeVisible(),
    );
    expect(savedBooks()).toHaveLength(0);
  });

  it('競合が起きるとダイアログが表示され、クラウドを選ぶと取り込まれる', async () => {
    stubSupabaseEnv();
    const localBook: Book = {
      id: 'local-1',
      title: 'ローカルの本',
      author: '著者A',
      status: 'reading',
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    // 更新日時なしのローカルデータ（旧形式相当）を置く
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, books: [localBook] }));
    const remoteBook: Book = {
      id: 'remote-1',
      title: 'クラウドの本',
      author: '著者B',
      status: 'finished',
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    const remoteData = {
      version: 2,
      books: [remoteBook],
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    fakeSupabaseState.sessionUser = { id: 'user-1', email: 'a@example.com' };
    fakeSupabaseState.row = {
      schema_version: 2,
      data: remoteData,
      updated_at: '2026-12-01T00:00:00.000Z',
    };
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByText('データの競合が見つかりました', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'クラウドのデータを残す' }));
    await waitFor(() => expect(screen.getByText('クラウドの本')).toBeVisible());
    expect(screen.queryByText('ローカルの本')).not.toBeInTheDocument();
  }, 15000);
});
