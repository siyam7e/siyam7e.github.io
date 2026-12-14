# How a signed token (JWT) works

```
eyJhbGciOiJIUzI1NiJ9 . eyJpZCI6NDIsInJvbGUiOiJ1c2VyIn0 . x9Fq2kTz...
       header                     payload                signature
  {"alg":"HS256"}          {"id":42,"role":"user"}     HMAC(header.payload, SECRET)
```

1. **You log in.** The server checks the password.
2. **The server signs the payload with its SECRET** (HS256 = HMAC-SHA256)
   and gives you the token.
3. **The token is yours.** The app sends it with every request.
4. **On every request the server signs the payload again** with the same
   SECRET and compares: same signature → trusted.
5. **Anyone can read the payload.** It is base64url, not encryption. Paste a
   token into any decoder and you see `id` and `role`.
6. **But no one can sign it without the SECRET.** If an attacker changes
   `role: "user"` to `"admin"`, the server's new signature differs from the
   one in the token → **401 Unauthorized**.
7. **The SECRET never leaves the server.**

## Rules

- Verify the signature on **every** request, before reading any field.
- Fix the algorithm on the server (`HS256` or `RS256`); reject `alg: "none"`
  and never let the token choose.
- Always set and check `exp` (and `iat`/`nbf` if used). Short-lived access
  tokens (15-60 min) plus refresh tokens for long sessions; for a small app a
  7-day token with a "sign out everywhere" (rotate the secret) is acceptable.
- Never put secrets or private data in the payload (it's readable). An id
  and a role are fine.
- The secret: long and random (32+ bytes), stored in server config, rotated
  after any leak.
- Compare signatures in constant time.
- Storing the token: an `HttpOnly; Secure; SameSite` cookie is safest against
  XSS. In a PWA or WebView that calls a different origin (like Apps
  Script), `localStorage` is common; then XSS prevention (no `innerHTML`
  with data) is essential.
- Logging out on the client only deletes the copy; the token stays valid
  until `exp`. For real revocation keep a server-side deny list or a per-user
  "token version" in the payload.

## Use a library where one exists

Node: `jose` or `jsonwebtoken` (with `algorithms: ['HS256']` set).
Python: `PyJWT` (with `algorithms=["HS256"]`). Apps Script has no package
manager, so `apps-script.md` shows a small, tested HS256 implementation.
