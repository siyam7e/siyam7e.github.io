---
name: app-security-basics
description: The four security checks every app needs before launch, especially apps built with AI help - lock rows per user (Row Level Security or its equivalent), keep secret keys on the server, check ownership on every request, and rate-limit login - plus how signed tokens (JWT/HMAC) stop users from faking who they are. Includes a step-by-step audit and ready code for Google Apps Script + Sheets (the UIF app's backend), Supabase, Firebase and plain Node. Use before launching or updating an app, when adding login, an API, a database or a new data screen, when the user asks "is my app secure?", or when reviewing code that reads user data or handles keys or tokens.
---

# App security basics

AI tools build the login, the database and the screens, and the app looks
ready. What they often forget is the lock on the door: an app can look
finished while anyone can read everyone's data. Run these checks before
every launch and every update that touches data, login or keys.

For a full five-pass audit before launch (secrets, personal data,
production checks, deep logic, attacker's view) use `launch-security-audit`.

Code:
- `references/apps-script.md`: Google Apps Script + Sheets (UIF's current backend)
- `references/supabase.md`: Supabase keys, RLS policies for members/admins, and
  the step-by-step migration from Google Sheets (UIF's planned backend)
- `references/other-stacks.md`: Firebase and plain Node
- `references/jwt.md`: how signed tokens work

## The four checks

### 1. Lock every row to its owner (Row Level Security)

*Without it, anyone can read the whole database.*

- Supabase: turn on **Row Level Security** for every table and add a policy
  like `auth.uid() = user_id`. A table with RLS off is public to anyone who
  has the anon key, and the anon key is always in the app.
- Firebase: Security Rules that check `request.auth.uid` on every path;
  never `allow read, write: if true`.
- Google Sheets / Apps Script (UIF): the browser must never receive the
  whole sheet. The script reads the sheet on the server and returns only
  the rows that belong to the signed-in member. The spreadsheet itself is
  shared with no one except the owner.

### 2. Secret keys only on the server

*Anything in the app's code is public: anyone can open DevTools or unzip
the APK and read it.*

- Never put API keys, service-role keys, passwords, signing secrets or
  admin tokens in HTML, JS, the APK or the repository.
- Public-by-design keys are fine in the client (Supabase anon key, Firebase
  web config, Maps browser key restricted by domain), but only because
  checks 1 and 3 protect the data.
- Server secrets live in server config: Apps Script **Script Properties**,
  environment variables, a secrets manager. If a secret was ever committed
  or shipped, rotate it: deleting it from the code is not enough.

### 3. Ownership check on every request

*The most common security mistake: user A changes an id in the request and
gets user B's data (IDOR).*

- The server decides who the user is from the verified session or token,
  never from an id the client sends (`?member=42`, `{ userId: 42 }`).
- Every read and write checks: does this record belong to the signed-in
  user, or does the user's role allow it? If not: 403, and log it.
- Admin-only actions check the role on the server; hiding a button in the
  UI is not a check.

### 4. Rate-limit login (and other sensitive actions)

*Without it, a script can try thousands of passwords or PINs.*

- Limit attempts per account and per device/IP, e.g. 5 failures → wait
  15 minutes, growing with repeats. Same for OTP checks, password reset and
  "send code" buttons.
- Show a generic message ("Wrong ID or password"), not which part was wrong.
- PINs and short codes need stricter limits than long passwords.

### Signed tokens: anyone can read them, no one can fake them

A session token (JWT, or any HMAC-signed token) carries data such as
`{ id: 42, role: "user" }` plus a **signature** the server made with a
**secret** only it knows. Anyone can read the data (it is only encoded, not
encrypted), so never put secrets or private details in it. If someone edits
it (`role: "admin"`), the signature no longer matches and the server answers
**401**. The secret never leaves the server. Details and pitfalls in
`references/jwt.md`.

## How to audit an app

Do this in order and report each item as **PASS / FAIL / NOT APPLICABLE**,
with the file and line for every FAIL and the exact fix.

1. **Map the data.** List every data store (tables, sheets, files, storage
   buckets) and which ones hold personal or financial data.
2. **Check 1, rows.** For each store: who can read it directly, bypassing
   the app? (RLS status, Firebase rules, sheet sharing, bucket privacy.)
3. **Check 2, keys.** Search the client code, the built files, the APK and the
   git history for secrets:
   `git grep -nE "(api[_-]?key|secret|token|password|service_role|private_key|sk-[a-z0-9]|AIza)" -- . ':!*.lock'`
   and `git log -p -S "<suspected key>"`. Classify each hit as public-by-design
   or a real secret.
4. **Check 3, ownership.** For every server endpoint/function: where does the
   user's identity come from? Is every record access filtered or checked by
   that identity? Try it: sign in as A and request B's id.
5. **Check 4, rate limits.** Login, OTP, PIN, password reset, sign-up,
   "send SMS/email": is there a limit, and does it survive a page reload or a
   new device?
6. **Tokens.** Are tokens signed and verified on every request? Do they
   expire? Is the secret long, random and server-only? Is `alg` fixed?
7. **Also check:** HTTPS everywhere; no secrets in logs or error messages;
   input validated on the server; output escaped (no `innerHTML` with user
   data); dependencies up to date.
8. **Fix in order of risk:** anything exposing other people's data first
   (checks 1 and 3), then leaked secrets (rotate them), then rate limits.

Never "test" security against a system you do not own. Test with your own
accounts in your own app.

## Review checklist

- [ ] No data store can be read directly by the public (RLS / rules / sharing)
- [ ] No real secret in client code, APK, repo or git history; leaked ones rotated
- [ ] Server takes identity from the verified token, never from a client-sent id
- [ ] Every read/write checks ownership or role on the server
- [ ] Login, OTP, PIN and reset are rate-limited per account and per device
- [ ] Passwords/PINs stored only as slow salted hashes (bcrypt/scrypt/Argon2, or pepper + rounds in Apps Script)
- [ ] Tokens are signed, verified on every request, expire, and hold no secrets
- [ ] Error messages are generic; nothing sensitive in logs

Sources: short videos "AI se app banwa liya? Launch se pehle 4 checks"
(skillseekho.ai) and "JWT: how the signature works" (CODER.X). The four
checks and the token explanation come from the videos; the audit steps, the
Apps Script/Sheets mapping and the code are added for this skill.
