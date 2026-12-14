# Google Apps Script + Sheets (the UIF backend)

The four checks for a web app whose server is an Apps Script web app and
whose database is a Google Sheet. Plain Apps Script (V8), no libraries.

## Setup: the secret lives in Script Properties

Run once from the Apps Script editor (never put the value in the code or the
repo):

```js
function setupSecret() {
  const random = () => Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();   // ~110 random chars
  const props = PropertiesService.getScriptProperties();
  props.setProperty('TOKEN_SECRET', random());
  if (!props.getProperty('PIN_PEPPER')) props.setProperty('PIN_PEPPER', random());     // set once, keep forever
}
```

To rotate the token secret (after a leak, or every few months): run it
again. Every existing token stops working and members sign in again. The
`PIN_PEPPER` is created only once: changing it would make every stored PIN
hash invalid, so only replace it together with a PIN reset for everyone.

Spreadsheet sharing (check 1): the sheet is shared with **no one** but the
owner. The web app runs **as the owner** ("Execute as: Me"), so only the
script can read the sheet, and the script decides what each member gets.

## Signed tokens (HMAC-SHA256, JWT-style)

```js
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;   // 7 days

function b64url_(bytesOrString) {
  return Utilities.base64EncodeWebSafe(bytesOrString).replace(/=+$/, '');
}
function fromB64url_(s) {
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))).getDataAsString();
}
function hmac_(data) {
  const secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET');
  if (!secret) throw new Error('TOKEN_SECRET not set');
  return b64url_(Utilities.computeHmacSha256Signature(data, secret));
}
// Constant-time compare so the signature can't be guessed byte by byte.
function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function signToken_(memberId, role) {
  const header = b64url_(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url_(JSON.stringify({ sub: String(memberId), role, iat: now, exp: now + TOKEN_TTL_SECONDS }));
  return `${header}.${payload}.${hmac_(header + '.' + payload)}`;
}

// Returns { sub, role } or null. Never trust anything else from the client.
function verifyToken_(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  let h;
  try { h = JSON.parse(fromB64url_(header)); } catch (e) { return null; }
  if (h.alg !== 'HS256') return null;                              // fixed algorithm: no "none", no swaps
  if (!safeEqual_(sig, hmac_(header + '.' + payload))) return null; // edited payload -> different signature -> 401
  let p;
  try { p = JSON.parse(fromB64url_(payload)); } catch (e) { return null; }
  if (!p.exp || p.exp < Math.floor(Date.now() / 1000)) return null; // expired
  return { sub: p.sub, role: p.role };
}
```

## Login with a rate limit (check 4)

```js
const MAX_FAILS = 5;
const LOCK_SECONDS = 15 * 60;

function login_(memberId, pin, deviceId) {
  const cache = CacheService.getScriptCache();
  const keys = [`fail:id:${memberId}`, `fail:dev:${deviceId || 'none'}`];
  const fails = keys.map((k) => Number(cache.get(k) || 0));
  if (fails.some((n) => n >= MAX_FAILS)) {
    return { ok: false, error: 'অনেকবার ভুল হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।' };   // too many tries
  }
  const member = findMember_(memberId);                       // server-side lookup
  const ok = member && checkPin_(pin, member.pinHash, member.salt);
  if (!ok) {
    keys.forEach((k, i) => cache.put(k, String(fails[i] + 1), LOCK_SECONDS));
    return { ok: false, error: 'আইডি বা পিন ভুল।' };            // generic: don't say which part was wrong
  }
  keys.forEach((k) => cache.remove(k));
  return { ok: true, token: signToken_(member.id, member.role) };
}

// Store PINs hashed, never in plain text. A 4-6 digit PIN has at most a
// million values, so a plain or single SHA-256 hash is cracked instantly if the
// sheet leaks. Two defences: a server-only pepper (the sheet alone is useless
// without it) and repeated HMAC rounds (each guess costs more).
// Apps Script has no bcrypt/scrypt; with Supabase or Firebase Auth use theirs.
const PIN_HASH_ROUNDS = 300;
function hashPin_(pin, salt) {
  const pepper = PropertiesService.getScriptProperties().getProperty('PIN_PEPPER');
  if (!pepper) throw new Error('PIN_PEPPER not set');
  const key = Utilities.newBlob(pepper).getBytes();
  let h = Utilities.computeHmacSha256Signature(Utilities.newBlob(salt + ':' + pin).getBytes(), key);
  for (let i = 1; i < PIN_HASH_ROUNDS; i++) h = Utilities.computeHmacSha256Signature(h, key);
  return b64url_(h);
}
// Give each member a random salt when the PIN is set: Utilities.getUuid()
function checkPin_(pin, pinHash, salt) {
  return typeof pin === 'string' && pinHash && safeEqual_(hashPin_(pin, salt), pinHash);
}
```

