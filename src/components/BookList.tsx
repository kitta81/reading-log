import { useEffect, useState } from 'react';
import { Badge, Box, Button, Group, Image, Paper, Rating, Stack, Text } from '@mantine/core';
import type { Book } from '../domain/types';
import { STATUS_COLORS, statusLabel } from '../domain/types';
import type { BookFieldValues } from '../domain/logic';
import { BookForm } from './BookForm';

interface BookListProps {
  books: Book[];
  // 絞り込み前の総数。空状態の文言の出し分けに使う
  totalCount: number;
  onEditingChange: (editing: boolean) => void;
  onUpdateBook: (id: string, values: BookFieldValues) => void;
  onDeleteBook: (id: string) => void;
}

// 本の一覧。編集は行内でフォームに切り替えて行う
export function BookList({
  books,
  totalCount,
  onEditingChange,
  onUpdateBook,
  onDeleteBook,
}: BookListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    onEditingChange(editingId !== null);
  }, [editingId, onEditingChange]);

  if (totalCount === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        本が登録されていません。上のフォームから追加してください。
      </Text>
    );
  }
  if (books.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        条件に合う本がありません。
      </Text>
    );
  }

  return (
    <Stack gap="sm">
      {books.map((book) =>
        editingId === book.id ? (
          <Paper key={book.id} withBorder p="sm" radius="md">
            <BookForm
              initialValues={{
                title: book.title,
                author: book.author,
                status: book.status,
                rating: book.rating ?? 0,
                finishedDate: book.finishedDate ?? '',
                memo: book.memo ?? '',
                isbn: book.isbn ?? '',
                coverUrl: book.coverUrl ?? '',
              }}
              submitLabel="保存"
              onSubmit={(values) => {
                onUpdateBook(book.id, values);
                setEditingId(null);
                return true;
              }}
              onCancel={() => setEditingId(null)}
            />
          </Paper>
        ) : (
          <Paper key={book.id} withBorder p="sm" radius="md">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              {book.coverUrl !== undefined ? (
                <Image
                  src={book.coverUrl}
                  alt={`${book.title} の表紙`}
                  w={44}
                  h={62}
                  fit="contain"
                  radius="sm"
                  style={{ flexShrink: 0 }}
                />
              ) : (
                <Box
                  role="img"
                  aria-label="表紙なし"
                  w={44}
                  h={62}
                  bg="gray.1"
                  style={{
                    flexShrink: 0,
                    borderRadius: 4,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text size="lg" c="dimmed" fw={600}>
                    {book.title.charAt(0)}
                  </Text>
                </Box>
              )}
              <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
                <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                  {book.title}
                </Text>
                {book.author !== '' && (
                  <Text size="sm" c="dimmed">
                    {book.author}
                  </Text>
                )}
                <Group gap="xs" align="center">
                  <Badge color={STATUS_COLORS[book.status]} variant="light">
                    {statusLabel(book.status)}
                  </Badge>
                  {book.rating !== undefined && <Rating value={book.rating} readOnly size="xs" />}
                  {book.finishedDate !== undefined && (
                    <Text size="xs" c="dimmed">
                      読了日: {book.finishedDate}
                    </Text>
                  )}
                </Group>
                {book.memo !== undefined && (
                  <Text size="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {book.memo}
                  </Text>
                )}
              </Stack>
              <Group gap="xs" wrap="nowrap">
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => setEditingId(book.id)}
                  aria-label={`${book.title} を編集`}
                >
                  編集
                </Button>
                <Button
                  size="xs"
                  variant="light"
                  color="red"
                  onClick={() => onDeleteBook(book.id)}
                  aria-label={`${book.title} を削除`}
                >
                  削除
                </Button>
              </Group>
            </Group>
          </Paper>
        ),
      )}
    </Stack>
  );
}
