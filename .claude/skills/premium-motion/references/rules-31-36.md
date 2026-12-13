# Rules 31-36: star rating, one-time code, accordion, password strength, to-do, reactions

Uses the shared tokens from `web.md` (`--spring`, `--ease-out`,
`--ease-in-out`). Contents: Web · React (Framer Motion) · SwiftUI · Compose

---

## Web

### 31 Star rating: fill them in turn

```html
<div class="stars" role="radiogroup" aria-label="Rating">
  <button role="radio" aria-checked="false" aria-label="1 star">★</button>
  <button role="radio" aria-checked="false" aria-label="2 stars">★</button>
  <button role="radio" aria-checked="false" aria-label="3 stars">★</button>
  <button role="radio" aria-checked="false" aria-label="4 stars">★</button>
  <button role="radio" aria-checked="false" aria-label="5 stars">★</button>
</div>
<p class="stars-msg" role="status"></p>
```

```css
.stars button { position: relative; font-size: 32px; border: 0; background: none; color: #334155;
                transition: color 150ms; }
.stars button.is-on { color: #fbbf24; animation: star-pop 450ms var(--spring); }
@keyframes star-pop { 0% { scale: 0.6; } 50% { scale: 1.3; } 100% { scale: 1; } }
.spark { position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px;
         border-radius: 50%; background: #fbbf24; pointer-events: none; }
.stars-msg { opacity: 0; translate: 0 6px; transition: opacity 250ms, translate 250ms var(--ease-out); }
.stars-msg.is-on { opacity: 1; translate: 0 0; }
```

```js
function starRating(root, msgEl, messages = ['', 'Sorry to hear that', 'Thanks', 'Good, thanks!', 'Great, thanks!', 'Amazing, thanks!']) {
  const stars = [...root.querySelectorAll('button')];
  stars.forEach((star, idx) => star.addEventListener('click', () => {
    const n = idx + 1;
    stars.forEach((s, i) => {
      s.setAttribute('aria-checked', String(i === idx));
      s.classList.remove('is-on');
      if (i < n) setTimeout(() => { void s.offsetWidth; s.classList.add('is-on'); }, i * 100); // 100 ms apart
    });
    setTimeout(() => {                                   // sparkles from the tapped star
      for (let k = 0; k < 6; k++) {
        const sp = star.appendChild(Object.assign(document.createElement('span'), { className: 'spark' }));
        const a = (k / 6) * Math.PI * 2;
        sp.animate([{ translate: '0 0', opacity: 1 }, { translate: `${Math.cos(a) * 22}px ${Math.sin(a) * 22}px`, opacity: 0 }],
          { duration: 450, easing: 'ease-out' }).finished.then(() => sp.remove());
      }
      msgEl.textContent = messages[n] ?? '';
      msgEl.classList.add('is-on');
    }, idx * 100 + 150);
  }));
}
```

### 32 One-time code: drop in, then glow

```html
<div class="otp" role="group" aria-label="Verification code">
  <input inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Digit 1">
  <input inputmode="numeric" maxlength="1" aria-label="Digit 2"><input inputmode="numeric" maxlength="1" aria-label="Digit 3">
  <input inputmode="numeric" maxlength="1" aria-label="Digit 4"><input inputmode="numeric" maxlength="1" aria-label="Digit 5">
  <input inputmode="numeric" maxlength="1" aria-label="Digit 6">
</div>
<p class="otp-msg" role="status"></p>
```

```css
.otp { display: flex; gap: 8px; }
.otp input { width: 40px; height: 48px; text-align: center; font-size: 22px; border-radius: 10px;
             border: 1.5px solid #334155; background: #0f172a; color: #fff;
             transition: border-color 200ms, box-shadow 300ms; }
.otp.is-verified input { border-color: #38bdf8; box-shadow: 0 0 0 3px rgb(56 189 248 / .25), 0 0 18px rgb(56 189 248 / .45); }
```

