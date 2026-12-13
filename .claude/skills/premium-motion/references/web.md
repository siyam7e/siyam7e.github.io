# Premium motion: plain CSS + JavaScript

Rules 01-12, in order. No libraries. Works in current Chrome, Safari, Firefox and Edge.
Everything moves with `transform` and `opacity` only.

## Shared tokens

Put these once in your stylesheet and reuse them.

```css
:root {
  /* 05 fast-then-slow */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  /* 06 drawing strokes */
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  /* 03 overshoot-and-settle fallback */
  --ease-overshoot: cubic-bezier(0.34, 1.56, 0.64, 1);
  /* 01/04 spring: one overshoot + small wobble, then rest */
  --spring: linear(
    0, 0.2 4%, 0.62 11%, 1.02 19%, 1.1 24%, 1.08 29%,
    1.01 36%, 0.98 43%, 0.99 52%, 1.005 64%, 1
  );

  --dur-press: 100ms;
  --dur-release: 600ms;
  --dur-slide: 200ms;    /* 04 others make room */
  --dur-expand: 350ms;   /* 05 */
  --stagger-digit: 100ms;/* 03 */
}

/* Browsers without linear(): fall back to an overshooting bezier */
@supports not (transition-timing-function: linear(0, 1)) {
  :root { --spring: var(--ease-overshoot); }
}
```

## 01 Button press: sink, then spring

```css
.btn {
  transition: transform var(--dur-release) var(--spring);
  touch-action: manipulation;
}
.btn.is-pressed {
  transform: scale(0.95);
  transition: transform var(--dur-press) var(--ease-out);
}
```

```js
// Feedback starts on pointerdown, not on click.
document.querySelectorAll('.btn').forEach((btn) => {
  const press = () => btn.classList.add('is-pressed');
  const release = () => btn.classList.remove('is-pressed');
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('pointercancel', release);
});
```

`:active { transform: scale(0.95) }` alone also works, but on iOS Safari
`:active` only fires if the page has a touch listener; the JS version is
reliable everywhere.

## 02 Pull to refresh: resist the pull

```html
<div class="ptr">
  <div class="ptr-indicator" aria-hidden="true"></div>
  <ul class="ptr-content">...</ul>
</div>
```

```css
.ptr { overflow: hidden; position: relative; }
.ptr-content { will-change: transform; }
.ptr-content.is-returning {
  transition: transform var(--dur-release) var(--spring);
}
.ptr-indicator {
  position: absolute; left: 50%; top: 12px;
  width: 24px; height: 24px; margin-left: -12px;
  border-radius: 50%;
  border: 2px solid currentColor; border-right-color: transparent;
  opacity: 0; transform: scale(0.5);
}
.ptr.is-loading .ptr-indicator {
  opacity: 1; transform: scale(1);
  animation: ptr-spin 0.8s linear infinite;
}
@keyframes ptr-spin { to { rotate: 1turn; } }
```

```js
function pullToRefresh(root, onRefresh) {
  const content = root.querySelector('.ptr-content');
  const indicator = root.querySelector('.ptr-indicator');
  const MAX = 140;       // furthest the list can travel (px)
  const TRIGGER = 60;    // list travel needed to refresh (px), ~200px of finger
  const LOADING_AT = 56; // where the list rests while loading
  let startY = null, offset = 0;

  // Rubber band: ~35% of finger travel at first, more resistance further on.
  const rubber = (d) => MAX * (1 - 1 / ((d / MAX) * 0.55 + 1));

  root.addEventListener('pointerdown', (e) => {
    if (root.scrollTop > 0 || root.classList.contains('is-loading')) return;
    startY = e.clientY;
    content.classList.remove('is-returning');
    root.setPointerCapture(e.pointerId);
  });

  root.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    const d = Math.max(0, e.clientY - startY);
    offset = rubber(d);
    content.style.transform = `translateY(${offset}px)`;
    const p = Math.min(offset / TRIGGER, 1);
    indicator.style.opacity = p;
    indicator.style.transform = `scale(${0.5 + p * 0.5}) rotate(${p * 270}deg)`;
  });

  const end = async () => {
    if (startY === null) return;
    startY = null;
    content.classList.add('is-returning');
    if (offset >= TRIGGER) {
      root.classList.add('is-loading');
      indicator.style.cssText = '';
      content.style.transform = `translateY(${LOADING_AT}px)`;
      try { await onRefresh(); } finally {
        root.classList.remove('is-loading');
        content.style.transform = 'translateY(0)';
      }
    } else {
      indicator.style.cssText = '';
      content.style.transform = 'translateY(0)';
    }
    offset = 0;
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
}
```

