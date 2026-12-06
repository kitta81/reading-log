import { Paper, Stack, Text } from '@mantine/core';
import type { BookStats } from '../domain/types';

interface StatsPanelProps {
  stats: BookStats | undefined;
  year: number;
}

// 統計パネル。状態別の冊数と今年の読了数を表示する
export function StatsPanel({ stats, year }: StatsPanelProps) {
  if (stats === undefined) return null;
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
      </Stack>
    </Paper>
  );
}
