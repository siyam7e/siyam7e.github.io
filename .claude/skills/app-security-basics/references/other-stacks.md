# Supabase, Firebase and plain Node

## Supabase

Full guide with member/admin policies and the Sheets migration: `supabase.md`. Short version:

```sql
-- Check 1: Row Level Security on every table, policies by owner
alter table public.documents enable row level security;

create policy "own rows: read"   on public.documents for select using (auth.uid() = user_id);
create policy "own rows: insert" on public.documents for insert with check (auth.uid() = user_id);
create policy "own rows: update" on public.documents for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.documents for delete using (auth.uid() = user_id);

-- Find tables that still have RLS off
select schemaname, tablename from pg_tables
where schemaname = 'public' and rowsecurity = false;
```

- Check 2: the `anon` key is public by design; the `service_role` key bypasses
  RLS and must only exist on the server (Edge Functions, your backend).
- Storage buckets: private, with policies on `storage.objects` by owner.
- Check 4: Auth → Rate Limits in the dashboard; enable CAPTCHA for sign-up and
  password reset.

## Firebase

```
// Firestore rules: each user reads and writes only their own documents
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid}/{doc=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

- The web `firebaseConfig` is public by design; server keys and service
  account JSON stay in Cloud Functions or your backend.
- Turn on App Check; use Firebase Auth's built-in brute-force protection and
  add your own limits in Cloud Functions for custom endpoints.

## Plain Node (Express)

```js
import express from 'express';
import rateLimit from 'express-rate-limit';
import { jwtVerify, SignJWT } from 'jose';

const SECRET = new TextEncoder().encode(process.env.TOKEN_SECRET);   // check 2: from the environment
const app = express();
app.use(express.json());

// Check 4: 5 login attempts per 15 minutes per IP
app.post('/login', rateLimit({ windowMs: 15 * 60_000, limit: 5 }), async (req, res) => {
  const user = await checkPassword(req.body.email, req.body.password);
  if (!user) return res.status(401).json({ error: 'Wrong email or password' });
  const token = await new SignJWT({ role: user.role }).setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id)).setIssuedAt().setExpirationTime('1h').sign(SECRET);
  res.json({ token });
});

// Identity comes from the verified token only
async function auth(req, res, next) {
  try {
    const { payload } = await jwtVerify(req.get('authorization')?.slice(7) ?? '', SECRET, { algorithms: ['HS256'] });
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch { res.status(401).json({ error: 'unauthorized' }); }
}

// Check 3: ownership on every record
app.get('/documents/:id', auth, async (req, res) => {
  const doc = await db.documents.findById(req.params.id);
  if (!doc || (doc.ownerId !== req.user.id && req.user.role !== 'admin')) {
    return res.status(404).json({ error: 'not found' });   // 404 hides whether it exists
  }
  res.json(doc);
});
```
