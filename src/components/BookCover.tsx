import { useState } from 'react';
import { Box, Image, Text } from '@mantine/core';

interface BookCoverProps {
  title: string;
  coverUrl?: string;
}

// 本の表紙。画像の読み込みに失敗した場合はプレースホルダへフォールバックする
export function BookCover({ title, coverUrl }: BookCoverProps) {
  const [failed, setFailed] = useState(false);
  const [prevUrl, setPrevUrl] = useState(coverUrl);

  // 表紙 URL が変われば、前の URL での失敗を引きずらない
  // （レンダー中に state を調整する React の公式パターン。effect 内の同期 setState は Lint で禁止されている）
  if (coverUrl !== prevUrl) {
    setPrevUrl(coverUrl);
    setFailed(false);
  }

  if (!coverUrl || failed) {
    return (
      <Box
        role="img"
        aria-label={failed ? '表紙を表示できません' : '表紙なし'}
        w={44}
        h={62}
        bg="gray.1"
        style={{
          flexShrink: 0,
          borderRadius: 4,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderLeft: '3px solid var(--mantine-color-gray-4)',
        }}
      >
        <Text size="lg" c="dimmed" fw={600}>
          {[...title][0] ?? ''}
        </Text>
      </Box>
    );
  }

  return (
    <Image
      src={coverUrl}
      alt={`${title} の表紙`}
      w={44}
      h={62}
      fit="contain"
      radius="sm"
      style={{ flexShrink: 0 }}
      onError={() => setFailed(true)}
    />
  );
}
