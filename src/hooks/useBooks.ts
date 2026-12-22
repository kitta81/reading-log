import { useEffect, useRef, useState } from 'react';
import type { Book, StorageData } from '../domain/types';
import type { BookFieldValues } from '../domain/logic';
import { buildBookFields } from '../domain/logic';
import { finishedBookTitlesText, finishedBooksToCsv } from '../domain/csv';
import { loadStorageData, parseStorageJson, saveBooks, serializeBooks } from '../domain/storage';

export type { BookFieldValues };
// フォームから受け取る入力値の別名（コンポーネント側の呼び名）
export type BookFormValues = BookFieldValues;

export interface UndoSnapshot {
  books: Book[];
  action: 'delete' | 'import';
}

// 本の状態管理。読み込み・保存（localStorage）・Undo もここに閉じる
export function useBooks() {
  const [storageData] = useState(loadStorageData);
  const [books, setBooks] = useState<Book[]>(storageData.books);
  // Undo 用のスナップショット。インポートも対象になるため、本の一覧をそのまま保持する
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  // データ全体の最終更新日時。将来のクラウド同期の競合解決（last-write-wins）に使う
  const [dataUpdatedAt, setDataUpdatedAt] = useState<string | null>(storageData.updatedAt);

  useEffect(() => {
    if (undoSnapshot === null) return;
    const timer = setTimeout(() => setUndoSnapshot(null), 5000);
    return () => clearTimeout(timer);
  }, [undoSnapshot]);

  const isFirstRender = useRef(true);
  // インポート等で「保存時に使う更新日時」が指定された場合に保持する。次の保存で優先して使う
  const pendingUpdatedAt = useRef<string | null>(null);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const updatedAt = pendingUpdatedAt.current ?? new Date().toISOString();
    pendingUpdatedAt.current = null;
    try {
      saveBooks(books, updatedAt);
      // 保存した日時と state を一致させる（外部システムである localStorage の鏡像として保持する）
      setDataUpdatedAt(updatedAt);
    } catch {
      // 保存に失敗してもアプリは動き続ける（容量超過など）
    }
  }, [books]);

  // 追加できたら true を返す（呼び出し側でフォームをクリアするため）
  const addBook = (values: BookFieldValues): boolean => {
    const fields = buildBookFields(values);
    if (fields.title === '') return false;
    setUndoSnapshot(null);
    setBooks((prev) => [...prev, { ...fields, id: crypto.randomUUID(), createdAt: new Date().toISOString() }]);
    return true;
  };

  const updateBook = (id: string, values: BookFieldValues) => {
    const fields = buildBookFields(values);
    if (fields.title === '') return;
    setUndoSnapshot(null);
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, ...fields } : b)));
  };

  const deleteBook = (id: string) => {
    setUndoSnapshot({ books, action: 'delete' });
    setBooks((prev) => prev.filter((b) => b.id !== id));
  };

  const downloadFile = (content: string, type: string, filename: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    // DOM に追加しないとダウンロードが始まらないブラウザがあるため一時的に追加する
    document.body.appendChild(a);
    a.click();
    a.remove();
    // ダウンロード開始前に解放されないよう、少し遅らせて解放する
    setTimeout(() => URL.revokeObjectURL(url), 100);
  };

  const exportBooks = () => {
    downloadFile(serializeBooks(books), 'application/json', 'reading-log-books.json');
  };

  const exportFinishedCsv = () => {
    downloadFile(finishedBooksToCsv(books), 'text/csv', 'reading-log-finished.csv');
  };

  // 読了本タイトル一覧をクリップボードへコピーする。読了本が無ければコピーしない
  const copyFinishedTitles = async (): Promise<'copied' | 'empty' | 'failed'> => {
    const text = finishedBookTitlesText(books);
    if (text === '') return 'empty';
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  };

  const importBooks = async (file: File | null) => {
    if (!file) return;
    try {
      const imported = parseStorageJson(await file.text());
      if (imported === null) {
        setImportError('ファイルの形式が正しくありません');
        return;
      }
      setImportError(null);
      setUndoSnapshot({ books, action: 'import' });
      // インポート元の更新日時を引き継ぐ。なければ次の保存で現在時刻が付く
      pendingUpdatedAt.current = imported.updatedAt;
      setBooks(imported.books);
    } catch {
      // ファイルの読み込み自体に失敗した場合も、形式エラーとして扱う
      setImportError('ファイルの形式が正しくありません');
    }
  };

  const undoDelete = () => {
    if (undoSnapshot === null) return;
    setBooks(undoSnapshot.books);
    setUndoSnapshot(null);
  };

  // クラウドから取り込んだデータでローカルを置き換える（同期用）。
  // 更新日時も引き継ぎ、次の保存で同じ日時が刻まれる。
  // 配列はコピーして渡す（同じ参照だと React が変更なしと判断し、保存 effect が走らないため）
  const adoptData = (data: StorageData) => {
    setUndoSnapshot(null);
    pendingUpdatedAt.current = data.updatedAt;
    setBooks([...data.books]);
  };

  // ログアウト時にアカウントのデータを端末に残さず、ゲスト状態に戻す（同期用）。
  // 空になった一覧は保存 effect が空データとして書き戻す
  const resetToGuest = () => {
    setUndoSnapshot(null);
    setImportError(null);
    pendingUpdatedAt.current = null;
    setBooks([]);
  };

  return {
    books,
    dataUpdatedAt,
    undoSnapshot,
    importError,
    addBook,
    updateBook,
    deleteBook,
    exportBooks,
    exportFinishedCsv,
    copyFinishedTitles,
    importBooks,
    undoDelete,
    adoptData,
    resetToGuest,
  };
}