```js
// Paste/autofill of the whole code into the first box drops the digits in one by one.
function otp(root, msgEl, verify) {
  const boxes = [...root.querySelectorAll('input')];
  const fill = async (code) => {
    const digits = code.replace(/\D/g, '').slice(0, boxes.length).split('');
    await Promise.all(digits.map((d, i) => new Promise((done) => setTimeout(() => {
      boxes[i].value = d;
      boxes[i].animate([{ translate: '0 -14px', opacity: 0 }, { translate: '0 0', opacity: 1 }],   // drop in
        { duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' })
        .finished.then(done);
    }, i * 70))));                                                                                 // 70 ms apart
    if (digits.length === boxes.length && await verify(digits.join(''))) {
      root.classList.add('is-verified');                                                           // then glow
      msgEl.textContent = '✓ Verified';
    }
  };
  boxes[0].addEventListener('input', (e) => { if (e.target.value.length > 1) fill(e.target.value); });
  root.addEventListener('paste', (e) => { e.preventDefault(); fill(e.clipboardData.getData('text')); });
  boxes.forEach((b, i) => b.addEventListener('input', () => {                // typing one by one
    if (b.value.length === 1 && i < boxes.length - 1) boxes[i + 1].focus();
    if (boxes.every((x) => x.value)) fill(boxes.map((x) => x.value).join(''));
  }));
  return fill;
}
```

### 33 Accordion: grow, make room

```html
<div class="acc">
  <button class="acc-head" aria-expanded="false" aria-controls="acc-1">Shipping <span class="acc-arrow">⌄</span></button>
  <div class="acc-panel" id="acc-1" hidden><div class="acc-body">Ships in 2-3 days.</div></div>
</div>
```

```css
.acc-arrow { display: inline-block; transition: rotate 300ms var(--ease-in-out); }
.acc-head[aria-expanded="true"] .acc-arrow { rotate: 180deg; }                 /* arrow 180° */
.acc-panel { overflow: hidden; }
```

```js
function accordion(head) {
  const panel = document.getElementById(head.getAttribute('aria-controls'));
  head.addEventListener('click', async () => {
    const open = head.getAttribute('aria-expanded') !== 'true';
    head.setAttribute('aria-expanded', String(open));
    panel.hidden = false;
    const h = panel.scrollHeight;                                 // e.g. 62 px
    panel.getAnimations().forEach((a) => a.cancel());
    const anim = panel.animate(
      [{ height: open ? '0px' : `${h}px`, opacity: open ? 0 : 1 }, { height: open ? `${h}px` : '0px', opacity: open ? 1 : 0 }],
      { duration: open ? 350 : 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });   // rows below slide with it
    await anim.finished;
    if (!open) panel.hidden = true;
  });
}
```

Animating `height` is fine here: it is what pushes the rows below down
smoothly. In Chromium you can also use `interpolate-size: allow-keywords` and
transition `height: auto` on a `<details>` element's `::details-content`.

### 34 Password strength: grade as you type

```html
<input type="password" id="pw-new" aria-describedby="pw-meter-label">
<div class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<p id="pw-meter-label" aria-live="polite"><span class="meter-label">Too short</span> · <span class="meter-count">0 chars</span></p>
```

```css
.meter { display: flex; gap: 6px; }
.meter i { flex: 1; height: 4px; border-radius: 2px; background: #1e293b; position: relative; overflow: hidden; }
.meter i::after { content: ''; position: absolute; inset: 0; background: var(--c, #f43f5e);
                  transform: scaleX(0); transform-origin: left;
                  transition: transform 300ms var(--ease-out), background-color 300ms; }
.meter i.is-on::after { transform: scaleX(1); }
```

```js
const LEVELS = [
  { label: 'Too short', color: '#64748b' },
  { label: 'Weak',      color: '#f97316' },   // red/orange
  { label: 'Fair',      color: '#eab308' },   // yellow
  { label: 'Good',      color: '#84cc16' },
  { label: 'Strong',    color: '#38bdf8' },   // blue
];
function scorePassword(pw) {
  if (pw.length < 4) return 0;
  let s = 1;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return Math.min(4, s);
}
function strengthMeter(input, meter, labelEl, countEl) {
  const segs = [...meter.children];
  input.addEventListener('input', () => {
    const score = scorePassword(input.value), lvl = LEVELS[score];
    segs.forEach((seg, i) => {
      seg.style.setProperty('--c', lvl.color);
      seg.classList.toggle('is-on', i < score);       // 4 segments fill as it gets stronger
    });
    labelEl.textContent = lvl.label;
    labelEl.style.color = lvl.color;
    countEl.textContent = `${input.value.length} chars`;
  });
}
```

