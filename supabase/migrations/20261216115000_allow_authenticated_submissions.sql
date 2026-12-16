grant insert on public.survey_responses to authenticated;

create policy "Authenticated users may submit a response"
  on public.survey_responses
  for insert
  to authenticated
  with check (jsonb_typeof(answers) = 'object');
