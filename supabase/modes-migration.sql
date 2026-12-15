-- Mevcut Supabase veritabanını 10 oyun moduna hazırlar.
-- Yalnızca oyun modu kısıtını genişletir; veri silmez.
-- Supabase SQL Editor'de bir kez çalıştırın (veya `supabase db push`).

do $$
declare
  target text;
  constraint_name text;
begin
  foreach target in array array['quizzes', 'game_sessions'] loop
    for constraint_name in
      select con.conname
      from pg_constraint con
      join pg_class rel on rel.oid = con.conrelid
      join pg_namespace nsp on nsp.oid = rel.relnamespace
      where nsp.nspname = 'public'
        and rel.relname = target
        and con.contype = 'c'
        and pg_get_constraintdef(con.oid) ilike '%game_mode%'
    loop
      execute format('alter table public.%I drop constraint %I', target, constraint_name);
    end loop;
  end loop;
end $$;

alter table public.quizzes
  add constraint quizzes_game_mode_check
  check (game_mode in ('tower', 'race', 'defense', 'classic', 'flash', 'chain', 'puzzle', 'detective', 'mission', 'olympiad'));

alter table public.game_sessions
  add constraint game_sessions_game_mode_check
  check (game_mode in ('tower', 'race', 'defense', 'classic', 'flash', 'chain', 'puzzle', 'detective', 'mission', 'olympiad'));
