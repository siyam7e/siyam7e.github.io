---
name: launch-security-audit
description: A five-pass security audit to run on an app before launch and after every major feature - (1) leaked secrets, (2) personal data flow, (3) pre-deploy production checks, (4) deep audit of auth, payments and input handling, (5) an attacker's-perspective review - each ending in a report of what was found, where, and what was fixed. Covers web apps, PWAs, Android APKs, Supabase, Firebase, Google Apps Script, Node/Express and Next.js. Use when the user asks for a security audit, says the app is about to launch or go live, adds login, payments, uploads or a new API, or asks "is my app safe?". For the four basic checks and ready code (RLS, keys, ownership, rate limits, tokens) see app-security-basics.
---

# Launch security audit (five passes)

Run the five passes **in order**, one at a time. Each pass ends with a written
report so the user can see what was checked and changed instead of trusting
it blindly. Fix what you can in the code; list what needs a human (dashboard
settings, rotating keys, a decision).

Use `app-security-basics` for the background and ready-made code (Row Level
Security, server-only keys, ownership checks, rate limits, signed tokens).

**Ground rules**

- Read the actual code and config; never audit from memory or file names.
- Test only systems the user owns, with the user's own test accounts.
- Real secrets you find: never print the full value back; show the first
  4 characters and where it is.
- This audit catches the mistakes behind most breaches in AI-built apps, but
  it is not a replacement for a professional review. For apps that handle
  real money or sensitive data at scale, say so in the final report.

---

## Pass 1: Secret leak prevention

*Idea from Gitleaks.* Goal: no secret in source code, built files, the APK,
logs or git history.