Give `.ptr` `touch-action: pan-x` while at the top if the browser's own
overscroll interferes, and set `overscroll-behavior-y: contain` on the page.

## 03 Changing number: roll, don't jump

```html
<span class="roll" data-value="486" aria-live="polite"></span>
```

```css
.roll {
  display: inline-flex;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.roll-col {
  display: inline-block;
  height: 1em;
  overflow: hidden;
}
.roll-strip {
  display: flex; flex-direction: column;
  transition: transform 700ms var(--spring);
}
.roll-strip span { height: 1em; }
```

```js
function setRolling(el, value) {
  const text = String(value);
  el.setAttribute('aria-label', text);
  // Rebuild columns only if the digit count changed.
  if (el.childElementCount !== text.length) {
    el.innerHTML = [...text].map((ch) =>
      /\d/.test(ch)
        ? `<span class="roll-col" aria-hidden="true"><span class="roll-strip">${
            '0123456789'.split('').map((d) => `<span>${d}</span>`).join('')
          }</span></span>`
        : `<span aria-hidden="true">${ch}</span>`
    ).join('');
  }
  [...text].forEach((ch, i) => {
    const strip = el.children[i].querySelector('.roll-strip');
    if (!strip) return;
    strip.style.transitionDelay = `${i * 100}ms`; // 100 ms apart
    strip.style.transform = `translateY(${-Number(ch)}em)`;
  });
}

// usage
const total = document.querySelector('.roll');
setRolling(total, 486);
setTimeout(() => setRolling(total, 529), 1000);
```

Keep the currency sign (`$`) outside `.roll` so it never moves.

## 04 Drag to reorder: lift, then make room

```css
.sortable { position: relative; }
.sortable li {
  transition: transform var(--dur-slide) var(--ease-out),
              box-shadow var(--dur-slide) var(--ease-out);
  touch-action: none;
}
.sortable li.is-lifted {
  transform: scale(1.05);
  box-shadow: 0 12px 28px rgb(0 0 0 / 0.28);
  position: relative; z-index: 10;
  transition: transform 150ms var(--ease-out),
              box-shadow 150ms var(--ease-out);
}
.sortable li.is-dragging { transition: none; }
```

```js
// The list must be the offsetParent of its items: .sortable { position: relative; }
function sortable(list) {
  let dragged = null, grab = 0;

  // Where the dragged item should be drawn, relative to its slot in the layout.
  // offsetTop ignores transforms, so this stays correct after DOM moves.
  const follow = (clientY) => {
    const wanted = clientY - list.getBoundingClientRect().top - grab;
    dragged.style.transform = `translateY(${wanted - dragged.offsetTop}px) scale(1.05)`;
  };

  // FLIP: record positions, change DOM, animate from old to new.
  const flip = (change) => {
    const items = [...list.children].filter((li) => li !== dragged);
    const first = new Map(items.map((li) => [li, li.getBoundingClientRect().top]));
    change();
    items.forEach((li) => {
      const dy = first.get(li) - li.getBoundingClientRect().top;
      if (!dy) return;
      li.style.transition = 'none';
      li.style.transform = `translateY(${dy}px)`;
      requestAnimationFrame(() => {
        li.style.transition = '';
        li.style.transform = ''; // slides into place in 200 ms
      });
    });
  };

  list.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    dragged = li;
    grab = e.clientY - list.getBoundingClientRect().top - li.offsetTop;
    li.classList.add('is-lifted');       // lift to 105%
    li.setPointerCapture(e.pointerId);
  });

  list.addEventListener('pointermove', (e) => {
    if (!dragged) return;
    dragged.classList.add('is-dragging');
    follow(e.clientY);

    // Find the sibling under the finger, using layout positions (no transforms).
    const y = e.clientY - list.getBoundingClientRect().top;
    const sibling = [...list.children].find((li) =>
      li !== dragged && y > li.offsetTop && y < li.offsetTop + li.offsetHeight);
    if (!sibling) return;
    const movingUp = sibling.offsetTop < dragged.offsetTop;
    flip(() => list.insertBefore(dragged, movingUp ? sibling : sibling.nextSibling));
    follow(e.clientY); // re-anchor to the new slot so it stays under the finger
  });

  const drop = () => {
    if (!dragged) return;
    dragged.classList.remove('is-dragging', 'is-lifted');
    dragged.style.transition = `transform 300ms var(--spring), box-shadow 200ms var(--ease-out)`;
    dragged.style.transform = '';
    const li = dragged;
    li.addEventListener('transitionend', () => (li.style.transition = ''), { once: true });
    dragged = null;
  };
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', drop);
}
```

