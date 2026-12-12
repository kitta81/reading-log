import { Box, Group, Paper, Stack, Text } from '@mantine/core';
import type { BookStats } from '../domain/types';

interface StatsPanelProps {
  stats: BookStats | undefined;
  year: number;
}

// 棒グラフの最大の高さ（px）
const CHART_MAX_HEIGHT = 64;

// 統計パネル。状態別の冊数と今年の読了数、月別読了数のグラフを表示する
export function StatsPanel({ stats, year }: StatsPanelProps) {
  if (stats === undefined) return null;
  const max = Math.max(...stats.monthlyFinished, 0);
  const summary = stats.monthlyFinished.map((count, i) => `${i + 1}月${count}冊`).join('、');
  return (
    <Paper withBorder p="sm" radius="md" mb="sm" role="region" aria-label="統計情報">
      <Stack gap={4}>
        <Text size="sm">合計 {stats.total} 冊</Text>
        <Text size="sm">
          読みたい {stats.byStatus.want} 冊 ・ 読書中 {stats.byStatus.reading} 冊 ・ 読了{' '}
          {stats.byStatus.finished} 冊
        </Text>
        <Text size="sm">
          {year}年の読了 {stats.finishedThisYear} 冊
        </Text>
        <Box role="img" aria-label={`${year}年の月別読了数: ${summary}`} mt="xs" style={{ overflowX: 'auto' }} tabIndex={0}>
          <Group gap={4} align="flex-end" wrap="nowrap" aria-hidden="true">
            {stats.monthlyFinished.map((count, i) => (
              <Stack key={i} gap={2} align="center" style={{ flex: 1, minWidth: 24 }}>
                <Text size="xs">{count}</Text>
                <Box
                  w="100%"
                  h={max === 0 ? 2 : Math.max(2, Math.round((count / max) * CHART_MAX_HEIGHT))}
                  bg={
                    count > 0
                      ? 'var(--mantine-color-blue-filled)'
                      : 'var(--mantine-color-gray-light)'
                  }
                  style={{ borderRadius: 2 }}
                />
                <Text size="xs" c="dimmed">
                  {i + 1}月
                </Text>
              </Stack>
            ))}
          </Group>
        </Box>
      </Stack>
    </Paper>
  );
}
