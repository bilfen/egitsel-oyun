-- ============================================================================
--  Roller (öğrenci / öğretmen / yönetici) ve tek başına çözülen test kayıtları
--
--  Uygulama bu tabloları doğrudan Postgres bağlantısı (DATABASE_URL) ile
--  yönetir; RLS açıktır ve anon/authenticated rolleri erişemez.
-- ============================================================================

alter table public.accounts
  add column if not exists role text not null default 'student';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'accounts_role_check'
  ) then
    alter table public.accounts
      add constraint accounts_role_check check (role in ('student', 'teacher', 'admin'));
  end if;
end $$;

-- Her hesap her testi bir kez puan için çözer. Tekrar çözümlere yalnızca yıldız yükselir.
create table if not exists public.solo_results (
  account_id uuid not null references public.accounts (id) on delete cascade,
  quiz_id text not null,
  quiz_title text not null,
  subject text not null,
  correct int not null default 0,
  total int not null default 0,
  score int not null default 0,
  stars int not null default 0 check (stars between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (account_id, quiz_id)
);

create index if not exists solo_results_score_idx on public.solo_results (score desc);

alter table public.solo_results enable row level security;
