# Supabase: secure setup and migrating from Google Sheets

For the UIF move from Apps Script + Sheets to Supabase, but the same steps
apply to any app. Order matters: **lock the tables before any real data goes
in.**

## The keys (check 2)

| Key | Where it may live | Why |
|---|---|---|
| Project URL | client (PWA, APK) | public |
| `anon` / publishable key | client | public by design; RLS decides what it can see |
| `service_role` / secret key | **server only** (Edge Functions, your import script on your computer) | bypasses RLS completely: whoever has it reads and writes everything |
| Database password | your password manager only | direct DB access |

If the `service_role` key ever lands in the PWA, the APK, the repo or a
screenshot: rotate it in the dashboard (Settings → API) immediately.

## Schema for UIF (example)

```sql
-- Members are linked to Supabase Auth users
create table public.members (
  id          bigint primary key,                 -- the existing UIF member number
  user_id     uuid unique references auth.users(id) on delete set null,
  name        text not null,
  role        text not null default 'member' check (role in ('member', 'admin')),
  created_at  timestamptz not null default now()
);

create table public.ledger (
  id          bigint generated always as identity primary key,
  member_id   bigint not null references public.members(id),
  month       date not null,
  amount      numeric(12,2) not null,
  note        text,
  created_at  timestamptz not null default now()
);
create index on public.ledger (member_id);
```

## Check 1 and 3: Row Level Security, then policies

```sql
alter table public.members enable row level security;
alter table public.ledger  enable row level security;

-- Helper: is the signed-in user an admin? (security definer avoids a policy loop)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and role = 'admin');
$$;

-- Helper: the signed-in user's member id
create or replace function public.my_member_id() returns bigint
language sql stable security definer set search_path = public as $$
  select id from public.members where user_id = auth.uid();
$$;

-- Members: see yourself; admins see everyone. Only admins change rows.
create policy members_read  on public.members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy members_write on public.members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Ledger: members read only their own rows; only admins write.
create policy ledger_read  on public.ledger for select to authenticated
  using (member_id = public.my_member_id() or public.is_admin());
create policy ledger_write on public.ledger for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
```

There is no policy for the `anon` role, so signed-out visitors see nothing.
A member who edits the request (`?member_id=eq.43`) still only gets their own
rows: the filter is applied by the database, not by the app.

Find any table you forgot:

```sql
select schemaname, tablename from pg_tables
where schemaname = 'public' and rowsecurity = false;   -- must return 0 rows
```

## Check 4: rate limits

- Dashboard → Authentication → Rate Limits: keep the defaults or lower them
  for sign-in, OTP and password reset.
- Turn on CAPTCHA (hCaptcha/Turnstile) for sign-up, sign-in and reset.
- If members sign in with a member number + PIN instead of email: do it in an
  Edge Function that rate-limits per member and per IP (store attempts in a
  table that only the service role can touch), then sign them in.

## Tokens

Supabase Auth issues JWTs signed with the project's secret; `auth.uid()` in a
policy is the `sub` of a token Supabase has already verified. Never decode a
token yourself in the client to decide what to show: let RLS decide. Use
`supabase.auth.getUser()` (verified by the server) rather than trusting
`getSession()` data for anything sensitive.

## Migration steps from Google Sheets

1. Create the project. Create the tables, **enable RLS and add the policies
   first**, before importing anything.
2. Export each sheet to CSV. Clean it (dates, numbers, member ids).
3. Import with the dashboard's CSV import or a script on your own computer
   that uses the `service_role` key. Never run imports from the PWA.
4. Create Auth users for members (invite by email/phone) and set
   `members.user_id`. Mark admins with `role = 'admin'`.
5. Run the "RLS off" query above (0 rows), then test with two real member
   accounts: A must not see B's rows, a member must not be able to insert or
   edit ledger rows, a signed-out visitor sees nothing.
6. Point the PWA at Supabase with only the URL and the anon key. Search the
   built files and the APK for `service_role` and `sb_secret_` before release.
7. Keep the old Apps Script read-only during the switch; then turn it off and
   remove its sharing so the old sheet is not a second door into the data.
8. Enable Point-in-Time Recovery or daily backups for financial data.

## Client example (PWA, no framework)

```html
<script type="module">
  import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
  const supabase = createClient('https://YOUR-PROJECT.supabase.co', 'YOUR-ANON-KEY');   // public values only

  // RLS returns only this member's rows; no member_id filter needed (or trusted)
  const { data, error } = await supabase.from('ledger').select('month, amount, note').order('month');
</script>
```

Render with `textContent`, not `innerHTML`.
