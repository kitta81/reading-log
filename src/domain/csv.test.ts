import { describe, expect, it } from 'vitest';
import { finishedBookTitlesText, finishedBooksToCsv } from './csv';
import type { Book } from './types';

function book(partial: Partial<Book>): Book {
  return {
    id: 'id',
    title: 'タイトル',
    author: '著者',
    status: 'finished',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  };
}

describe('finishedBooksToCsv', () => {
  it('読了本だけを読了日の新しい順に、BOM付きCSVで出す', () => {
    const csv = finishedBooksToCsv([
      book({ title: '古い本', finishedDate: '2025-01-02', rating: 3 }),
      book({ title: '読みたい本', status: 'want' }),
      book({
        title: '新しい本',
        author: '著者B',
        finishedDate: '2026-03-04',
        rating: 5,
        memo: '良かった',
        isbn: '9784000000000',
      }),
      book({ title: '読書中の本', status: 'reading' }),
    ]);
    expect(csv).toBe(
      '\uFEFFタイトル,著者,読了日,評価,メモ,ISBN\r\n' +
        '新しい本,著者B,2026-03-04,5,良かった,9784000000000\r\n' +
        '古い本,著者,2025-01-02,3,,\r\n',
    );
  });

  it('読了日が無い読了本は末尾に置き、未設定項目は空欄にする', () => {
    const csv = finishedBooksToCsv([
      book({ title: '日付なし' }),
      book({ title: '日付あり', finishedDate: '2026-01-01' }),
    ]);
    const lines = csv.replace('\uFEFF', '').trimEnd().split('\r\n');
    expect(lines[1]).toBe('日付あり,著者,2026-01-01,,,');
    expect(lines[2]).toBe('日付なし,著者,,,,');
  });

  it('読了日が同じ本同士は登録日時の新しい順になる', () => {
    const csv = finishedBooksToCsv([
      book({
        title: '先に登録',
        finishedDate: '2026-01-01',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      book({
        title: '後に登録',
        finishedDate: '2026-01-01',
        createdAt: '2026-02-01T00:00:00.000Z',
      }),
      book({ title: '日付なし先', createdAt: '2026-01-01T00:00:00.000Z' }),
      book({ title: '日付なし後', createdAt: '2026-03-01T00:00:00.000Z' }),
    ]);
    const titles = csv
      .replace('\uFEFF', '')
      .trimEnd()
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(',')[0]);
    expect(titles).toEqual(['後に登録', '先に登録', '日付なし後', '日付なし先']);
  });

  it('カンマ・引用符・改行を含む値をエスケープする', () => {
    const csv = finishedBooksToCsv([
      book({ title: '本, その一', memo: '彼は"良い"\nと言った', finishedDate: '2026-01-01' }),
    ]);
    expect(csv).toContain('"本, その一",著者,2026-01-01,,"彼は""良い""\nと言った",');
  });

  it('読了本が無ければヘッダーだけを出す', () => {
    expect(finishedBooksToCsv([book({ status: 'want' })])).toBe(
      '\uFEFFタイトル,著者,読了日,評価,メモ,ISBN\r\n',
    );
    expect(finishedBooksToCsv([])).toBe('\uFEFFタイトル,著者,読了日,評価,メモ,ISBN\r\n');
  });
});

describe('finishedBookTitlesText', () => {
  it('読了本だけを1行1タイトルで、読了日の新しい順に出す', () => {
    const text = finishedBookTitlesText([
      book({ title: '古い本', finishedDate: '2025-01-02' }),
      book({ title: '読みたい本', status: 'want' }),
      book({ title: '新しい本', finishedDate: '2026-03-04' }),
      book({ title: '日付なし' }),
      book({ title: '読書中の本', status: 'reading' }),
    ]);
    expect(text).toBe('新しい本\n古い本\n日付なし');
  });

  it('読了日が同じ本同士は登録日時の新しい順になる', () => {
    const text = finishedBookTitlesText([
      book({ title: '先に登録', finishedDate: '2026-01-01', createdAt: '2026-01-01T00:00:00.000Z' }),
      book({ title: '後に登録', finishedDate: '2026-01-01', createdAt: '2026-02-01T00:00:00.000Z' }),
    ]);
    expect(text).toBe('後に登録\n先に登録');
  });

  it('読了本が無ければ空文字を出す', () => {
    expect(finishedBookTitlesText([book({ status: 'want' })])).toBe('');
    expect(finishedBookTitlesText([])).toBe('');
  });
});
