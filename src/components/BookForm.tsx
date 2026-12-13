import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import {
  Box,
  Button,
  Collapse,
  Group,
  Image,
  NativeSelect,
  Paper,
  Rating,
  Stack,
  Text,
  TextInput,
  Textarea,
  UnstyledButton,
} from '@mantine/core';
import type { BookStatus } from '../domain/types';
import { BOOK_STATUSES } from '../domain/types';
import type { BookFieldValues } from '../domain/logic';
import { useBookSearch } from '../hooks/useBookSearch';
import type { BookCandidate } from '../lib/googleBooks';

export const EMPTY_BOOK_VALUES: BookFieldValues = {
  title: '',
  author: '',
  status: 'want',
  rating: 0,
  finishedDate: '',
  progress: '',
  memo: '',
  isbn: '',
  coverUrl: '',
};

interface BookFormProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  initialValues?: BookFieldValues;
  submitLabel: string;
  // 保存できたら true を返す。追加成功時のクリアと入力欄への再フォーカスは BookForm 側で行う
  onSubmit: (values: BookFieldValues) => boolean;
  onCancel?: () => void;
}

// 本の追加・編集フォーム。詳細項目（著者・状態・評価・読了日・進捗メモ・感想メモ）の折り畳みはこのコンポーネントの中で管理する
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
  const [progress, setProgress] = useState(initial.progress);
  const [memo, setMemo] = useState(initial.memo);
  // 候補検索で得た書誌情報。手入力欄はなく、候補を選んだときだけ入る
  const [isbn, setIsbn] = useState(initial.isbn ?? '');
  const [coverUrl, setCoverUrl] = useState(initial.coverUrl ?? '');
  // 最後に候補から選んだときのタイトル。タイトルがこれと一致する間は候補を再表示しない。
  // 編集フォームでは初期タイトルを入れておき、書き換えるまでは候補を出さない
  const [selectedTitle, setSelectedTitle] = useState<string | null>(
    initialValues !== undefined ? initialValues.title : null,
  );
  const [titleError, setTitleError] = useState('');
  // 編集時は入力済みの詳細が見えるよう、最初から開いておく
  const [showDetails, setShowDetails] = useState(initialValues !== undefined);

  const { candidates, isSearching } = useBookSearch(title);
  const showCandidates = title !== selectedTitle && candidates.length > 0;

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (titleError !== '') setTitleError('');
    // 候補で選んだ本とタイトルが食い違ったら、紐付いていた書誌情報は破棄する
    if (value !== selectedTitle) {
      setIsbn('');
      setCoverUrl('');
    }
  };

  const handleSelectCandidate = (candidate: BookCandidate) => {
    setTitle(candidate.title);
    setAuthor(candidate.author);
    setIsbn(candidate.isbn ?? '');
    setCoverUrl(candidate.coverUrl ?? '');
    setSelectedTitle(candidate.title);
    if (titleError !== '') setTitleError('');
  };

  const hasDetails =
    author !== '' ||
    status !== 'want' ||
    rating > 0 ||
    finishedDate !== '' ||
    progress !== '' ||
    memo !== '';

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (title.trim() === '') {
      setTitleError('タイトルを入力してください');
      return;
    }
    setTitleError('');
    if (onSubmit({ title, author, status, rating, finishedDate, progress, memo, isbn, coverUrl })) {
      if (initialValues === undefined) {
        setTitle('');
        setAuthor('');
        setStatus('want');
        setRating(0);
        setFinishedDate('');
        setProgress('');
        setMemo('');
        setIsbn('');
        setCoverUrl('');
        setSelectedTitle(null);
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
          onChange={(e) => handleTitleChange(e.target.value)}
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
          <Button
            type="button"
            variant="default"
            onClick={onCancel}
            w={{ base: '100%', sm: 'auto' }}
          >
            キャンセル
          </Button>
        )}
      </Group>
      {title !== selectedTitle && isSearching && candidates.length === 0 && (
        <Text size="xs" c="dimmed" mt="xs" role="status" aria-live="polite">
          本を検索中…
        </Text>
      )}
      {showCandidates && (
        <Paper withBorder radius="md" mt="xs" p={4} role="region" aria-label="本の候補">
          <Stack gap={0}>
            {candidates.map((candidate, index) => (
              <UnstyledButton
                key={candidate.id !== '' ? candidate.id : `${candidate.title}-${index}`}
                type="button"
                onClick={() => handleSelectCandidate(candidate)}
                style={{ width: '100%', padding: 6, borderRadius: 8 }}
              >
                <Group gap="sm" wrap="nowrap" align="center">
                  {candidate.coverUrl !== undefined ? (
                    <Image
                      src={candidate.coverUrl}
                      alt={`${candidate.title} の表紙`}
                      w={32}
                      h={46}
                      fit="contain"
                    />
                  ) : (
                    <Box w={32} h={46} bg="gray.1" style={{ flexShrink: 0 }} />
                  )}
                  <Stack gap={0} style={{ minWidth: 0 }}>
                    <Text size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>
                      {candidate.title}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {[candidate.author, candidate.year]
                        .filter((v) => v !== undefined && v !== '')
                        .join(' / ')}
                    </Text>
                  </Stack>
                </Group>
              </UnstyledButton>
            ))}
          </Stack>
        </Paper>
      )}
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
        {status === 'reading' && (
          <TextInput
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
            placeholder="例: 120ページまで／第3章／45%"
            aria-label="進捗メモ"
            size="md"
            mt="xs"
            style={{ maxWidth: 320 }}
          />
        )}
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
