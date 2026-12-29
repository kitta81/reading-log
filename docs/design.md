# 読書記録アプリ 設計書

この文書は、読書記録アプリの設計・構成の「正」である。機能の振る舞いについては [spec.md](spec.md)、開発のルールと手順については [AGENTS.md](../AGENTS.md) と [docs/skills/](skills/) を参照。

このリポジトリは、TODOアプリ（kitta81/todo-app）をテンプレートとして生成した。土台の構成（開発ハーネス、CI/CD、計測・監視の仕組み）はテンプレートから引き継ぎ、ドメインをタスクから本へ置き換えている。

## 1. 全体構成

- シングルページアプリケーション（SPA）。ビルド成果物は静的ファイルのみで、GitHub Pages（`/reading-log/`）から配信される
- 技術構成: React 19 + Vite 6 + TypeScript（strict）。UI ライブラリは Mantine v9 で、独自 CSS は持たない方針
- データはブラウザの localStorage を正とし、ログイン時は Supabase へ同期する（[7. バックエンド](#7-バックエンド) 参照）。同期の実装は済んでいるが、サーバー側の適用（マイグレーション・Data API 公開・リダイレクト URL 許可・リポジトリ変数の設定）が終わるまではログイン機能は無効のままである。外部サービスとの通信は、書誌候補の検索（Google Books / openBD。[10. 書誌検索 API](#10-書誌検索-api) 参照）のみで、これは任意機能であり失敗しても本体の動作には影響しない

## 2. 主要モジュールと責務

アプリ本体は責務ごとにモジュール分割されている。

| ファイル                                | 主な要素                                                                                                                                                                                                                       | 責務                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/domain/types.ts`                   | `Book` / `BookStatus` / `BookSort` / `BOOK_SORTS` / `BookStorage` / `statusLabel` など                                                                                                                                         | 保存データと画面で扱うデータの形の定義、表示用の定数（状態のラベル・色、並び替えの選択肢）                                                                                                                                                                                                                                                                                                                   |
| `src/domain/storage.ts`                 | `parseStorageJson` / `parseBooksJson` / `loadStorageData` / `saveBooks` / `serializeBooks` / `loadTheme` / `loadAnnualGoal` / `saveAnnualGoal`                                                                                 | 外部データの検証（型ガード）、localStorage との読み書き、スキーマの検証、エクスポート形式への変換、テーマと年間読了目標の保存                                                                                                                                                                                                                                                                                |
| `src/domain/logic.ts`                   | `buildBookFields` / `filterBooks` / `finishedYears` / `matchesQuery` / `computeBookStats` / `formatStatusSummary` / `formatRatingDistribution` / `annualGoalProgress` / `normalizeAnnualGoal` / `pickRandomWantBook` / `todayString` / `readingElapsedDays` | フォーム入力の保存形式への正規化（読了日・進捗メモの保持ルールを含む）、絞り込みと並び順、検索の一致判定、統計集計、ステータス別冊数サマリーのテキスト化、年間読了目標の進捗計算と入力正規化、読みたい本からのランダム抽選（乱数は注入可能）、読書中の本の登録日からの経過日数                                                                                                                               |
| `src/domain/csv.ts`                     | `finishedBooksToCsv` / `finishedBookTitlesText`                                                                                                                                                                                | 読了本のCSV生成（対象の絞り込み・読了日降順・CSVエスケープ・UTF-8 BOM/CRLF）と、同じ並びのタイトル一覧テキスト生成。純粋関数                                                                                                                                                                                                                                                                                 |
| `src/lib/googleBooks.ts`                | `searchGoogleBooks` / `parseGoogleBooksResponse` / `BookCandidate`                                                                                                                                                             | Google Books API のクライアント。タイトル検索と、レスポンスの候補形式への正規化（純粋関数）。API キーは環境変数で任意指定                                                                                                                                                                                                                                                                                    |
| `src/lib/openBd.ts`                     | `fetchOpenBdCovers` / `parseOpenBdResponse` / `applyOpenBdCovers`                                                                                                                                                              | openBD のクライアント。ISBN 群から表紙 URL を取得（複数 ISBN を1リクエストに集約）し、候補へマージする。失敗しても例外を投げない                                                                                                                                                                                                                                                                             |
| `src/hooks/useBookSearch.ts`            | `useBookSearch`                                                                                                                                                                                                                | タイトル文字列に対する候補検索の状態管理。300ms のデバウンス、古い検索結果の破棄（クエリとの一致で判定）、openBD 表紙の差し替えまでを担う                                                                                                                                                                                                                                                                    |
| `src/domain/sync.ts`                    | `resolveInitialSync` / `isPristine` / `RemoteSnapshot` / `InitialSyncDecision`                                                                                                                                                 | 初回ログイン時の同期方針の判定（last-write-wins、比較できない場合は競合に回す純粋関数）                                                                                                                                                                                                                                                                                                                      |
| `src/hooks/useCloudSync.ts`             | `useCloudSync`                                                                                                                                                                                                                 | ログイン時のクラウド同期。初回同期と、変更のデバウンス保存、競合の保持と解決を担う                                                                                                                                                                                                                                                                                                                           |
| `src/components/SyncConflictDialog.tsx` | `SyncConflictDialog`                                                                                                                                                                                                           | 同期の競合時にどちらを残すか選ぶ確認ダイアログ                                                                                                                                                                                                                                                                                                                                                               |
| `src/lib/supabase.ts`                   | `isSupabaseConfigured` / `loadSupabaseClient`                                                                                                                                                                                  | Supabase への接続基盤。環境変数による有効化、supabase-js の動的 import、アプリ向けの最小インターフェース（`SupabaseClientLike`）への変換。保存ペイロードの型は `BookStorage`。保存先は専用テーブル `reading_log_user_data`                                                                                                                                                                                   |
| `src/lib/sentry.ts`                     | `isSentryConfigured` / `buildSentryOptions` / `initSentry`                                                                                                                                                                     | Sentry への接続基盤。環境変数（DSN）による有効化、@sentry/react の動的 import と初期化（[8. エラー監視](#8-エラー監視sentry未接続) 参照）。現時点では未接続                                                                                                                                                                                                                                                  |
| `src/hooks/useBooks.ts`                 | `useBooks`                                                                                                                                                                                                                     | 本の一覧・Undo スナップショット・インポート通知の状態管理、localStorage への保存、本への操作（追加・編集・削除・インポート/JSON・CSVエクスポート。ダウンロード処理は共通化）                                                                                                                                                                                                                                 |
| `src/hooks/useAuth.ts`                  | `useAuth`                                                                                                                                                                                                                      | 認証状態（ユーザー・読み込み中）の管理と、サインイン/アウトの委譲。未設定時は無効                                                                                                                                                                                                                                                                                                                            |
| `src/components/AuthButton.tsx`         | `AuthButton`                                                                                                                                                                                                                   | ヘッダーのログイン/ログアウト部品。表示の出し分けだけを担う。接続情報が未設定の場合は App 側で描画しない                                                                                                                                                                                                                                                                                                     |
| `src/hooks/useViewSettings.ts`          | `useViewSettings`                                                                                                                                                                                                              | 表示設定（状態フィルタ・読了年フィルタ・★4以上フィルタ・検索クエリ・並び替え・検索欄の開閉・統計表示）の状態管理。Toolbar と表示計算の両方から使うためフックに束ねる                                                                                                                                                                                                                                         |
| `src/components/BookForm.tsx`           | `BookForm`                                                                                                                                                                                                                     | 本の追加・編集フォーム（共用）。入力値と詳細項目の折り畳みを内部状態として持ち、保存はコールバック（`onSubmit`）で親へ渡す。戻り値が真なら入力を初期化する。タイトル入力に連動する書誌候補の表示と、候補選択による自動入力（タイトル・著者・ISBN・表紙）も担う                                                                                                                                               |
| `src/components/Toolbar.tsx`            | `Toolbar`                                                                                                                                                                                                                      | 総冊数、状態フィルタ・読了年フィルタ・★4以上フィルタ（スイッチ）・並び替え・検索・統計表示切替、エクスポート（JSON／読了本CSV）・読了本タイトル一覧コピー/インポート。読了年の選択肢（データに存在する年）は App が `finishedYears` で全データから作って渡し、「すべて」は Toolbar 側で足す。表示設定は `useViewSettings` から受け取り、インポート用ファイル入力の ref は内部で管理する                      |
| `src/components/StatsPanel.tsx`         | `StatsPanel`                                                                                                                                                                                                                   | 統計パネル（状態別の冊数とそのコピー、登録著者数、著者名の平均文字数、今年の読了数、読了ペース（月平均冊数）、読了本の平均評価と評価の中央値、読了本に評価が付いた割合と評価なし読了本の冊数、読了本の評価5の割合、読了本の評価4以上の割合、最も長いタイトルの本、今年の読了月別の平均評価、読了日の曜日別冊数、読了日の範囲（最古・最新）と読了間隔の平均日数、年間読了目標の入力と進捗バー、月別読了数の棒グラフ、評価別の冊数分布とそのコピー、著者別読了ランキング、著者別の平均評価、著者別の読了割合） |
| `src/components/RandomPickPanel.tsx`    | `RandomPickPanel`                                                                                                                                                                                                              | 読みたい本からランダムに1冊をおすすめ表示するパネル。抽選は `pickRandomWantBook` に委譲し、結果は保存しない。読みたい本がなければ描画しない                                                                                                                                                                                                                                                                  |
| `src/components/BookCover.tsx`          | `BookCover`                                                                                                                                                                                                                    | 本の表紙。表紙 URL がある本は画像を表示し、読み込みに失敗した場合はプレースホルダへフォールバックする。表紙がない本はタイトルの頭文字を置いたプレースホルダ（背表紙風のライン付き）を表示する                                                                                                                                                                                                                |
| `src/components/BookList.tsx`           | `BookList`                                                                                                                                                                                                                     | 本の一覧の各行。表紙は `BookCover` に委譲する。編集フォームの切り替えを内部状態として持ち、編集中かどうかを親へ通知する                                                                                                                                                                                                                                                                                      |
| `src/App.tsx`                           | `App` コンポーネント                                                                                                                                                                                                           | 組み立て専用。全体にまたがる状態（テーマ、ショートカット一覧の開閉）とキーボードショートカットの抑止フラグだけを持ち、`useBooks`・`useViewSettings` と各コンポーネントを組み合わせる                                                                                                                                                                                                                         |

- `src/main.tsx`: エントリポイント。Mantine のスタイルを読み込み、`App` を `React.StrictMode` で描画する
- テスト: `src/App.test.tsx`（画面を通した統合テスト。コンポーネントもこの統合テストで検証する）と、対象モジュールの隣に同居させた単体テスト（`src/domain/*.test.ts`、`src/hooks/*.test.ts`、`src/lib/*.test.ts`）
- `e2e/`: E2E テスト（Playwright）

モジュールを追加・分割する場合は、この責務の境界に沿って分けること（配置ルールは [AGENTS.md](../AGENTS.md) の「ファイル配置」参照）。

## 3. 状態管理と永続化

- 状態管理は React の `useState` のみで行う（外部の状態管理ライブラリは使わない）。本の一覧が正のデータで、表示用の一覧（絞り込み後）はレンダリング時に導出する
- 正のデータの状態と保存処理は `src/hooks/useBooks.ts` に集約する。画面（App）はフックが返す状態と操作関数だけを使う
- 画面側の状態は「使う場所の近くに置く」を原則とし、次のように配置する
  - 表示設定（状態フィルタ・読了年フィルタ・★4以上フィルタ・検索・統計表示の切替）は `src/hooks/useViewSettings.ts` に束ねる。Toolbar と一覧の表示計算の両方から使うため
  - 読了年フィルタで選択中の年がデータから消えた場合（編集・削除・インポート等）は、App の effect で「すべて」に戻す。選択肢に無い年で絞り込み続けて空の一覧になる状態を避けるため
  - フォームの入力値・編集状態など、その部品の中で完結する状態はコンポーネント内部で持つ
  - App に残すのは、全体にまたがる状態（テーマ、ショートカット一覧の開閉）と、キーボードショートカットの抑止に使うフラグ（編集中。子コンポーネントからコールバックで通知を受ける）だけとする
- 初期状態は `loadStorageData` で localStorage から読み込む。本が変わるたびに `useEffect` で保存する（初回レンダリングでは保存しない。読み込んだデータをそのまま書き戻さないため）
- テーマは専用の localStorage キー（`reading-log-theme`）に保存する
- 年間読了目標も専用の localStorage キー（`reading-log-annual-goal`）に正の整数として保存する。本データのスキーマ v3 には含めず、インポート / エクスポートとクラウド同期の対象にもしない。未設定・解除時はキーを削除し、不正な保存値は未設定として扱う。状態は App が持ち、統計パネルへ値と変更コールバックを渡す
- 削除の取り消し（Undo）はスナップショット方式。削除前の本の配列を state に保持し、5秒のタイマーで破棄する。削除以外の変更ではスナップショットを破棄する。インポートも同じ仕組みで取り消せる
- 保存処理は失敗しても例外を外へ出さない（容量超過などでもアプリを止めない）

### スキーマの扱い

- 保存データにはバージョン番号を持たせ、現行は v3（`SCHEMA_VERSION = 3`）。保存形式にはデータ全体の最終更新日時（`updatedAt`）を含める（将来のクラウド同期の競合解決のため）
- v1 → v2 の差分は任意項目（`isbn` / `coverUrl`）、v2 → v3 の差分は任意項目（`progress`）の追加のみ。そのため移行は「読み込み時に v1 / v2 もそのまま取り込み、次回保存時に v3 形式で書き直す」方式とし、専用の変換処理は持たない。インポートも v1 / v2 / v3 のいずれも受け付ける
- 読み込みとインポートは単一のパース関数 `parseStorageJson` に集約する。形式が不正な要素は個別に除外し、対応しないバージョンのデータは読み込まない
- 形式を変えるときの作法（バージョン引き上げ・移行テスト・入出力の整合）は [AGENTS.md](../AGENTS.md) の「スキーマ変更の作法」に従う

## 4. テスト構成

- 単体テスト: Vitest + React Testing Library（jsdom 環境）。画面を通した統合テストは `src/App.test.tsx`、純粋関数とフックの単体テストは対象モジュールの隣（`src/domain/*.test.ts`、`src/hooks/*.test.ts`）に置く
  - 書き方の規約は [AGENTS.md](../AGENTS.md) の「テスト要件」と TDD の進め方に従う
- カバレッジ: v8 プロバイダで計測し、全項目（statements / branches / functions / lines）90% の閾値をゲートとする。対象は `src/` 配下で、エントリポイント・テスト補助・型定義ファイルは除外する
- E2E テスト: Playwright（Chromium）。ビルド＋プレビューサーバーに対して実行し、CI で回す

## 5. CI/CD とリリース

| ワークフロー                           | トリガー                   | 内容                                                                                                                              |
| -------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| CI（`ci.yml`）                         | PR                         | npm audit（high 以上で失敗）、型チェック、Lint、カバレッジ付き単体テスト、ビルド、E2E。カバレッジレポートをアーティファクトに保存 |
| CodeQL（`codeql.yml`）                 | PR 等                      | 静的解析                                                                                                                          |
| Deploy（`deploy.yml`）                 | main への push             | ビルドし、GitHub Pages（GitHub Actions 方式: configure-pages / upload-pages-artifact / deploy-pages）で配信する                   |
| Release Please（`release-please.yml`） | main への push             | リリース PR の作成・更新                                                                                                          |
| Metrics（`metrics.yml`）               | main への push             | テスト数とカバレッジを計測し、metrics ブランチの履歴へ追記する（下記「テスト・カバレッジ履歴」参照）                              |
| Uptime（`uptime.yml`）                 | 30分間隔（schedule）・手動 | 公開サイトの死活監視。ダウン検知で Issue を自動作成し、復旧で自動クローズする（下記「死活監視」参照）                             |

- CI の Node バージョンは `.node-version` で固定し、各ワークフローは `node-version-file` でそれを参照する（正は `.node-version` の 22）
- 依存パッケージの更新は Dependabot が自動で PR を作る
- PR プレビューは、テンプレートでは gh-pages ブランチ方式だったため、GitHub Actions 方式の Pages では配信できない。reading-log では preview ワークフローを削除し、PR プレビューは当面なしとする（再導入する場合は配信方式ごと再設計する）

### TypeScript のサイドバイサイド構成

TypeScript 7.0 にはコンパイラ API が無く（API は 7.1 で新設予定）、typescript-eslint が TS 7 系に未対応のため、通常の `typescript@^7` への更新では Lint が動かなくなる。そこで Microsoft 公式の回避策であるサイドバイサイド構成を採る（テンプレートの todo-app と同じ構成）。

- パッケージ名 `typescript` には互換パッケージ `@typescript/typescript6` を npm alias で入れる（`"typescript": "npm:@typescript/typescript6@^6.0.0"`）。typescript-eslint などコンパイラ API を使うツールは TS 6 の API を受け取る
- TypeScript 7 本体は `"@typescript/native": "npm:typescript@^7.0.2"` の alias で入れ、そちらが `tsc` バイナリを提供する（互換パッケージのバイナリは `tsc6` で競合しない）。`npm run typecheck` は TS 7 で動く
- Lint の構成（ESLint + typescript-eslint）は一切変えていない。暫定策は package.json の2行に閉じており、typescript-eslint が TS 7.1 以降の API に対応した時点で、alias を外して通常の `typescript@^7` に戻す（判定条件は typescript-eslint/typescript-eslint#10940 のクローズ＝対応リリースの公開）
- エディタ（VS Code）の TypeScript は TS 6 の言語サービスのままにする。これは意図した役割分担で、`.vscode/settings.json` の `typescript.tsdk` は `node_modules/@typescript/old/lib` を指している。互換パッケージ `@typescript/typescript6` は薄いラッパーで、`node_modules/typescript/lib` には API の再エクスポート（shim）はあるものの、VS Code が tsdk として必要とする `tsserver.js` が無い。言語サービスの実体は互換パッケージの依存である `@typescript/old`（実体は typescript@^6）配下にインストールされるため、tsdk はそちらを指定する。TS 7.0 にはエディタ向けの言語サービス（tsdk として使える `lib/typescript.js`）が無く、`@typescript/native` 側を tsdk に指定するとエディタの TS サポート自体が動かなくなるため、tsdk は切り替えない。型エラーの正は `npm run typecheck`（TS 7）とし、CI でも同じコマンドで検証する
- Dependabot の扱い: ロックファイルには実パッケージ名（`typescript` の実体は `@typescript/typescript6`、`@typescript/native` の実体は `typescript` 7.0.2）で記録されるため対象として認識できる形式にはなっているが、実際に更新 PR が作られるかは次回の週次実行での確認待ち。作られない場合は手動でバージョンを追う

### テスト・カバレッジ履歴（metrics）

テスト数とカバレッジの時系列を可視化できるよう、計測結果を履歴として蓄積する仕組み（テンプレートから継承）。

- 保存先は専用ブランチ `metrics` の `metrics/history.json`（エントリの配列）。main のツリーには初期ファイル（空配列）だけを置き、以後の追記は metrics ブランチ側で行う
- エントリの形式は `{ date（ISO）, sha, tests（件数）, coverage: { statements, branches, functions, lines } | null, source }`。`source` は自動記録が `"ci"`、リリース時点の既知の値を手で入れたシードが `"release"`。カバレッジが不明な過去分は `coverage: null`
- Metrics ワークフローが main への push のたびに `scripts/metrics/record.mjs` を実行し、カバレッジ付きテストの結果からエントリを生成して追記する。追記ロジック（既存履歴の読み込み・重複 sha のスキップ・追記）は `scripts/metrics/history.mjs` の純粋関数に切り出し、単体テストで検証する
- metrics ブランチへの push は `GITHUB_TOKEN`（ワークフローに `contents: write` を明示）で行う。main のブランチ保護には触れない。トリガーは main への push のみに限定し、metrics ブランチへの push では発火しないため再帰しない
- テストが失敗したコミットは履歴に残さず、ワークフローを失敗として終了する（main の異常に気づけるようにするため）

### 死活監視（uptime）

公開サイトが落ちたことに気づけるよう、GitHub Actions の定期実行で死活監視する（テンプレートから継承した GitHub Actions 方式）。

- 監視対象は読書記録アプリ本体のみ: https://kitta81.github.io/reading-log/
- Uptime ワークフローが30分間隔（`*/30 * * * *`）と手動実行（workflow_dispatch）で `scripts/uptime/run.mjs` を実行し、サイトを curl で確認する。HTTP 200 のみを正常とし、200 以外または15秒のタイムアウトをダウンと判定する
- ダウン時: そのサイト用の open な Issue（ラベル `uptime`、タイトルにサイトの URL を含む形式で照合）が無ければ新規作成する。既にあれば何もしない（重複を作らない）
- 復旧時: そのサイト用の open な Issue があれば、復旧コメントを付けてクローズする
- 判定と Issue の要否決定は `scripts/uptime/check.mjs` の純粋関数に切り出し、単体テストで検証する。Issue の読み書きは `GITHUB_TOKEN`（ワークフローに `issues: write` を明示）で行う
- 制約: GitHub の schedule は混雑時に数分遅れたり、まれにスキップされることがある。通知は Issue 経由のメールになる

### リリース

- バージョンと CHANGELOG は release-please がコミットの種別プレフィックスから生成する。手動でバージョンを上げたりタグを打ったりしない
- release-please は既定の `GITHUB_TOKEN` で動作する（専用 GitHub App の秘密鍵（pem）のアップロードや、`APP_ID` / `APP_PRIVATE_KEY` シークレットの登録は不要）。前提として、リポジトリ設定「Allow GitHub Actions to create and approve pull requests」が有効である必要がある。`GITHUB_TOKEN` で作られたリリースPRでは CI が自動起動しないため、リリース自動マージ側が `GITHUB_TOKEN` ではない認証情報（kitta81-muse の PAT）で空コミットを push して CI を起動する（`GITHUB_TOKEN` による push では CI は起動しない）
- リリースPRは CI が全て成功し、未resolveのGeminiスレッドがなければ、承認なしでマージする（自動マージ。cron: release-auto-merge が担当する）。マージされると GitHub Release とタグが作られ、Deploy によって本番へ反映される

## 6. AI レビュー（Gemini Code Assist）の位置づけ

- PR には Gemini Code Assist による自動レビューが付く想定で、レビューの観点は `.gemini/styleguide.md` に定義し、仕様・設計との不整合も指摘対象に含める。ただし reading-log への Gemini インストールは未実施のため、現時点ではレビューは付かない
- AI レビューの指摘は鵜呑みにせず、証拠（CI 結果・ローカル実行・公式情報）で正しさを判断してから対応する。対応手順は [docs/skills/review-response.md](skills/review-response.md) 参照
- 開発ハーネス（AGENTS.md と docs/skills/ の手順書群）が、人間とエージェント共通の作業ルールである。各タスクの完了時には振り返りを行い、学びをハーネスへ還元する（[docs/skills/retrospective.md](skills/retrospective.md)）
- AGENTS.md はテンプレート利用に備え、各節を汎用／固有に分類している（AGENTS.md の「テンプレートとしての構成」）。新しいアプリでは固有部分だけを差し替える
- 他の AI ツール向けの入口として `CLAUDE.md` と `.cursor/rules/agents.mdc` を置くが、内容は AGENTS.md と docs/skills/ への案内のみとし、ルールの二重管理を避ける
- Issue と PR の型は `.github/ISSUE_TEMPLATE/` と `.github/pull_request_template.md` に置く。Issue には受け入れ条件の欄を必須として含め、PR には変更概要・テスト結果・振り返りの欄を用意して、記録の形式を揃える

## 7. バックエンド

この節は、Supabase 接続の設計方針を記録するもの。同期の実装（`src/domain/sync.ts`・`src/hooks/useCloudSync.ts`・競合ダイアログ）は済んでおり、サーバー側の適用（[7.7 接続の前提](#77-接続の前提)）が終われば、接続情報の設定だけでログインと同期が有効になる。テンプレート元（todo-app）での導入実績に基づく。

### 7.1 全体構成（接続時の方針）

- バックエンドは Supabase（PostgreSQL + Auth）を採用する。フロントエンドは GitHub Pages の静的配信のまま変えない
- ログインは任意機能とする。未ログイン時は現行どおり localStorage のみで完結し、オフラインでも使える
- `supabase-js` は動的 import とし、ログイン操作をしたときにだけ読み込む。初期表示のバンドルには含めない

### 7.2 認証

- 認証方式は Google ログイン（Supabase Auth）。パスワードは自前で持たない
- 認証と DB（RLS）は同時導入を前提とする

### 7.3 データモデル（フェーズ1）

- フェーズ1ではテーブルを正規化しない。ユーザー1人につき1行に、データ一式（`BookStorage` の JSON）を保存する

| 列               | 型             | 内容                                       |
| ---------------- | -------------- | ------------------------------------------ |
| `user_id`        | uuid（主キー） | 認証ユーザー ID（`auth.users` を参照）     |
| `schema_version` | integer        | 保存データのスキーマバージョン（現行は 3） |
| `data`           | jsonb          | スキーマ形式のデータ一式（本の一覧）       |
| `updated_at`     | timestamptz    | 最終更新日時。同期の競合解決に使う         |

- 保存先テーブルは `reading_log_user_data`。Supabase プロジェクトは todo-app のもの（ref: `wydjzkcbngpbzndxroqt`）を共用するが、todo-app の `user_data` テーブルは `user_id` 主キーでアプリを区別できないため、reading-log 専用テーブルを新設した（共用すると同じユーザーの行を上書きして todo-app のデータを壊す）。マイグレーションは `supabase/migrations/20261212000000_create_reading_log_user_data.sql`
- クラウドから読み込んだデータも、現行の検証ロジック（`parseStorageJson` 等）を通してから使う
- **マイグレーション適用後の必須手順（Data API への公開）**: SQL Editor で作成したテーブルは、Supabase の Data API に自動では公開されない。Integrations → Data API の設定で対象テーブル（`reading_log_user_data`）を公開（exposed）にしないと、アプリ（supabase-js / PostgREST）から読み書きできない。RLS ポリシーの設定だけでは不十分で、公開設定がないと同期が無言で失敗する（テンプレート元で実際に発生し解消した事象）。テーブルを追加・再作成したときは必ずこの公開設定まで行うこと

### 7.4 RLS とセキュリティの前提

- RLS（Row Level Security）で「`auth.uid() = user_id` の行だけ読み書き可」とし、自分のデータしか触れないことを DB 側で担保する
- フロントに置く公開キー（anon key）は公開される前提のものとして扱う。強い権限を持つ `service_role` キーはフロントに絶対に置かない

### 7.5 同期ルール

- テンプレート元の同期層（`src/domain/sync.ts`・`src/hooks/useCloudSync.ts`・競合ダイアログ）は、タスク形式に依存していたため reading-log では削除したが、本件（Issue #34）で本の形式に合わせて再実装した
- 方針はテンプレート元と同じ: 表示はローカルから即時に行い、変更はデバウンスしてクラウドへ保存する。競合は更新日時（`updated_at`）の新しい方を正とする last-write-wins。初回ログイン時は、クラウドが空ならローカルをアップロードし、ローカルに実質的なデータがなければクラウドを取り込み、判定できない場合はデータを捨てずユーザーに確認する。ログアウト時はローカルキャッシュを消してゲスト状態に戻る
- クラウドへの保存（デバウンス保存・競合解決時の保存）は Promise チェーンで直列化し、並行した書き込みが古いデータで新しいデータを上書きしないようにする。実行時により新しい変更が控えている保存はスキップする
- 同期ルールの判定は純粋関数に集約し、TDD で実装する

### 7.6 プレビュー環境の扱い

- 将来 PR プレビューを再導入する場合も、プレビューは **Supabase に接続しない**。プレビュー環境には接続情報（プロジェクト URL・公開キー）を渡さず、ログイン・同期機能は無効化された状態でデプロイする
- 理由は、未レビューのコードが本番 DB に触らないようにするためである

### 7.7 接続の前提

- Supabase プロジェクトは todo-app のもの（ref: `wydjzkcbngpbzndxroqt`）を共用する。Google ログインは同プロジェクトで既に有効化されているが、reading-log のオリジンからのリダイレクトを許可するため、Supabase Auth のリダイレクト URL 許可リストに `https://kitta81.github.io/reading-log/` を追加する必要がある
- 接続を有効化するには、次のサーバー側・リポジトリ側の適用が必要（Issue #34 にチェックリストあり）。いずれも本 PR の範囲外で、適用後に本番デプロイでログイン機能が有効になる
  - マイグレーション（`supabase/migrations/20261212000000_create_reading_log_user_data.sql`）の適用
  - Data API での `reading_log_user_data` テーブルの公開（[7.3](#73-データモデルフェーズ1) 参照）
  - Supabase Auth のリダイレクト URL 許可リストへの `https://kitta81.github.io/reading-log/` の追加
  - リポジトリ変数 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` の設定（deploy.yml 経由で本番ビルドにだけ渡される）

## 8. エラー監視（Sentry）（未接続）

エラー監視（Sentry）の基盤はテンプレートから引き継いでいるが、reading-log 用のプロジェクトは未作成で、現時点では無効である。

### 8.1 有効化と接続

- 有効化は環境変数 `VITE_SENTRY_DSN` で切り替える。設定されている場合のみ、`src/lib/sentry.ts` の `initSentry` が `@sentry/react` を動的 import して初期化する。未設定の場合は SDK 自体を読み込まない（Supabase 連携と同じパターン）
- 初期化はエントリポイント（`src/main.tsx`）から起動直後に行う。初期化に失敗してもアプリの起動は妨げない
- 接続時は、Sentry で reading-log 用のプロジェクトを作成し、DSN を GitHub の Actions シークレット `VITE_SENTRY_DSN` に登録する。DSN は本番デプロイ（deploy.yml）でのみビルドに渡す

### 8.2 捕捉範囲とリリース紐づけ

- 捕捉範囲はエラーのみとする。`tracesSampleRate` は 0 とし、パフォーマンス計測（トレース）は行わない。セッションリプレイも有効化しない
- `release` には package.json の `version` を渡し、エラーをリリースバージョンと紐づける
- 初期化オプションの組み立ては純粋関数 `buildSentryOptions` に切り出し、単体テストで検証する

## 9. テンプレートとしての位置づけ

このリポジトリは、TODOアプリ（kitta81/todo-app）のテンプレートから生成した最初の派生アプリである。

- 生成手順と差し替えチェックリストは [docs/template.md](template.md) にまとまっている
- アプリ名・表示名に連動する機械的な置換は、初期化スクリプト（`scripts/init/run.mjs`）で行った。置換計画と適用のロジックは `scripts/init/init.mjs` の純粋関数に切り出し、単体テストで検証する
- 接続先（Supabase / Sentry 等）は原則としてアプリごとに新規作成する前提とする。ただし Supabase については、表紙プロキシ（Edge Function `cover-proxy`）と同期の保存先の両方で、todo-app のプロジェクト（ref: `wydjzkcbngpbzndxroqt`）を共用している。共用する場合はテーブル等の資源が衝突しないよう、アプリ専用の名前で分けること（同期の保存先は `reading_log_user_data`）

## 10. 書誌検索 API

本の追加・編集を補助する書誌候補の検索は、公開 API への読み取り専用リクエストのみで構成し、アカウント登録や秘密情報は必須としない。

- 候補検索: Google Books API（`src/lib/googleBooks.ts`）。タイトル検索（`intitle:`）で候補を取得し、レスポンスの正規化は純粋関数 `parseGoogleBooksResponse` に切り出して単体テストで検証する。ISBN は ISBN_13 を優先し、表紙 URL は https に置換する
- 表紙の優先取得: openBD（`src/lib/openBd.ts`）。候補の ISBN をまとめて1リクエストで引き、`summary.cover` がある書誌の表紙で Google Books の表紙を差し替える。openBD は失敗しても例外を投げず、フォールバック（Google Books の表紙）で成立させる
- 状態管理は `src/hooks/useBookSearch.ts`。300ms のデバウンス、AbortController による中断、結果に検索クエリを持たせて「現在の入力と一致する結果だけを表示する」ことで古い応答の上書きを防ぐ
- API キーは任意。Google Books はキーなしでも検索できるが、キーなしリクエストは Google 側の共有プロジェクトのクォータで処理されるため、混雑時に 429（クォータ超過）になり候補が出ないことがある。安定させる場合は Google Cloud で API キーを発行し、環境変数 `VITE_GOOGLE_BOOKS_API_KEY`（ビルド時に埋め込まれる公開前提のキー。リポジトリ変数での管理を想定）に設定する
- 候補検索はプログレッシブエンハンスメントと位置付ける。検索の失敗・オフライン・クォータ超過はいずれも「候補が表示されない」ことに帰着させ、手入力による登録・編集（本体機能）を妨げない。単体テストでは setupTests で fetch を既定で失敗させ、実通信が混入しないようにしている

## 11. 共有（Web Share API）

登録した本の共有は、ブラウザ標準の Web Share API を中心に構成し、特定の SNS への依存を持たない。

- 共有文の組み立ては純粋関数 `buildShareText`（`src/domain/share.ts`）に切り出し、単体テストで検証する。URL は共有文には含めず、共有方法ごとに付け分ける
- 共有アクションは `src/lib/share.ts` の `shareBook`。navigator.share が使えれば title / text / url を渡して共有シートを開く。キャンセル（AbortError）は正常系として扱い 'cancelled' を返す。それ以外の失敗と、navigator.share が無い環境ではクリップボードへフォールバックし、共有文＋URL をコピーする
- 表紙画像つき共有: coverUrl がある本では、表紙画像を fetch して File 化し、`files` として一緒に渡す（`fetchCoverFile`）。実ファイルを取得する前に、空の File で `navigator.canShare({ files })` を確認し、false / 未実装の環境では取得自体を行わない。files 付きの共有が AbortError 以外で失敗した場合は、テキストのみで共有し直してからクリップボードへ進む（フォールバックは files 付き → テキストのみ → クリップボードの順）。ファイル名は Blob の MIME タイプから決める（png / webp / gif は拡張子を合わせ、それ以外は cover.jpg）
- 表紙画像の取得可否は配信元の CORS 設定に依存する。2026-12-06 に Origin: https://kitta81.github.io を付けて実測した結果は次のとおりで、取得できない配信元の表紙はテキストのみの共有にフォールバックする

| 配信元                           | 実測結果                                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| openBD（cover.openbd.jp）        | 200 OK、`Access-Control-Allow-Origin: *` あり。fetch で取得可能                               |
| Google Books（books.google.com） | 200 OK（image/jpeg）だが `Access-Control-Allow-Origin` ヘッダなし。fetch では CORS で読めない |

- 表紙プロキシ: 直接取得できない配信元（Google Books 等）向けに、サーバー側で画像を中継するプロキシを用意し、直接取得に失敗したときに限りプロキシ経由で再取得を試みる（`fetchCoverFileViaProxy`）。プロキシも失敗した場合は従来どおりテキストのみの共有にフォールバックする。なお直接取得が 404 の場合は画像自体が存在せずプロキシ経由でも取得できないため、再取得は試みない
  - 実体は Supabase Edge Function `cover-proxy`。**このアプリ専用のプロジェクトではなく、todo-app の Supabase プロジェクト（ref: wydjzkcbngpbzndxroqt）側にデプロイされている**（小さな中継関数のため既存プロジェクトを共用している。将来このアプリ用に Supabase プロジェクトを作る場合は、関数の移設と接続情報の差し替えが必要）
  - 呼び出しは `GET <プロキシURL>?url=<URLエンコードした表紙URL>` で、JWT 検証がオンのためヘッダに `apikey: <anon key>` と `Authorization: Bearer <anon key>` を付ける。プロキシ側は許可ホストを Google Books 系（books.google.com 等）に限定し、それ以外は 403 を返す
  - 接続情報は環境変数 `VITE_COVER_PROXY_URL` / `VITE_COVER_PROXY_KEY`（anon キー。公開前提の値のため GitHub リポジトリ変数で管理し、本番デプロイのビルドにだけ渡す）。どちらかでも未設定ならプロキシは使わず、従来どおり直接取得のみになる
- 一覧（`src/components/BookList.tsx`）の共有ボタンが `shareBook` を呼び、結果が 'copied' のときだけ「共有文をコピーしました」のフィードバックを出す。見た目は App の Undo 表示と同じ Paper に合わせ、数秒で自動的に消す
