import { describe, it, expect } from 'vitest';
import { buildShareText, SHARE_URL } from './share';
import type { Book } from './types';

const finishedBook: Book = {
  id: 'book-1',
  title: 'こころ',
  author: '夏目漱石',
  status: 'finished',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('buildShareText', () => {
  it('読了で評価がある場合は、評価を★と☆で5つ並べて付ける', () => {
    expect(buildShareText({ ...finishedBook, rating: 4 })).toBe(
      '『こころ』/ 夏目漱石 を読了 ★★★★☆ #読書記録',
    );
  });

  it('評価が5の場合は★が5つになる', () => {
    expect(buildShareText({ ...finishedBook, rating: 5 })).toBe(
      '『こころ』/ 夏目漱石 を読了 ★★★★★ #読書記録',
    );
  });

  it('評価が1の場合は★1つと☆4つになる', () => {
    expect(buildShareText({ ...finishedBook, rating: 1 })).toBe(
      '『こころ』/ 夏目漱石 を読了 ★☆☆☆☆ #読書記録',
    );
  });

  it('読了で評価が未設定の場合は★を付けない', () => {
    expect(buildShareText(finishedBook)).toBe('『こころ』/ 夏目漱石 を読了 #読書記録');
  });

  it('読書中は「を読書中」になる', () => {
    expect(buildShareText({ ...finishedBook, status: 'reading' })).toBe(
      '『こころ』/ 夏目漱石 を読書中 #読書記録',
    );
  });

  it('読みたいは「を読みたい」になる', () => {
    expect(buildShareText({ ...finishedBook, status: 'want' })).toBe(
      '『こころ』/ 夏目漱石 を読みたい #読書記録',
    );
  });

  it('著者が未入力の場合は著者部分を省く', () => {
    expect(buildShareText({ ...finishedBook, author: '', rating: 3 })).toBe(
      '『こころ』 を読了 ★★★☆☆ #読書記録',
    );
    expect(buildShareText({ ...finishedBook, author: '', status: 'reading' })).toBe(
      '『こころ』 を読書中 #読書記録',
    );
  });

  it('評価が範囲外の値でも★は0〜5個の範囲に収まる', () => {
    expect(buildShareText({ ...finishedBook, rating: 7 })).toBe(
      '『こころ』/ 夏目漱石 を読了 ★★★★★ #読書記録',
    );
    expect(buildShareText({ ...finishedBook, rating: 0 })).toBe(
      '『こころ』/ 夏目漱石 を読了 ☆☆☆☆☆ #読書記録',
    );
  });
});

describe('SHARE_URL', () => {
  it('アプリの公開 URL である', () => {
    expect(SHARE_URL).toBe('https://kitta81.github.io/reading-log/');
  });
});
