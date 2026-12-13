-- First schema: schools, teams, events (PRD section 7).
--
-- Everything school-specific lives in rows, not code: a new school is a new
-- `schools` row. Times are timestamptz (stored in UTC).
--
-- Access model for now:
--   * Anyone (signed in or not) can read schools, teams and non-hidden events.
--     The calendar is public (PRD section 4).
--   * Nobody can write through the public API. The daily sync writes with the
--     server-side secret key (service_role), which bypasses RLS. Admin write
--     policies arrive in M2 with profiles and roles.

-- Keeps updated_at current on every UPDATE.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- schools
-- ---------------------------------------------------------------------------
create table public.schools (
  id            bigint generated always as identity primary key,
  name          text not null,
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ics_url       text,
  email_domain  text not null check (email_domain = lower(email_domain)),
  timezone      text not null default 'America/New_York',
  created_at    timestamptz not null default now()
);

comment on table public.schools is 'One row per school. All school-specific settings live here, not in code.';
comment on column public.schools.ics_url is 'Athletics calendar feed (ICS) synced daily.';
comment on column public.schools.email_domain is 'Sign-in is limited to this email domain, e.g. student.fdu.edu.';
comment on column public.schools.timezone is 'IANA timezone used to display times.';

-- ---------------------------------------------------------------------------
-- teams
-- ---------------------------------------------------------------------------
create table public.teams (
  id           bigint generated always as identity primary key,
  school_id    bigint not null references public.schools (id),
  name         text not null,
  sport_key    text not null check (sport_key <> ''),
  roster_size  integer not null default 0 check (roster_size >= 0),
  created_at   timestamptz not null default now(),
  unique (school_id, sport_key)
);

comment on column public.teams.sport_key is 'Matches events.sport_key, e.g. womens-soccer.';
comment on column public.teams.roster_size is 'Used for the per-roster team score (points / roster_size).';

-- ---------------------------------------------------------------------------
-- events
-- ---------------------------------------------------------------------------
create table public.events (
  id            bigint generated always as identity primary key,
  school_id     bigint not null references public.schools (id),
  source_uid    text not null,
  sport_key     text not null check (sport_key <> ''),
  title         text not null,
  opponent      text,
  starts_at     timestamptz not null,
  ends_at       timestamptz,
  all_day       boolean not null default false,
  venue         text,
  is_home       boolean not null default false,
  points        integer not null default 10 check (points >= 0),
  is_spotlight  boolean not null default false,
  hidden        boolean not null default false,
  url           text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (school_id, source_uid),
  check (ends_at is null or ends_at >= starts_at)
);

comment on column public.events.source_uid is 'UID from the ICS feed; the sync upserts on (school_id, source_uid).';
comment on column public.events.is_home is 'Set from the venue, never from the word "vs".';
comment on column public.events.hidden is 'Hidden by an admin, or dropped from the feed. Events with check-ins are hidden, never deleted.';

-- Calendar lookups: a school's events by date.
create index events_school_id_starts_at_idx on public.events (school_id, starts_at);

create trigger events_set_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Permissions: grants decide which roles can reach a table at all,
-- RLS policies decide which rows they see.
-- ---------------------------------------------------------------------------
revoke all on table public.schools, public.teams, public.events from anon, authenticated;
grant select on table public.schools, public.teams, public.events to anon, authenticated;
grant select, insert, update, delete on table public.schools, public.teams, public.events to service_role;

alter table public.schools enable row level security;
alter table public.teams   enable row level security;
alter table public.events  enable row level security;

create policy "Schools are readable by everyone"
  on public.schools for select
  to anon, authenticated
  using (true);

create policy "Teams are readable by everyone"
  on public.teams for select
  to anon, authenticated
  using (true);

create policy "Visible events are readable by everyone"
  on public.events for select
  to anon, authenticated
  using (not hidden);