For production lists, a library such as SortableJS (`animation: 200`) gives the
same "others slide in 200 ms" behaviour; add the `.is-lifted` style to its
`chosenClass` for the 105% lift.

## 05 Card expand: fast, then slow

Use the View Transitions API where available; it animates the change with
transforms automatically.

```css
.card { view-transition-name: card-lisbon; }
::view-transition-group(card-lisbon) {
  animation-duration: 350ms;
  animation-timing-function: var(--ease-out);
}
```

```js
function toggleCard(card) {
  const change = () => card.classList.toggle('is-expanded');
  if (!document.startViewTransition) return flipExpand(card, change);
  document.startViewTransition(change);
}

// Fallback: FLIP with the Web Animations API.
function flipExpand(card, change) {
  const a = card.getBoundingClientRect();
  change();
  const b = card.getBoundingClientRect();
  card.animate([
    { transformOrigin: 'top left',
      transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)
                  scale(${a.width / b.width}, ${a.height / b.height})` },
    { transformOrigin: 'top left', transform: 'none' },
  ], { duration: 350, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
}
```

Give each card a unique `view-transition-name`. Never use `linear` here.

## 06 Success: draw the win

```html
<svg class="success" viewBox="0 0 52 52" width="64" height="64" aria-label="Done" role="img">
  <circle class="success-circle" cx="26" cy="26" r="24" pathLength="1" />
  <path class="success-tick" d="M15 27 l7 7 l15 -16" pathLength="1" />