Use a real strength estimator (for example zxcvbn) in production; the
animation stays the same.

### 35 To-do: draw, strike, sink

```html
<ul class="todos">
  <li><label><input type="checkbox"><svg class="tick" viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" pathLength="1"/></svg><span class="todo-text">Book the flight</span></label></li>
  <li><label><input type="checkbox"><svg class="tick" viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" pathLength="1"/></svg><span class="todo-text">Call the bank</span></label></li>
</ul>
```

```css
.todos li { list-style: none; }
.todos input { position: absolute; opacity: 0; }
.tick { width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid #475569; vertical-align: middle;
        transition: background-color 150ms, border-color 150ms; }
.tick path { fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
             stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 220ms var(--ease-in-out) 80ms; }
.todo-text { background: linear-gradient(currentColor, currentColor) left 55% / 0% 1.5px no-repeat;
             transition: background-size 250ms var(--ease-in-out) 220ms, opacity 250ms 220ms; }   /* strike after the tick */
input:checked + .tick { background: #38bdf8; border-color: #38bdf8; }
input:checked + .tick path { stroke-dashoffset: 0; }                               /* draw */
input:checked ~ .todo-text { background-size: 100% 1.5px; opacity: 0.55; }         /* strike (470 ms total) */
input:focus-visible + .tick { outline: 2px solid #38bdf8; outline-offset: 2px; }
```

```js
// After the check + strike (470 ms), the row sinks to the bottom; the others move up.
function todoList(list) {
  list.addEventListener('change', (e) => {
    if (!e.target.matches('input[type="checkbox"]') || !e.target.checked) return;
    const row = e.target.closest('li');
    setTimeout(() => {
      const rows = [...list.children];
      const first = new Map(rows.map((r) => [r, r.getBoundingClientRect().top]));
      list.append(row);                                            // move to the bottom
      rows.forEach((r) => {                                        // FLIP: animate from old place
        const dy = first.get(r) - r.getBoundingClientRect().top;
        if (dy) r.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }],
          { duration: 400, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      });
    }, 470);
  });
}
```

### 36 Reactions: pop, grow, fly

```html
<div class="message">Where are you? <span class="message-reaction" aria-live="polite"></span></div>
<div class="react-bar" role="toolbar" aria-label="React" hidden>
  <button aria-label="Love">❤️</button><button aria-label="Laugh">😂</button><button aria-label="Wow">😮</button>
  <button aria-label="Sad">😢</button><button aria-label="Like">👍</button>
</div>
```

```css
.message { position: relative; }
.message-reaction { position: absolute; right: -6px; bottom: -10px; font-size: 16px; }
.react-bar { display: flex; gap: 4px; padding: 6px; border-radius: 999px; background: #1e293b; }
.react-bar[hidden] { display: none; }
.react-bar button { font-size: 24px; border: 0; background: none; transition: scale 200ms var(--spring), translate 200ms var(--spring); }
.react-bar button.is-hover { scale: 1.6; translate: 0 -8px; }                     /* hovered one grows 1.6x */
```

