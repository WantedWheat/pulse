-- The pilot school. School settings are data, not code: another school is another row.
-- The daily sync (/api/sync) reads every school that has an ics_url.
-- "on conflict do nothing" makes this safe if the row was already added.

insert into public.schools (name, slug, ics_url, email_domain, timezone)
values (
  'Fairleigh Dickinson University',
  'fdu',
  'https://fduknights.com/calendar.ashx/calendar.ics',
  'student.fdu.edu',
  'America/New_York'
)
on conflict (slug) do nothing;