</svg>
```

```css
.success { --c: #38bdf8; }
.success circle, .success path {
  fill: none;
  stroke: var(--c);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}
.success.is-on .success-circle {
  animation: draw 250ms var(--ease-in-out) forwards;
  transform: rotate(-90deg); transform-origin: center; /* start at 12 o'clock */
}
.success.is-on .success-tick {
  animation: draw 220ms var(--ease-in-out) 250ms forwards; /* after the circle */
}
.success.is-on {
  animation: pop 200ms var(--ease-out) 470ms; /* optional finish */
}
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes pop { 50% { transform: scale(1.08); } }
```

```js
document.querySelector('.success').classList.add('is-on');
```

## 07 Add to cart: show where it went

```css
.cart.is-hit { animation: cart-hit 300ms var(--spring); }
@keyframes cart-hit { 40% { transform: scale(1.15); } }
.fly {
  position: fixed; z-index: 1000; pointer-events: none;
  width: 40px; height: 40px; margin: -20px 0 0 -20px;
  border-radius: 50%; object-fit: cover;
}
```

```js
// fromEl: the product image; cartEl: the cart icon; badgeEl: the count badge
function flyToCart(fromEl, cartEl, badgeEl) {
  const a = fromEl.getBoundingClientRect();
  const b = cartEl.getBoundingClientRect();
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
  const dx = b.left + b.width / 2 - x0, dy = b.top + b.height / 2 - y0;
  // How high the arc rises: 80 px above the higher end, but never off screen.
  const peak = Math.max(Math.min(0, dy) - 80, 12 - y0);

  // Two nested elements: the outer moves sideways, the inner moves up then down.
  const outer = document.createElement('div');
  outer.style.cssText = `position:fixed;left:${x0}px;top:${y0}px;z-index:1000;pointer-events:none`;
  const dot = fromEl.tagName === 'IMG' ? fromEl.cloneNode() : document.createElement('div');
  dot.className = 'fly';
  if (dot.tagName !== 'IMG') dot.style.background = getComputedStyle(fromEl).backgroundColor;
  outer.append(dot);
  document.body.append(outer);

  const D = 500; // 500 ms
  outer.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }],
    { duration: D, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
  const fly = dot.animate([
    { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
    { transform: `translateY(${peak}px) scale(0.8)`, offset: 0.4, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
    { transform: `translateY(${dy}px) scale(0.3)`, opacity: 0.6 },
  ], { duration: D, fill: 'forwards' });

  fly.finished.then(() => {
    outer.remove();
    cartEl.classList.remove('is-hit'); void cartEl.offsetWidth; // restart the pulse
    cartEl.classList.add('is-hit');
    badgeEl.textContent = Number(badgeEl.textContent || 0) + 1; // badge +1
  });
}
```

## 08 Submit: morph, don't swap

```html
<div class="submit-slot"><!-- keeps the layout from moving -->
  <button class="submit"><span class="submit-label">Send</span></button>
</div>
```

```css
.submit-slot { width: 260px; display: flex; justify-content: center; }
.submit {
  width: 260px; height: 64px; border-radius: 32px; border: 0;
  position: relative; overflow: hidden;
  transition: width 270ms var(--ease-in-out), background-color 200ms;
}
.submit-label { transition: opacity 120ms; }
.submit.is-loading { width: 64px; }              /* 260 -> 64 px in 270 ms */
.submit.is-loading .submit-label { opacity: 0; }
.submit::after {                                  /* the circle becomes a spinner */
  content: ''; position: absolute; inset: 18px;
  border: 3px solid currentColor; border-right-color: transparent; border-radius: 50%;
  opacity: 0; transition: opacity 150ms;
}
.submit.is-loading::after {
  opacity: 1; transition-delay: 200ms;           /* appears as the morph finishes */
  animation: submit-spin 0.8s linear infinite;
}
@keyframes submit-spin { to { rotate: 1turn; } }
.submit.is-done::after {                          /* then the check (see rule 06) */
  animation: none; opacity: 1; border: 0; inset: 0;
  background: center / 28px no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5L20 7'/%3E%3C/svg%3E");
}
```

```js
async function submitWithMorph(btn, send) {
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btn.classList.add('is-loading');
  try {
    await send();
    btn.classList.add('is-done');
    btn.setAttribute('aria-label', 'Sent');
  } catch (err) {
    btn.classList.remove('is-loading');            // morph back to full width
    btn.disabled = false;
    throw err;
  } finally {
    btn.removeAttribute('aria-busy');
  }
}
```

This is the one place where animating `width` is fine: it is a single
element inside a fixed-size slot, so nothing around it reflows.

## 09 List load: cascade, don't dump

```css
.cascade > * {
  animation: rise 260ms var(--ease-out) both;
  animation-delay: calc(var(--i, 0) * 70ms);      /* 70 ms apart */
}
@keyframes rise {
  from { opacity: 0; transform: translateY(12px); }
}
```

```js
function renderCascade(list, rows) {
  list.classList.add('cascade');
  list.replaceChildren(...rows.map((row, i) => {
    row.style.setProperty('--i', Math.min(i, 7)); // only stagger the first 8
    return row;
  }));
}
```

## 10 Swipe away: follow, then fling

```css
.swipe-stack { position: relative; }
.swipe-card { position: absolute; inset: 0; touch-action: pan-y; transform-origin: 50% 120%; }
.swipe-card.is-back { transform: scale(0.95); transition: transform 300ms var(--ease-out); }
.swipe-card.is-returning { transition: transform 500ms var(--spring); }
```

```js
function swipeable(card, { onDismiss, next } = {}) {
  const MAX_TILT = 12;          // degrees
  let x0 = null, last = null, vx = 0, dx = 0;

  card.addEventListener('pointerdown', (e) => {
    x0 = e.clientX; last = { x: e.clientX, t: e.timeStamp }; vx = 0;
    card.classList.remove('is-returning');
    card.setPointerCapture(e.pointerId);
  });

  card.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;                                    // follow 1:1
    const dt = e.timeStamp - last.t;
    if (dt > 0) vx = (e.clientX - last.x) / dt;             // px per ms
    last = { x: e.clientX, t: e.timeStamp };
    const w = card.offsetWidth;
    const tilt = Math.max(-1, Math.min(1, dx / w)) * MAX_TILT;
    card.style.transform = `translateX(${dx}px) rotate(${tilt}deg)`;
  });

  const release = () => {
    if (x0 === null) return;
    x0 = null;
    const w = card.offsetWidth;
    const fling = Math.abs(dx) > w * 0.38 || Math.abs(vx) > 0.5;
    if (!fling) {                                           // spring back
      card.classList.add('is-returning');
      card.style.transform = '';
      return;
    }
    const dir = Math.sign(dx || vx);
    const speed = Math.max(Math.abs(vx), 1.2);              // keep at least this px/ms
    const distance = window.innerWidth + w;
    const duration = Math.min(400, Math.max(250, distance / speed));
    next?.classList.remove('is-back');                      // the next card grows to 1.0
    card.animate([
      { transform: card.style.transform },
      { transform: `translateX(${dir * distance}px) rotate(${dir * MAX_TILT * 1.5}deg)` },
    ], { duration, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' })
      .finished.then(() => { card.remove(); onDismiss?.(dir); });
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
}
```

## 11 Card flip: flip with depth

```html
<div class="flip">
  <div class="flip-inner">
    <div class="flip-face">English · Hello</div>
    <div class="flip-face flip-back">Spanish · Hola</div>
  </div>
</div>
```

```css
.flip { perspective: 900px; }
.flip-inner { position: relative; transform-style: preserve-3d; }
.flip-face { backface-visibility: hidden; }
.flip-back { position: absolute; inset: 0; transform: rotateY(180deg); }
```

```js
function flipCard(flip) {
  const inner = flip.querySelector('.flip-inner');
  const from = flip.classList.contains('is-flipped') ? 180 : 0;
  const to = from + 180;
  flip.classList.toggle('is-flipped');
  inner.animate([
    { transform: `rotateY(${from}deg) scale(1)`, filter: 'drop-shadow(0 4px 8px rgb(0 0 0 / .2))' },
    { transform: `rotateY(${from + 90}deg) scale(1.08)`, filter: 'drop-shadow(0 18px 24px rgb(0 0 0 / .35))' }, // lifts 8% mid-flip
    { transform: `rotateY(${to}deg) scale(1)`, filter: 'drop-shadow(0 4px 8px rgb(0 0 0 / .2))' },
  ], { duration: 600, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
}
```

`filter` on the rotating element can flatten 3D in some browsers; if the back
face shows through, move the shadow to a sibling element under the card.

## 12 Notification: swing, then settle

```css
.bell { transform-origin: 50% 4px; }              /* swing from the top */
.bell.is-ringing { animation: bell-swing 760ms linear; } /* settles in 760 ms */
@keyframes bell-swing {                            /* damped: 24 -> -15 -> 9 -> -5 -> 2 -> 0 */
  0%   { rotate: 0deg;   animation-timing-function: cubic-bezier(0.33, 1, 0.68, 1); }
  12%  { rotate: 24deg;  animation-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
  32%  { rotate: -15deg; animation-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
  52%  { rotate: 9deg;   animation-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
  70%  { rotate: -5deg;  animation-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
  86%  { rotate: 2deg;   animation-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
  100% { rotate: 0deg; }
}
.bell-badge.is-new { animation: badge-pop 400ms var(--spring); }
@keyframes badge-pop { from { transform: scale(0); } }
```

```js
function ring(bell, badge, count) {
  badge.textContent = count;
  for (const [el, cls] of [[bell, 'is-ringing'], [badge, 'is-new']]) {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); // play once
  }
}
```

## Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  :root {
    --spring: ease-out;
    --ease-overshoot: ease-out;
    --dur-release: 150ms;
    --dur-expand: 150ms;
  }
  .btn.is-pressed { transform: none; opacity: 0.85; }
  .roll-strip { transition-duration: 0ms !important; transition-delay: 0ms !important; }
  .success circle, .success path { stroke-dashoffset: 0; animation: none !important; }
  .success.is-on { animation: none; }
  ::view-transition-group(*) { animation-duration: 0ms !important; }
  .cart.is-hit, .bell.is-ringing, .bell-badge.is-new { animation: none; }
  .submit { transition-duration: 0ms; }
  .cascade > * { animation: rise 150ms linear both; animation-delay: 0ms; }
  @keyframes rise { from { opacity: 0; } }
}
/* In JS, skip flyToCart's flight and flipCard's rotation when
   matchMedia('(prefers-reduced-motion: reduce)').matches: just update the
   badge, and cross-fade the faces instead. */
```

The state change (pressed, new number, new order, expanded card, success)
must still be visible; only the movement is removed.
