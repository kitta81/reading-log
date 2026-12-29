import { useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Group,
  NumberInput,
  Paper,
  Progress,
  Stack,
  Text,
} from '@mantine/core';
import {
  annualGoalProgress,
  formatRatingDistribution,
  formatStatusSummary,
  normalizeAnnualGoal,
} from '../domain/logic';
import type { BookStats } from '../domain/types';

interface StatsPanelProps {
  stats: BookStats | undefined;
  year: number;
  annualGoal: number | null;
  onAnnualGoalChange: (goal: number | null) => void;
}

// 棒グラフの最大の高さ（px）
const CHART_MAX_HEIGHT = 64;

// 統計パネル。状態別の冊数と登録著者数、今年の読了数、年間読了目標の進捗、月別読了数のグラフ、
// 読了ペース（月平均冊数）、読了本の平均評価と評価の中央値、読了本に評価が付いた割合と評価なし読了本の冊数、読了本の評価5の割合、読了本の評価4以上の割合、最も長いタイトルの本、読了本のタイトル平均文字数、著者名の平均文字数、読了月別の平均評価、読了日の曜日別冊数、読了日の範囲（最古・最新）と読了間隔の平均日数、評価別の冊数分布とそのコピー、著者別読了ランキング（上位5著者）、著者別の平均評価（上位5著者）、著者別の読了割合（上位5著者）を表示する
export function StatsPanel({ stats, year, annualGoal, onAnnualGoalChange }: StatsPanelProps) {
  // コピーの結果メッセージ。読了本タイトル一覧コピーと同じく3秒で消す。
  // どのボタンの結果か分かるよう source を持ち、同じ文言の連続クリックでも
  // タイマーを張り直せるよう、表示のたびに新しいオブジェクトにする
  const [copyMessage, setCopyMessage] = useState<{
    text: string;
    source: 'status' | 'rating';
  } | null>(null);
  useEffect(() => {
    if (copyMessage === null) return undefined;
    const timer = window.setTimeout(() => setCopyMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [copyMessage]);
  if (stats === undefined) return null;
  const handleCopyStatusSummary = async () => {
    try {
      await navigator.clipboard.writeText(formatStatusSummary(stats));
      setCopyMessage({ text: 'ステータス別冊数をコピーしました', source: 'status' });
    } catch {
      setCopyMessage({ text: 'コピーに失敗しました', source: 'status' });
    }
  };
  const handleCopyRatingDistribution = async () => {
    try {
      await navigator.clipboard.writeText(formatRatingDistribution(stats));
      setCopyMessage({ text: '評価分布をコピーしました', source: 'rating' });
    } catch {
      setCopyMessage({ text: 'コピーに失敗しました', source: 'rating' });
    }
  };
  const max = Math.max(...stats.monthlyFinished, 0);
  const summary = stats.monthlyFinished.map((count, i) => `${i + 1}月${count}冊`).join('、');
  const ratingRows = [5, 4, 3, 2, 1, 0].map((rating) => ({
    label: rating === 0 ? '未評価' : `★${rating}`,
    count: stats.byRating[rating] ?? 0,
  }));
  const ratingMax = Math.max(...ratingRows.map((row) => row.count), 0);
  const ratingSummary = ratingRows.map((row) => `${row.label}: ${row.count}冊`).join('、');
  const goalProgress = annualGoalProgress(stats.finishedThisYear, annualGoal);
  const topAuthors = stats.authorRanking.slice(0, 5);
  const authorMax = Math.max(...topAuthors.map((entry) => entry.count), 0);
  return (
    <Paper withBorder p="sm" radius="md" mb="sm" role="region" aria-label="統計情報">
      <Stack gap={4}>
        <Text size="sm">合計 {stats.total} 冊</Text>
        <Text size="sm">登録著者数: {stats.authorCount} 人</Text>
        <Text size="sm">
          {stats.averageAuthorNameLength === null
            ? '著者名の平均文字数: 著者が入力された本がありません'
            : `著者名の平均文字数: ${stats.averageAuthorNameLength.toFixed(1)}文字（登録著者 ${stats.authorCount} 人）`}
        </Text>
        <Text size="sm">
          読みたい {stats.byStatus.want} 冊 ・ 読書中 {stats.byStatus.reading} 冊 ・ 読了{' '}
          {stats.byStatus.finished} 冊
        </Text>
        <Group gap="xs" align="center">
          <Button variant="default" size="xs" onClick={() => void handleCopyStatusSummary()}>
            ステータス別冊数をコピー
          </Button>
          {copyMessage?.source === 'status' && (
            <Text size="sm" aria-live="polite">
              {copyMessage.text}
            </Text>
          )}
        </Group>
        <Text size="sm">
          {year}年の読了 {stats.finishedThisYear} 冊
        </Text>
        <Text size="sm">
          読了ペース: 月平均 {stats.monthlyAverageFinished.toFixed(1)} 冊（1月〜
          {stats.elapsedMonths}月）
        </Text>
        <Text size="sm">
          {stats.averageFinishedRating === null
            ? '読了本の平均評価: 評価済みの読了本がありません'
            : `読了本の平均評価: ★${stats.averageFinishedRating.toFixed(1)}（評価済み ${stats.ratedFinishedCount} 冊）`}
        </Text>
        <Text size="sm">
          {stats.medianFinishedRating === null
            ? '読了本の評価の中央値: 評価済みの読了本がありません'
            : `読了本の評価の中央値: ★${stats.medianFinishedRating.toFixed(1)}（評価済み ${stats.ratedFinishedCount} 冊）`}
        </Text>
        <Text size="sm">
          {stats.ratedFinishedRate === null
            ? '読了本に評価が付いた割合: 読了本がありません'
            : `読了本に評価が付いた割合: ${stats.ratedFinishedRate}%（評価済み ${stats.ratedFinishedCount} / 読了 ${stats.byStatus.finished} 冊）`}
        </Text>
        <Text size="sm">評価なしの読了本: {stats.unratedFinishedCount}冊</Text>
        <Text size="sm">
          {stats.fiveStarFinishedRate === null
            ? '読了本の評価5の割合: 評価済みの読了本がありません'
            : `読了本の評価5の割合: ${stats.fiveStarFinishedRate}%（評価5 ${stats.fiveStarFinishedCount} / 評価済み ${stats.ratedFinishedCount} 冊）`}
        </Text>
        <Text size="sm">
          {stats.highRatedFinishedRate === null
            ? '読了本の評価4以上の割合: 評価済みの読了本がありません'
            : `読了本の評価4以上の割合: ${stats.highRatedFinishedRate}%（評価4以上 ${stats.highRatedFinishedCount} / 評価済み ${stats.ratedFinishedCount} 冊）`}
        </Text>
        <Text size="sm">
          {stats.longestTitleBook === null
            ? '最も長いタイトルの本: 本がありません'
            : `最も長いタイトルの本: ${stats.longestTitleBook.title}（${stats.longestTitleBook.length}文字）`}
        </Text>
        <Text size="sm">
          {stats.averageFinishedTitleLength === null
            ? '読了本のタイトル平均文字数: 読了本がありません'
            : `読了本のタイトル平均文字数: ${stats.averageFinishedTitleLength.toFixed(1)}文字（読了 ${stats.byStatus.finished} 冊）`}
        </Text>
        <Box mt="xs">
          <Text size="sm" fw={600}>
            {year}年の読了月別の平均評価
          </Text>
          {stats.monthlyAverageRatings.every((entry) => entry === null) ? (
            <Text size="sm" c="dimmed">
              評価済みの読了本がありません
            </Text>
          ) : (
            <Stack gap={2}>
              {stats.monthlyAverageRatings.map((entry, i) =>
                entry === null ? null : (
                  <Text key={i} size="sm">
                    {i + 1}月 ★{entry.average.toFixed(1)}（{entry.count}冊）
                  </Text>
                ),
              )}
            </Stack>
          )}
        </Box>
        <Box mt="xs">
          <Text size="sm" fw={600}>
            読了日の曜日別冊数
          </Text>
          <Stack gap={2}>
            {['月', '火', '水', '木', '金', '土', '日'].map((label, i) => (
              <Text key={label} size="sm">
                {label}曜 {stats.finishedByWeekday[i]}冊
              </Text>
            ))}
          </Stack>
        </Box>
        <Text size="sm">
          {stats.oldestFinishedDate === null || stats.latestFinishedDate === null
            ? '読了日の範囲: 読了日が記録された読了本がありません'
            : `読了日の範囲: ${stats.oldestFinishedDate} 〜 ${stats.latestFinishedDate}`}
        </Text>
        <Text size="sm">
          {stats.averageFinishedIntervalDays === null
            ? '読了間隔の平均: 読了日が記録された読了本が2冊未満です'
            : `読了間隔の平均: ${stats.averageFinishedIntervalDays.toFixed(1)} 日（読了日が記録された ${stats.finishedDateCount} 冊）`}
        </Text>
        <Group align="flex-end" gap="sm" mt="xs">
          <NumberInput
            label={`${year}年の読了目標`}
            placeholder="未設定"
            value={annualGoal ?? ''}
            onChange={(value) => onAnnualGoalChange(normalizeAnnualGoal(value))}
            min={1}
            step={1}
            allowDecimal={false}
            w={180}
          />
          {goalProgress === null && (
            <Text size="sm" c="dimmed">
              目標を設定すると進捗バーが表示されます
            </Text>
          )}
        </Group>
        {goalProgress !== null && annualGoal !== null && (
          <Stack gap={4}>
            <Group gap="xs">
              <Text size="sm">
                {year}年の読了目標 {stats.finishedThisYear} / {annualGoal} 冊（
                {goalProgress.percent}%）
              </Text>
              {goalProgress.achieved && (
                <Badge color="green" variant="light">
                  目標達成
                </Badge>
              )}
            </Group>
            <Progress
              value={goalProgress.barValue}
              aria-label={`${year}年の読了目標の進捗`}
              size="lg"
              radius="xl"
            />
          </Stack>
        )}
        <Box
          role="img"
          aria-label={`${year}年の月別読了数: ${summary}`}
          mt="xs"
          style={{ overflowX: 'auto' }}
          tabIndex={0}
        >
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
        <Box role="img" aria-label={`評価別の冊数: ${ratingSummary}`} mt="xs">
          <Stack gap={2} aria-hidden="true">
            {ratingRows.map((row) => (
              <Group key={row.label} gap="xs" wrap="nowrap">
                <Text size="xs" w={40} ta="right">
                  {row.label}
                </Text>
                <Box style={{ flex: 1 }}>
                  <Box
                    w={ratingMax === 0 ? 2 : `${Math.max(1, (row.count / ratingMax) * 100)}%`}
                    h={12}
                    bg={
                      row.count > 0
                        ? 'var(--mantine-color-yellow-filled)'
                        : 'var(--mantine-color-gray-light)'
                    }
                    style={{ borderRadius: 2 }}
                  />
                </Box>
                <Text size="xs" w={48}>
                  {row.count} 冊
                </Text>
              </Group>
            ))}
          </Stack>
        </Box>
        <Group gap="xs" align="center" mt="xs">
          <Button variant="default" size="xs" onClick={() => void handleCopyRatingDistribution()}>
            評価分布をコピー
          </Button>
          {copyMessage?.source === 'rating' && (
            <Text size="sm" aria-live="polite">
              {copyMessage.text}
            </Text>
          )}
        </Group>
        <Box mt="xs">
          <Text size="sm" fw={600}>
            著者別読了ランキング
          </Text>
          {topAuthors.length === 0 ? (
            <Text size="sm" c="dimmed">
              読了した本がまだありません
            </Text>
          ) : (
            <ol role="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {topAuthors.map((entry, i) => (
                <li key={entry.author} role="listitem">
                  <Group gap="xs" wrap="nowrap">
                    <Text size="sm" style={{ flex: 1 }}>
                      {i + 1}位 {entry.author} {entry.count} 冊
                    </Text>
                    <Box w={80} aria-hidden="true">
                      <Box
                        w={authorMax === 0 ? 2 : `${Math.max(1, (entry.count / authorMax) * 100)}%`}
                        h={12}
                        bg="var(--mantine-color-green-filled)"
                        style={{ borderRadius: 2 }}
                      />
                    </Box>
                  </Group>
                </li>
              ))}
            </ol>
          )}
        </Box>
        <Box mt="xs">
          <Text size="sm" fw={600}>
            著者別の平均評価
          </Text>
          {stats.authorAverageRatings.length === 0 ? (
            <Text size="sm" c="dimmed">
              評価済みの読了本がありません
            </Text>
          ) : (
            <ol role="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {stats.authorAverageRatings.slice(0, 5).map((entry, i) => (
                <li key={entry.author} role="listitem">
                  <Text size="sm">
                    {i + 1}位 {entry.author} ★{entry.average.toFixed(1)}（{entry.count}冊）
                  </Text>
                </li>
              ))}
            </ol>
          )}
        </Box>
        <Box mt="xs">
          <Text size="sm" fw={600}>
            著者別の読了割合
          </Text>
          {stats.authorFinishedRates.length === 0 ? (
            <Text size="sm" c="dimmed">
              著者が入力された本がありません
            </Text>
          ) : (
            <ol role="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {stats.authorFinishedRates.slice(0, 5).map((entry, i) => (
                <li key={entry.author} role="listitem">
                  <Text size="sm">
                    {i + 1}位 {entry.author} {entry.rate}%（読了 {entry.finishedCount} / 全{' '}
                    {entry.totalCount} 冊）
                  </Text>
                </li>
              ))}
            </ol>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}
