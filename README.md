# 読書記録

React + Vite + TypeScript で作ったシンプルな読書記録アプリ。読んだ本・読みたい本を、状態（読みたい／読書中／読了）・評価・読了日・感想メモと一緒に記録できます。データはブラウザの localStorage に保存され、再読み込み後も残ります。

公開先: https://kitta81.github.io/reading-log/

## 開発ルール
開発の進め方・規約は [AGENTS.md](AGENTS.md) にまとめています。作業前に必ず目を通してください。タスク別の手順書は [docs/skills/](docs/skills/) にあります。仕様は [docs/spec.md](docs/spec.md)、設計は [docs/design.md](docs/design.md) を参照してください。

## 開発
最初に依存関係をインストールしてください。

- `npm ci` — 依存関係のインストール（初回のみ）
- `npm run dev` — 開発サーバー
- `npm run typecheck` — 型チェック（tsc）
- `npm test` — テスト（Vitest + React Testing Library）
- `npm run test:coverage` — カバレッジ付きテスト
- `npm run build` — ビルド（`dist/` に出力）
- `npm run test:e2e` — E2Eテスト（Playwright、要ブラウザ）

## 機能
- 本の追加・編集・削除（削除は「元に戻す」で取り消し可能）
- 項目: タイトル、著者、状態（読みたい／読書中／読了）、評価（★1〜5、任意）、読了日（読了時）、一言感想メモ
- 書誌候補の検索（Google Books）と表紙表示（openBD 優先）: タイトル入力中に候補を表示し、選ぶとタイトル・著者・表紙が自動で入る。検索が使えない環境でも手入力で登録できる
- 検索（タイトル・著者・メモ）と、状態での絞り込み
- 統計パネル（状態別の冊数、今年の読了数）
- JSON エクスポート／インポート
- localStorage への自動保存、ダークモード、PWA（ホーム画面に追加可能）
- キーボードショートカット（`n`: 入力欄へ移動、`/`： 検索、`?`: 一覧表示）

## リリース
- バージョン管理と変更履歴（CHANGELOG）の生成には release-please を使用する
- コミットメッセージの先頭に `feat:`（新機能）、`fix:`（修正）などの種別を付けると、バージョン番号と変更履歴に反映される

## CI/CD
- PR 作成時：GitHub Actions（CI）が型チェック・Lint・カバレッジ付きテスト・ビルド・E2Eテストを実行し、カバレッジレポートをアーティファクトに保存
- main への push 時：GitHub Pages（GitHub Actions 方式）へ自動デプロイ
