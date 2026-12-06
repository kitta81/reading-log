import { useEffect, useRef, useState } from 'react';
import {
  ActionIcon,
  Button,
  Container,
  Group,
  MantineProvider,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import type { Theme } from './domain/types';
import { computeBookStats, filterBooks, todayString } from './domain/logic';
import { THEME_KEY, loadTheme } from './domain/storage';
import { useAuth } from './hooks/useAuth';
import { useBooks } from './hooks/useBooks';
import { useViewSettings } from './hooks/useViewSettings';
import { AuthButton } from './components/AuthButton';
import { BookForm } from './components/BookForm';
import { BookList } from './components/BookList';
import { StatsPanel } from './components/StatsPanel';
import { Toolbar } from './components/Toolbar';

export default function App() {
  const { books, undoSnapshot, importError, addBook, updateBook, deleteBook, exportBooks, importBooks, undoDelete } =
    useBooks();
  const view = useViewSettings();
  const auth = useAuth();
  const { statusFilter, query, searchOpen, setSearchOpen, showStats } = view;
  // App に残す画面側の状態は、全体にまたがるもの（テーマ、ショートカット一覧の開閉）と、
  // キーボードショートカットの抑止に使うフラグだけ。フラグは子コンポーネントから通知を受ける
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [bookEditing, setBookEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // キーボードショートカット: 入力欄にフォーカスがある間は発火しない
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (bookEditing) return;
      if (e.key === 'n') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        // 検索欄は普段折り畳まれているため、開いてからフォーカスする
        setSearchOpen(true);
        searchRef.current?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [bookEditing, setSearchOpen]);

  // 検索欄が開いたらフォーカスを移す（アイコンから開いた場合もショートカットと同じ挙動にする）
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // テーマの保存に失敗しても表示は切り替える
    }
  }, [theme]);

  const year = Number(todayString().slice(0, 4));
  // 統計はパネル表示中のみ計算する
  const stats = showStats ? computeBookStats(books, year) : undefined;
  const visibleBooks = filterBooks(books, { status: statusFilter, query });

  return (
    <MantineProvider forceColorScheme={theme}>
      <Container component="main" size="sm" py={{ base: 'md', sm: 'xl' }}>
        <Group justify="space-between" mb="lg">
          <Title order={1}>読書記録</Title>
          <Group gap="xs">
            {auth.configured && (
              <AuthButton
                user={auth.user}
                loading={auth.loading}
                onSignIn={() => void auth.signIn()}
                onSignOut={() => void auth.signOut()}
              />
            )}
            <ActionIcon
              variant="default"
              size="lg"
              onClick={() => setShowShortcuts((prev) => !prev)}
              aria-label="キーボードショートカットを表示"
              aria-expanded={showShortcuts}
            >
              ⌨️
            </ActionIcon>
            <ActionIcon
              variant="default"
              size="lg"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </ActionIcon>
          </Group>
        </Group>
        {showShortcuts && (
          <Paper
            withBorder
            p="sm"
            radius="md"
            mb="md"
            role="region"
            aria-label="キーボードショートカット一覧"
          >
            <Stack gap={4}>
              <Text size="sm">
                <b>n</b>：タイトルの入力欄へ移動
              </Text>
              <Text size="sm">
                <b>/</b>：検索欄へ移動
              </Text>
              <Text size="sm">
                <b>?</b>：この一覧を表示・非表示
              </Text>
              <Text size="sm" c="dimmed">
                入力欄にフォーカスがある間は発火しません
              </Text>
            </Stack>
          </Paper>
        )}
        <BookForm inputRef={inputRef} submitLabel="追加" onSubmit={addBook} />
        <Toolbar
          totalCount={books.length}
          visibleCount={visibleBooks.length}
          view={view}
          searchRef={searchRef}
          onExport={exportBooks}
          onImportFile={importBooks}
          importError={importError}
        />
        <StatsPanel stats={stats} year={year} />
        {undoSnapshot !== null && (
          <Paper withBorder p="xs" radius="md" mb="md" role="alert">
            <Group justify="space-between">
              <Text size="sm">
                {undoSnapshot.action === 'import' ? 'インポートしました' : '削除しました'}
              </Text>
              <Button size="sm" variant="light" onClick={undoDelete}>
                元に戻す
              </Button>
            </Group>
          </Paper>
        )}
        <BookList
          books={visibleBooks}
          totalCount={books.length}
          onEditingChange={setBookEditing}
          onUpdateBook={updateBook}
          onDeleteBook={deleteBook}
        />
      </Container>
    </MantineProvider>
  );
}