CacheService entries can be evicted early under load; for a hard limit that
must never reset, keep the counters in a protected sheet or Script
Properties instead (with `LockService` around the update).

## Every request: identity from the token, ownership on the server (check 3)

```js
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad request' }, 400); }

  if (body.action === 'login') return json_(login_(body.memberId, body.pin, body.deviceId));

  const user = verifyToken_(body.token);
  if (!user) return json_({ ok: false, error: 'unauthorized' }, 401);

  switch (body.action) {
    case 'myStatement':
      return json_({ ok: true, rows: rowsForMember_(user.sub) });       // only this member's rows
    case 'memberStatement':                                              // admin-only action
      if (user.role !== 'admin') return json_({ ok: false, error: 'forbidden' }, 403);
      return json_({ ok: true, rows: rowsForMember_(String(body.memberId)) });
    default:
      return json_({ ok: false, error: 'unknown action' }, 400);
  }
}

// Check 1 for Sheets: read on the server, return only the owner's rows.
function rowsForMember_(memberId) {
  const values = SpreadsheetApp.getActive().getSheetByName('Ledger').getDataRange().getValues();
  const [head, ...rows] = values;
  const col = head.indexOf('MemberId');
  return rows.filter((r) => String(r[col]) === String(memberId))
             .map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

function json_(obj, status) {
  // Apps Script web apps always answer HTTP 200; put the status in the body.
  return ContentService.createTextOutput(JSON.stringify({ status: status || 200, ...obj }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

Note the shape: `myStatement` never accepts a member id from the client.
The id comes from the verified token. A client that sends `memberId: 43`
still only gets its own rows.

## Client side (the PWA)

```js
// Keep the token, send it with every call. The token is not a secret from its
// own user (they can read it), but it must not leak to other sites.
async function api(action, data = {}) {
  const token = localStorage.getItem('uif_token');
  const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action, token, ...data }) });
  const out = await res.json();
  if (out.status === 401) { localStorage.removeItem('uif_token'); showLogin(); }
  return out;
}
```

- `API_URL` (the web app URL) is public; that is fine. Nothing else secret
  goes in the client.
- Render data with `textContent`, not `innerHTML`, so a name like
  `<img onerror=...>` in the sheet can't run code.
- In the APK's WebView, load only your own origin and keep JavaScript
  interfaces off unless needed.

## Quick audit for UIF

1. Spreadsheet sharing: owner only? Web app "Execute as: Me", "Who has
   access" as intended?
2. `git grep` the repo and the built APK for keys and secrets (see SKILL.md).
3. Every action in `doPost`/`doGet`: identity from `verifyToken_`, never from
   a client field; admin actions check `role` on the server.
4. Login/PIN: rate-limited per member and per device; PINs hashed with salt,
   server-only pepper and repeated rounds (never plain or a single SHA-256).
5. Tokens: signed, `exp` checked, secret in Script Properties, `alg` fixed.
