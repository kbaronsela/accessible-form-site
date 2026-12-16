grant delete on public.survey_responses to authenticated;

create policy "Listed administrators may delete responses"
  on public.survey_responses
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.survey_admins
      where survey_admins.user_id = auth.uid()
    )
  );
