# PROGRESS — reading-log 構築の進捗と残作業

最終更新: 2026-12-06

## 完了したこと

- テンプレート（kitta81/todo-app v0.10.0）から生成されたリポジトリを土台に、初期化スクリプト（scripts/init）でアプリ名・タイトル・パス等を差し替え（Issue #8）
- 読書記録アプリを実装（Issue #9）。単体テスト126件、カバレッジは全項目90%以上（文95.8%・分岐90.4%・関数97.2%・行99.1%）。型チェック・Lint・ビルドも成功
  - 本の追加・編集・削除（Undo 対応）、状態（読みたい／読書中／読了）・評価（★1〜5）・読了日（読了時のみ保持）・感想メモ
  - 検索（タイトル・著者・メモ）、状態フィルタ、統計（状態別の冊数・今年の読了数）
  - localStorage スキーマ v1（保存キー `reading-log-books`）、JSON エクスポート／インポート、ダークモード、キーボードショートカット、PWA
- 文書とデプロイ方式の reading-log 化（Issue #10）
  - README / docs/spec.md / docs/design.md / AGENTS.md の固有節を書き換え
  - deploy.yml を GitHub Pages の GitHub Actions 方式（configure-pages / upload-pages-artifact / deploy-pages）に変更
  - PR プレビュー（preview.yml）は gh-pages ブランチ方式で Actions 方式の Pages では配信できないため削除した。再導入する場合は配信方式ごと再設計する
  - Uptime の監視対象は reading-log 自身の URL のみに変更。metrics の履歴は空にリセット

## 残作業（このリポジトリ外の操作が必要）

### ブラウザでの設定（オーナー側作業）

- [ ] GitHub Pages の有効化: Settings → Pages で Source を「GitHub Actions」に設定する。これをしないと Deploy ワークフローが失敗し、サイトが公開されない（Uptime 監視もダウン判定のままになる）
- [ ] ブランチ保護: main への直接 push 禁止・必須チェック等の設定（API 用トークンに Administration 権限がないため API では設定できない）
- [ ] リポジトリ設定「Allow GitHub Actions to create and approve pull requests」を有効化する。release-please は既定の `GITHUB_TOKEN` で動作するため、専用 GitHub App のインストールや秘密鍵（pem）・シークレット（`APP_ID` / `APP_PRIVATE_KEY`）の登録は不要。無効な間は `GITHUB_TOKEN` でリリースPRを作成できず、Release Please ワークフローが失敗する
- [ ] Gemini Code Assist を reading-log に有効化する（現時点では PR に自動レビューが付かない）

### 今後の課題（接続はユーザーの判断を仰いでから）

- [ ] Supabase 接続: プロジェクト作成 → Google ログイン有効化 → `user_data` テーブル + RLS のマイグレーション適用 → Data API への公開（必須。design.md §7.3）→ リポジトリ変数 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` の設定。あわせて同期層（競合解決・初回同期・競合ダイアログ）を本の形式で再実装する（design.md §7.5）
- [ ] Sentry 接続: reading-log 用プロジェクトを作成し、DSN を Actions シークレット `VITE_SENTRY_DSN` に登録する（design.md §8）
- [ ] PR プレビューの再導入（必要になった場合）

## 振り返り（今回の学び）

- Mantine の Textarea `autosize` は jsdom で例外になり、Rating はラベル経由でないと値が変わらない。いずれも docs/skills/feature-development.md の Mantine 注意点へ追記済み
- テンプレートの同期層はタスク形式に強く依存していたため、そのままでは流用できず削除した。「土台として残す部分（認証基盤・lib）」と「ドメイン依存の部分（同期・競合解決）」の切り分けが、テンプレート流用時の要点
- 作業は API 経由の直接 push で行ったため、CI（ci.yml）は PR トリガーのみで main push では走らない。ローカルの検証（型・Lint・カバレッジ・ビルド）と Metrics ワークフローの結果をもって確認とする