1. **Find every secret.** API keys, passwords, tokens, database URLs,
   signing secrets, OAuth client secrets, service-account files. Look in
   source, config, comments, test files, built output (`dist/`, `build/`, the
   APK's assets) and `git log -p`. If `gitleaks` is installable, run
   `gitleaks detect --source . -v` (and `gitleaks detect --log-opts="--all"`
   for history); otherwise use the `git grep` patterns in app-security-basics.
2. **Classify each one.**
   - Public by design (may stay in the client): Supabase URL and anon /
     publishable key *only if RLS is on for every table*, Stripe publishable
     key, Firebase web config, a Maps key restricted by domain.
   - Server only: Supabase service_role / secret key, Stripe secret key,
     database connection strings (Postgres, MongoDB), JWT/HMAC signing
     secrets, OAuth client secrets, OpenAI/SendGrid/Twilio/AWS keys.
3. **Move server secrets** to environment variables or the platform's secret
   store (Apps Script Script Properties, Supabase Edge Function secrets,
   Vercel/Netlify env). The code reads them; no literal remains.
4. **Frontend exposure.** Any variable with a client prefix reaches the
   browser: `NEXT_PUBLIC_`, `REACT_APP_`, `VITE_`, `EXPO_PUBLIC_`,
   `PUBLIC_`. No server secret may use these prefixes.
5. **Ignore and document.** `.env` (and `.env.*` except `.env.example`) in
   `.gitignore`; a `.env.example` listing every variable with placeholders.
6. **Logs and responses.** No `console.log`, error handler or API response
   prints secrets, tokens or connection strings.
7. **History.** A secret that was ever committed is still in git history and
   in any clone: it must be **rotated** (new value, old one revoked), not
   just deleted. Tell the user which ones and where to rotate them.

**Report:** a table of every secret found: type, location (file:line or
"git history, commit abc123"), public or server-only, action taken, needs
rotation yes/no.

---

## Pass 2: Personal data flow

*Idea from Bearer.* Goal: know where personal data enters, travels and ends
up, and keep it out of places it doesn't belong.

1. **Map collection points.** Every place the app takes personal data: names,
   emails, phones, member/national ids, addresses, dates of birth, payment
   details, passwords/PINs, IP and device info, uploaded files. For each:
   where it is stored and where it is sent.
2. **Logs.** Remove personal data and tokens from every log, `console.log`,
   error report and analytics event; replace with `[REDACTED]` or drop the
   line.
3. **Third parties.** For every SDK and API (analytics, crash reporting,
   email/SMS, payments, AI APIs): list exactly which fields are sent and strip
   what the service doesn't need.
4. **Passwords and PINs.** Stored only as slow, salted hashes: bcrypt,
   scrypt or Argon2 (Supabase/Firebase Auth do this for you). Never plain
   text, never MD5 or a single SHA-256. Never logged, never returned by an
   API. Short PINs can be guessed from any hash, so also keep a server-only
   pepper and strict attempt limits (see app-security-basics).
5. **Browser storage.** Sensitive cookies: `HttpOnly; Secure; SameSite`.
   No personal data in `localStorage`/`sessionStorage` beyond what the
   screen needs (any script on the page can read it). A session token there
   is a known trade-off for PWAs; then XSS prevention is mandatory.
6. **API responses.** Each endpoint returns only the fields the screen
   needs: no password hashes, no other users' rows, no internal-only fields.
7. **Deletion.** A way for a user (or an admin on request) to delete or
   anonymise their personal data, and a note of what must be kept for legal
   or accounting reasons.

**Report:** a data map (data → collected at → stored in → sent to), then
the list of fixes.

---

## Pass 3: Pre-deploy production checks

*Idea from the ECC production-audit skill.* Goal: nothing debug-only or
fragile reaches production.

1. **Configuration.** Every required environment variable is read in one
   place; the app refuses to start (or the function fails loudly) if a
   critical one is missing.
2. **Debug leftovers.** Remove debugging `console.log`s, commented-out code,
   hard-coded test accounts, test/seed/debug/backdoor endpoints, and
   TODO/FIXME notes about unfinished security. Debug mode off by default.
3. **Errors.** Clients get a generic message and a reference id; stack
   traces, SQL, file paths and server details go to server logs only.
4. **Security headers** on every HTML/API response:
   `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (or CSP
   `frame-ancestors 'none'`), `Strict-Transport-Security: max-age=31536000`,
   a `Content-Security-Policy` that allows scripts only from your own origin
   and the CDNs you actually use, `Referrer-Policy: strict-origin-when-cross-origin`.
   Express: `helmet`. Hosts that can't set headers (GitHub Pages, Apps Script
   HTML) → put the CSP in a `<meta http-equiv="Content-Security-Policy">`
   tag and note which headers are impossible there.
5. **Rate limits** on login, sign-up, password reset, OTP and "send code":
   at least 5 login attempts per minute per IP and per account, 3 password
   resets per hour.
6. **CORS.** Not `*` unless the API is truly public; allow only your own
   front-end origin(s).
7. **Database.** TLS in production, no default credentials, no database port
   open to the internet, backups on.

**Report:** every check with PASS / FAIL / N/A and what was fixed.

---

## Pass 4: Deep audit of critical logic

*Idea from Trail of Bits' skills.* First write one sentence describing what
the app has, e.g. "Member login with ID and PIN, monthly ledger, admin
panel; no online payments." Then audit those paths.

**Authentication and authorisation**
- Every protected route/function checks the session or token first.
- No IDOR: no endpoint takes a user/record id from the client and returns it
  without checking ownership or role on the server.
- Password/PIN reset tokens: random, single-use, tied to one user, expire
  within 15 minutes.
- Tokens: strong secret, fixed algorithm, expiry, and a way to revoke on
  logout or compromise.

**Payments and money** (if any)
- The server calculates totals, fees, discounts and balances itself; never
  trust amounts, quantities or discounts from the request.
- Verify payment-provider webhook signatures (Stripe, Razorpay, bKash, SSLCommerz).
- Grant paid access or mark a payment complete only after server-side
  verification with the provider.
- Ledger entries are append-only or audited; no client can edit amounts.

**Input handling**
- SQL: parameterised queries only, never string-built SQL.
- XSS: user data is rendered with `textContent` / escaped templates, never
  raw `innerHTML`; rich text goes through a sanitiser (DOMPurify).
- Formula injection: values written to Google Sheets/CSV that start with
  `=`, `+`, `-`, `@` are prefixed with `'`.
- Uploads: check type and size on the server, rename files, store them on a
  separate domain/bucket without execute permission.

**Report:** for each issue: what it is, where (file:line), how an attacker
would use it, the exact fix, and whether it was applied.

---

## Pass 5: Attacker's-perspective review

*Idea from the ECC security-review skill.* Try to break your own app (own
accounts, own environment):

1. **ID manipulation.** Change every user/order/document id in URLs and
   request bodies. Do you get someone else's data?
2. **Login bypass.** Call every endpoint with no token, an expired token and
   a malformed one. Look for default or test admin accounts.
3. **Privilege escalation.** As a normal user, call admin endpoints directly
   and edit your role in the token or local storage. Role checks must be on
   the server, not just hidden buttons.
4. **Feature abuse.** Mass sign-ups, message spam, storage-filling uploads,
   API flooding, unlimited promo/referral use.
5. **Content injection.** Put `<img src=x onerror=alert(1)>` and SQL quotes
   into every text field: names, comments, search, file names.
6. **Internal exposure.** Reachable `.env`, `.git/`, source maps, admin or
   database panels, API docs meant to be internal, verbose health checks,
   secrets in error messages. On static hosts (GitHub Pages) check that no
   private file sits in the published folder.
7. **Business logic.** Negative amounts, repeated discounts, self-referral,
   restarting trials, double-submitting a payment or withdrawal.

Fix data theft and unauthorised access first, abuse and logic flaws second.

**Report:** each finding with the attack, the damage, and the fix.

**Re-run Pass 5 after every major feature update:** new code is new attack
surface.

---

## Final report

```
Security audit: <app>, <date>
App: <one-sentence description from pass 4>

Pass 1 Secrets ........ N found, N moved, N to rotate (list)
Pass 2 Personal data .. map attached, N fixes
Pass 3 Production ..... N/7 pass (list fails)
Pass 4 Critical logic . N issues (N critical)
Pass 5 Attacker view .. N issues

Needs you (can't be done in code): rotate keys X, Y; enable RLS on table Z;
turn on CAPTCHA; ...
Not covered: <what this audit can't check, e.g. infrastructure, social engineering>
Recommendation: <ship / fix first / get a professional review>
```

## UIF notes (Bengali PWA + Android APK; Google Apps Script + Sheets, moving to Supabase)

- Pass 1: also unzip the APK (`unzip -l app.apk`, then search `assets/`) and
  check the published GitHub Pages files; everything there is public.
- Pass 2: member names, phone numbers and amounts are personal and
  financial data; keep them out of logs and out of `localStorage` beyond the
  current member's own data.
- Pass 3: GitHub Pages can't set response headers, so use a CSP `<meta>`
  tag; Apps Script responses can't set custom headers or CORS rules, so the
  token check in every request is the real protection.
- Pass 4: the ledger and balances must be calculated on the server (Apps
  Script / Postgres), never from client-sent totals.
- During the Supabase move: run Pass 1 and Pass 5 again once the app talks
  to Supabase; the `service_role` key must not appear anywhere in the PWA
  or APK.

Source: "5 Security Checks Before You Launch Your App" by Mayank Shah
(@mayankshah_ai, free resource v1.1), which bases each check on an
open-source tool: Gitleaks, Bearer, ECC production-audit, Trail of Bits
skills and ECC security-review. Rewritten here as instructions for Claude,
with the report formats, platform notes and UIF notes added.
