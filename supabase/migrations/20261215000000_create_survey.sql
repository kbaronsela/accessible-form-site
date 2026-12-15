create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  submitted_at timestamptz not null default now(),
  answers jsonb not null check (jsonb_typeof(answers) = 'object')
);

create index survey_responses_submitted_at_idx
  on public.survey_responses (submitted_at desc);

create table public.survey_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.survey_responses enable row level security;
alter table public.survey_admins enable row level security;

grant insert on public.survey_responses to anon;
grant select on public.survey_responses to authenticated;
grant select on public.survey_admins to authenticated;

create policy "Anyone may submit a response"
  on public.survey_responses
  for insert
  to anon
  with check (jsonb_typeof(answers) = 'object');

create policy "Listed administrators may read responses"
  on public.survey_responses
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.survey_admins
      where survey_admins.user_id = auth.uid()
    )
  );

create policy "Administrators may read their own allowlist entry"
  on public.survey_admins
  for select
  to authenticated
  using (user_id = auth.uid());
