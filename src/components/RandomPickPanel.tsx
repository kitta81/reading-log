import { useEffect, useState } from 'react';
import { Button, Group, Paper, Text } from '@mantine/core';
import { pickRandomWantBook } from '../domain/logic';
import type { Book } from '../domain/types';

interface RandomPickPanelProps {
  books: Book[];
  // テストで決定的に検証できるよう注入可能にする（既定は Math.random）
  random?: () => number;
}

// 「読みたい」本からランダムに1冊をおすすめ表示するパネル。
// 読みたい本がなければ表示しない。抽選結果は保存せず、表示中の本が
// 削除・状態変更で読みたいでなくなったら表示を消す
export function RandomPickPanel({ books, random = Math.random }: RandomPickPanelProps) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const wantCount = books.filter((b) => b.status === 'want').length;
  const picked = books.find((b) => b.id === pickedId && b.status === 'want') ?? null;
  // 表示中の本が読みたいでなくなったら抽選状態自体を消す（再び読みたいに戻っても
  // ボタンを押すまではおすすめとして再表示しないため）
  useEffect(() => {
    if (pickedId !== null && picked === null) setPickedId(null);
  }, [pickedId, picked]);
  if (wantCount === 0) return null;
  const pick = () => {
    const next = pickRandomWantBook(books, random, picked?.id);
    setPickedId(next?.id ?? null);
  };
  return (
    <Paper withBorder p="sm" radius="md" mb="sm" role="region" aria-label="ランダムおすすめ">
      <Group justify="space-between" wrap="wrap">
        <Text size="sm" aria-live="polite">
          {picked === null
            ? `「読みたい」状態の本が ${wantCount} 冊あります。次に読む1冊をランダムに選びます`
            : `おすすめ: 『${picked.title}』${picked.author !== '' ? ` / ${picked.author}` : ''}`}
        </Text>
        <Button size="sm" variant="light" onClick={pick}>
          {picked === null ? 'ランダムにおすすめ' : '別の本'}
        </Button>
      </Group>
    </Paper>
  );
}
