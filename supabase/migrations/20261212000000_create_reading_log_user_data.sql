-- 読書記録アプリのデータ保存用テーブル reading_log_user_data（design.md §7.3）
-- todo-app の Supabase プロジェクト（ref: wydjzkcbngpbzndxroqt）を共用するが、
-- todo-app の user_data テーブルは user_id 主キーでアプリを区別できないため、
-- 専用テーブルを新設する。共用すると同じユーザーの行を上書きしてしまう
-- データの持ち主は認証ユーザー（auth.users）とし、RLS で自分の行だけにアクセスを絞る
-- 注意: 適用後は Integrations → Data API で reading_log_user_data テーブルを公開（exposed）すること。SQL Editor で作ったテーブルは自動では公開されず、公開しないとアプリから読み書きできない（design.md §7.3）

create table public.reading_log_user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version integer not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.reading_log_user_data enable row level security;

-- 自分の行だけ読み書きできる（防御の正はこの RLS。design.md §7.4）
create policy "reading_log_user_data: select own row"
  on public.reading_log_user_data for select
  using (auth.uid() = user_id);

create policy "reading_log_user_data: insert own row"
  on public.reading_log_user_data for insert
  with check (auth.uid() = user_id);

create policy "reading_log_user_data: update own row"
  on public.reading_log_user_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "reading_log_user_data: delete own row"
  on public.reading_log_user_data for delete
  using (auth.uid() = user_id);
