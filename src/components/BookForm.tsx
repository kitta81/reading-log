import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { Button, Collapse, Group, NativeSelect, Rating, Text, TextInput, Textarea } from '@mantine/core';
import type { BookStatus } from '../domain/types';
import { BOOK_STATUSES } from '../domain/types';
import type { BookFieldValues } from '../domain/logic';

export const EMPTY_BOOK_VALUES: BookFieldValues = {
  title: '',
  author: '',
  status: 'want',
  rating: 0,
  finishedDate: '',
  memo: '',
};

interface BookFormProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  initialValues?: BookFieldValues;
  submitLabel: string;
  // 保存できたら true を返す。追加成功時のクリアと入力欄への再フォーカスは BookForm 側で行う
  onSubmit: (values: BookFieldValues) => boolean;
  onCancel?: () => void;
}

// 本の追加・編集フォーム。詳細項目（著者・状態・評価・読了日・メモ）の折り畳みはこのコンポーネントの中で管理する
export function BookForm({
  inputRef,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: BookFormProps) {
  const initial = initialValues ?? EMPTY_BOOK_VALUES;
  const [title, setTitle] = useState(initial.title);
  const [author, setAuthor] = useState(initial.author);
  const [status, setStatus] = useState<BookStatus>(initial.status);
  const [rating, setRating] = useState(initial.rating);
  const [finishedDate, setFinishedDate] = useState(initial.finishedDate);
  const [memo, setMemo] = useState(initial.memo);
  const [titleError, setTitleError] = useState('');
  // 編集時は入力済みの詳細が見えるよう、最初から開いておく
  const [showDetails, setShowDetails] = useState(initialValues !== undefined);

  const hasDetails =
    author !== '' || status !== 'want' || rating > 0 || finishedDate !== '' || memo !== '';

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (title.trim() === '') {
      setTitleError('タイトルを入力してください');
      return;
    }
    setTitleError('');
    if (onSubmit({ title, author, status, rating, finishedDate, memo })) {
      if (initialValues === undefined) {
        setTitle('');
        setAuthor('');
        setStatus('want');
        setRating(0);
        setFinishedDate('');
        setMemo('');
        inputRef?.current?.focus();
      }
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Group align="flex-end" grow={false} wrap="wrap">
        <TextInput
          ref={inputRef}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError !== '') setTitleError('');
          }}
          placeholder="本のタイトルを入力"
          aria-label="タイトル"
          error={titleError !== '' ? titleError : undefined}
          size="md"
          style={{ flex: '1 1 160px' }}
        />
        <Button type="submit" w={{ base: '100%', sm: 'auto' }}>
          {submitLabel}
        </Button>
        {onCancel !== undefined && (
          <Button type="button" variant="default" onClick={onCancel} w={{ base: '100%', sm: 'auto' }}>
            キャンセル
          </Button>
        )}
      </Group>
      <Button
        type="button"
        variant="subtle"
        size="sm"
        mt="xs"
        onClick={() => setShowDetails((prev) => !prev)}
        aria-expanded={showDetails}
      >
        詳細設定 {showDetails ? '▴' : '▸'}
        {hasDetails && !showDetails ? '（入力あり）' : ''}
      </Button>
      <Collapse expanded={showDetails} transitionDuration={0}>
        <Group align="flex-end" grow={false} wrap="wrap" mt="xs">
          <TextInput
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="著者名"
            aria-label="著者"
            size="md"
            style={{ flex: '1 1 45%' }}
          />
          <NativeSelect
            value={status}
            onChange={(e) => setStatus(e.target.value as BookStatus)}
            data={BOOK_STATUSES.map((s) => ({ value: s.key, label: s.label }))}
            aria-label="状態"
            size="md"
            style={{ flex: '1 1 45%' }}
          />
        </Group>
        <Group align="center" gap="sm" mt="xs">
          <Text size="sm" component="span">
            評価
          </Text>
          <Rating value={rating} onChange={setRating} aria-label="評価" />
          {rating > 0 && (
            <Button
              type="button"
              variant="subtle"
              size="xs"
              onClick={() => setRating(0)}
              aria-label="評価をクリア"
            >
              クリア
            </Button>
          )}
        </Group>
        {status === 'finished' && (
          <TextInput
            type="date"
            value={finishedDate}
            onChange={(e) => setFinishedDate(e.target.value)}
            aria-label="読了日"
            size="md"
            mt="xs"
            style={{ maxWidth: 220 }}
          />
        )}
        <Textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="一言感想メモ"
          aria-label="感想メモ"
          size="md"
          mt="xs"
          minRows={2}
        />
      </Collapse>
    </form>
  );
}