```js
function reactions(message, bar) {
  const items = [...bar.querySelectorAll('button')];
  const open = () => {
    bar.hidden = false;
    items.forEach((b, i) => b.animate([{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }],
      { duration: 350, delay: i * 70, fill: 'backwards',                          // pop in, 70 ms apart
        easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' }));
    items[0].focus();
  };
  bar.addEventListener('pointerover', (e) => items.forEach((b) => b.classList.toggle('is-hover', b === e.target.closest('button'))));
  bar.addEventListener('pointerleave', () => items.forEach((b) => b.classList.remove('is-hover')));
  bar.addEventListener('click', async (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const target = message.querySelector('.message-reaction');
    const a = btn.getBoundingClientRect(), b = target.getBoundingClientRect();
    const fly = document.body.appendChild(Object.assign(document.createElement('span'), { textContent: btn.textContent }));
    fly.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;font-size:24px;pointer-events:none;z-index:1000`;
    bar.hidden = true;
    await fly.animate([                                                                // flies to the message
      { transform: 'translate(0,0) scale(1.6)' },
      { transform: `translate(${(b.left - a.left) / 2}px, ${Math.min(0, b.top - a.top) - 30}px) scale(1.2)`, offset: 0.45 },
      { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(0.7)` },
    ], { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).finished;
    fly.remove();
    target.textContent = btn.textContent;
    target.animate([{ scale: 1.4 }, { scale: 1 }], { duration: 250, easing: 'ease-out' });
  });
  return open;   // call open() on long press of the message (see rule 28)
}
```

### Reduced motion (web)

```css
@media (prefers-reduced-motion: reduce) {
  .stars button.is-on { animation: none; }
  .tick path, .todo-text, .meter i::after, .acc-arrow, .react-bar button { transition-duration: 0ms !important; transition-delay: 0ms !important; }
}
```

---

## React (Framer Motion)

```jsx
import { motion, AnimatePresence, useAnimate } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

const spring = { type: 'spring', stiffness: 400, damping: 15 };

// 31 Star rating
export function StarRating({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button key={n} role="radio" aria-checked={value === n} aria-label={`${n} stars`}
          onClick={() => onChange(n)} style={{ fontSize: 32, border: 0, background: 'none' }}
          animate={{ color: n <= value ? '#fbbf24' : '#334155', scale: n <= value ? [0.6, 1.3, 1] : 1 }}
          transition={{ delay: n <= value ? (n - 1) * 0.1 : 0, duration: 0.45 }}>★</motion.button>   // 100 ms apart
      ))}
    </div>
  );
}

// 32 One-time code: pass the digits; they drop in 70 ms apart, then glow when verified
export function OtpBoxes({ digits, verified }) {
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {Array.from({ length: 6 }, (_, i) => (
        <motion.div key={i}
          animate={{ boxShadow: verified ? '0 0 18px rgba(56,189,248,.45)' : '0 0 0 rgba(0,0,0,0)', borderColor: verified ? '#38bdf8' : '#334155' }}
          style={{ width: 40, height: 48, display: 'grid', placeItems: 'center', border: '1.5px solid', borderRadius: 10 }}>
          <AnimatePresence>
            {digits[i] && (
              <motion.span key={digits[i] + i} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                transition={{ ...spring, delay: i * 0.07 }}>{digits[i]}</motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      ))}
    </div>
  );
}

// 33 Accordion
export function Accordion({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {title} <motion.span style={{ display: 'inline-block' }} animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3 }}>⌄</motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="panel" style={{ overflow: 'hidden' }}
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// 34 Password strength (scorePassword and LEVELS as in the web section)
export function StrengthMeter({ score, levels }) {
  const lvl = levels[score];
  return (
    <div>
      <div style={{ display: 'flex', gap: 6 }} aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: '#1e293b', overflow: 'hidden' }}>
            <motion.div style={{ height: '100%', originX: 0 }}
              animate={{ scaleX: i < score ? 1 : 0, backgroundColor: lvl.color }} transition={{ duration: 0.3 }} />
          </div>
        ))}
      </div>
      <p aria-live="polite" style={{ color: lvl.color }}>{lvl.label}</p>
    </div>
  );
}

// 35 To-do: draw + strike, then the row sinks (layout animation)
export function TodoList({ todos, onToggle }) {
  const sorted = [...todos].sort((a, b) => Number(a.doneAt != null) - Number(b.doneAt != null) || (a.doneAt ?? 0) - (b.doneAt ?? 0));
  return (
    <ul>
      {sorted.map((t) => (
        <motion.li key={t.id} layout transition={{ layout: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }} style={{ listStyle: 'none' }}>
          <label>
            <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} style={{ position: 'absolute', opacity: 0 }} />
            <svg viewBox="0 0 16 16" width={18} height={18}>
              <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth={2}
                animate={{ pathLength: t.done ? 1 : 0 }} transition={{ duration: 0.22, delay: 0.08 }} />
            </svg>
            <span style={{ position: 'relative' }}>
              {t.title}
              <motion.span style={{ position: 'absolute', left: 0, top: '55%', height: 1.5, width: '100%', background: 'currentColor', originX: 0 }}
                animate={{ scaleX: t.done ? 1 : 0 }} transition={{ duration: 0.25, delay: 0.22 }} />
            </span>
          </label>
        </motion.li>
      ))}
    </ul>
  );
}
// onToggle: mark done at once (draw + strike), then set doneAt after 470 ms so the row sinks:
// setTodos(ts => ts.map(t => t.id === id ? { ...t, done: !t.done, doneAt: null } : t));
// setTimeout(() => setTodos(ts => ts.map(t => t.id === id && t.done ? { ...t, doneAt: Date.now() } : t)), 470);

// 36 Reactions: pop in 70 ms apart, hovered one grows 1.6x, picked one flies (layoutId)
export function Reactions({ emojis, picked, onPick, open }) {
  const [hover, setHover] = useState(null);
  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div role="toolbar" aria-label="React" style={{ display: 'flex', gap: 4 }}
            exit={{ opacity: 0, scale: 0.9 }}>
            {emojis.map((e, i) => (
              <motion.button key={e} aria-label={e} onPointerEnter={() => setHover(e)} onPointerLeave={() => setHover(null)}
                onClick={() => onPick(e)} layoutId={`reaction-${e}`}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: hover === e ? 1.6 : 1, y: hover === e ? -8 : 0, opacity: 1 }}
                transition={{ ...spring, delay: hover ? 0 : i * 0.07 }}
                style={{ fontSize: 24, border: 0, background: 'none' }}>{e}</motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <div style={{ position: 'relative' }}>
        Where are you?
        {picked && <motion.span layoutId={`reaction-${picked}`} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'absolute', right: -6, bottom: -10 }}>{picked}</motion.span>}
      </div>
    </>
  );
}
// onPick(e): setPicked(e); setOpen(false) in the same update so the shared layoutId flies.
```

---

## SwiftUI

```swift
// 31 Star rating: fill in turn, 100 ms apart
HStack {
    ForEach(1...5, id: \.self) { n in
        Image(systemName: n <= rating ? "star.fill" : "star")
            .foregroundStyle(n <= rating ? .yellow : .gray)
            .scaleEffect(n <= rating ? 1 : 0.9)
            .symbolEffect(.bounce, value: n <= rating)
            .animation(.spring(duration: 0.45, bounce: 0.5).delay(Double(n - 1) * 0.1), value: rating)
            .onTapGesture { rating = n }
            .accessibilityLabel("\(n) stars").accessibilityAddTraits(n == rating ? .isSelected : [])
    }
}

// 32 One-time code: digits drop in 70 ms apart, then glow
ForEach(0..<6) { i in
    Text(i < code.count ? String(Array(code)[i]) : " ")
        .offset(y: i < shown ? 0 : -14).opacity(i < shown ? 1 : 0)
        .animation(.spring(duration: 0.4, bounce: 0.35).delay(Double(i) * 0.07), value: shown)
        .frame(width: 40, height: 48)
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(verified ? .cyan : .gray.opacity(0.4), lineWidth: 1.5))
        .shadow(color: verified ? .cyan.opacity(0.5) : .clear, radius: 9)
}
// TextField with .textContentType(.oneTimeCode) feeds `code`; set shown = code.count, then verified = true.

// 33 Accordion: DisclosureGroup animates already; customise the arrow:
DisclosureGroup(isExpanded: $open.animation(.spring(duration: 0.35, bounce: 0.15))) { Text("Ships in 2-3 days.") } label: { Text("Shipping") }

// 34 Password strength
HStack(spacing: 6) {
    ForEach(0..<4) { i in
        Capsule().fill(Color.gray.opacity(0.2)).frame(height: 4)
            .overlay(alignment: .leading) {
                Capsule().fill(level.color).scaleEffect(x: i < score ? 1 : 0, anchor: .leading)
            }
    }
}
.animation(.easeOut(duration: 0.3), value: score)

// 35 To-do: draw + strike, then sink
Text(todo.title).strikethrough(todo.done)                // strike
    .animation(.easeInOut(duration: 0.25).delay(0.22), value: todo.done)
// after 0.47 s: withAnimation(.spring(duration: 0.4, bounce: 0.1)) { todos.sort { !$0.done && $1.done } }

// 36 Reactions: pop in 70 ms apart, hovered 1.6x, picked flies (matchedGeometryEffect)
ForEach(Array(emojis.enumerated()), id: \.offset) { i, e in
    Text(e).font(.title)
        .scaleEffect(hovered == e ? 1.6 : (barShown ? 1 : 0))
        .animation(.spring(duration: 0.35, bounce: 0.4).delay(barShown && hovered == nil ? Double(i) * 0.07 : 0), value: barShown)
        .matchedGeometryEffect(id: e, in: ns, isSource: picked != e)
}
```

---

## Jetpack Compose

```kotlin
// 31 Star rating
Row(Modifier.selectableGroup()) {
    (1..5).forEach { n ->
        val on = n <= rating
        val scale = remember { Animatable(1f) }
        LaunchedEffect(rating) {
            if (on) { delay((n - 1) * 100L); scale.snapTo(0.6f); scale.animateTo(1f, spring(dampingRatio = 0.35f)) }  // 100 ms apart
        }
        Icon(if (on) Icons.Filled.Star else Icons.Outlined.StarBorder, "$n stars",
            tint = if (on) Color(0xFFFBBF24) else Color.Gray,
            modifier = Modifier.graphicsLayer { scaleX = scale.value; scaleY = scale.value }
                .selectable(selected = rating == n, onClick = { rating = n }, role = Role.RadioButton))
    }
}

// 32 One-time code: drop in 70 ms apart, then glow
code.forEachIndexed { i, ch ->
    val y = remember { Animatable(-14f) }
    LaunchedEffect(ch) { delay(i * 70L); y.animateTo(0f, spring(dampingRatio = 0.5f)) }
    Text(ch.toString(), Modifier.offset { IntOffset(0, y.value.dp.roundToPx()) })
}
// Box border: animateColorAsState(if (verified) Color(0xFF38BDF8) else Color(0xFF334155))

// 33 Accordion
val rotation by animateFloatAsState(if (open) 180f else 0f, label = "arrow")
Column {
    Row(Modifier.clickable { open = !open }) { Text("Shipping"); Icon(Icons.Default.ExpandMore, null, Modifier.rotate(rotation)) }
    AnimatedVisibility(open, enter = expandVertically(tween(350, easing = Motion.EaseOut)) + fadeIn(),
                       exit = shrinkVertically(tween(250)) + fadeOut()) { Text("Ships in 2-3 days.") }
}

// 34 Password strength
val color by animateColorAsState(levels[score].color, tween(300), label = "c")
Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
    repeat(4) { i ->
        val fill by animateFloatAsState(if (i < score) 1f else 0f, tween(300, easing = Motion.EaseOut), label = "s$i")
        Box(Modifier.weight(1f).height(4.dp).background(Color(0xFF1E293B), CircleShape)) {
            Box(Modifier.fillMaxHeight().fillMaxWidth(fill).background(color, CircleShape))
        }
    }
}

// 35 To-do: tick + strike, then sink with animateItem
LazyColumn { items(todos.sortedBy { it.doneAt ?: 0L }, key = { it.id }) { t ->
    TodoRow(t, Modifier.animateItem(placementSpec = tween(400, easing = Motion.EaseOut)))
} }
// strike: drawWithContent { drawContent(); drawLine(color, Offset(0f, size.height * 0.55f),
//          Offset(size.width * strike, size.height * 0.55f), 1.5.dp.toPx()) } with strike animated 0 -> 1 (250 ms, 220 ms delay)
// set doneAt 470 ms after checking so the row sinks after the strike

// 36 Reactions: pop in 70 ms apart, hovered 1.6x
emojis.forEachIndexed { i, e ->
    val pop = remember { Animatable(0f) }
    LaunchedEffect(open) { if (open) { delay(i * 70L); pop.animateTo(1f, spring(dampingRatio = 0.45f)) } else pop.snapTo(0f) }
    val hover by animateFloatAsState(if (hovered == e) 1.6f else 1f, spring(dampingRatio = 0.5f), label = "h$i")
    Text(e, fontSize = 24.sp, modifier = Modifier.graphicsLayer { scaleX = pop.value * hover; scaleY = scaleX })
}
// fly to the message: SharedTransitionLayout + Modifier.sharedElement(rememberSharedContentState("r-$e"), ...)
```
