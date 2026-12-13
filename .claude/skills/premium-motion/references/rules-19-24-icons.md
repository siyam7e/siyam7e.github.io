# Rules 19-24: icons that feel alive

All icons use a 24×24 `viewBox`, `stroke="currentColor"`, so they scale and
follow the text colour. Uses the shared tokens from `web.md` (`--spring`,
`--ease-out`, `--ease-in-out`).

Contents: Web (CSS + JS) · React (Framer Motion) · SwiftUI · Compose

---

## Web

### Shared helper: morph a path

`d` can be animated in CSS in Chrome and Firefox but not Safari, so this
helper interpolates the numbers of two paths with the same commands. It works
everywhere.

```js
// from/to: path strings with the same commands and number count.
function morphPath(path, from, to, ms = 300, ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)) {
  const nums = (d) => d.match(/-?\d*\.?\d+/g).map(Number);
  const a = nums(from), b = nums(to);
  const parts = to.split(/-?\d*\.?\d+/g);              // the commands between the numbers
  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / ms), k = ease(t);
      path.setAttribute('d', parts.map((p, i) => p + (i < b.length ? (a[i] + (b[i] - a[i]) * k).toFixed(2) : '')).join(''));
      t < 1 ? requestAnimationFrame(frame) : resolve();
    };
    requestAnimationFrame(frame);
  });
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
```

### 19 Play / pause: morph, don't swap

The triangle is drawn as two halves; each half becomes one pause bar.

```html
<button class="icon-btn play" aria-label="Play" aria-pressed="false">
  <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor">
    <path class="half-a" d="M7 4 L12 7.2 L12 16.8 L7 20 Z"/>
    <path class="half-b" d="M12 7.2 L19.5 12 L19.5 12 L12 16.8 Z"/>
  </svg>
</button>
```

```js
const PLAY  = { a: 'M7 4 L12 7.2 L12 16.8 L7 20 Z', b: 'M12 7.2 L19.5 12 L19.5 12 L12 16.8 Z' };
const PAUSE = { a: 'M6 4 L10 4 L10 20 L6 20 Z',     b: 'M14 4 L18 4 L18 20 L14 20 Z' };

document.querySelectorAll('.play').forEach((btn) => btn.addEventListener('click', () => {
  const playing = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(playing));
  btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  const [from, to] = playing ? [PLAY, PAUSE] : [PAUSE, PLAY];
  const ms = reduceMotion() ? 0 : 300;                          // triangle -> 2 bars, 300 ms
  morphPath(btn.querySelector('.half-a'), from.a, to.a, ms);
  morphPath(btn.querySelector('.half-b'), from.b, to.b, ms);
}));
```

### 20 Download: tell the whole story

```html
<button class="icon-btn dl" aria-label="Download">
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <g class="dl-arrow"><path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/></g>
    <circle class="dl-track" cx="12" cy="12" r="9" opacity="0"/>
    <circle class="dl-ring" cx="12" cy="12" r="9" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 12 12)"/>
    <circle class="dl-fill" cx="12" cy="12" r="10" fill="currentColor" stroke="none"/>
    <path class="dl-tick" d="M8 12.5l2.8 2.8L16.5 9.5" stroke="#fff" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
  </svg>
  <span class="dl-pct" aria-live="polite"></span>
</button>
```

```css
.dl .dl-arrow { transition: transform 300ms var(--ease-in-out), opacity 200ms 150ms; }
.dl .dl-track { stroke-opacity: 0.2; transition: opacity 200ms; }
.dl .dl-ring { transition: stroke-dashoffset 200ms linear; }
.dl .dl-fill { transform-origin: 12px 12px; transform: scale(0); transition: transform 300ms var(--spring); }
.dl .dl-tick { transition: stroke-dashoffset 250ms var(--ease-in-out) 200ms; }
.dl.is-loading .dl-arrow { transform: translateY(5px); opacity: 0; }  /* arrow drops into the tray */
.dl.is-loading .dl-track { opacity: 1; }                              /* ...and becomes a ring */
.dl.is-done .dl-arrow, .dl.is-done .dl-ring, .dl.is-done .dl-track { opacity: 0; }
.dl.is-done .dl-fill { transform: scale(1); }                         /* ring fills */
.dl.is-done .dl-tick { stroke-dashoffset: 0; }                        /* tick draws */
```

```js
// Call with real progress 0..1, then done().
function downloadIcon(btn) {
  const ring = btn.querySelector('.dl-ring'), pct = btn.querySelector('.dl-pct');
  btn.classList.add('is-loading');
  return {
    progress(p) { ring.style.strokeDashoffset = 100 - p * 100; pct.textContent = `${Math.round(p * 100)}%`; },
    done() {
      ring.style.strokeDashoffset = 0;
      btn.classList.replace('is-loading', 'is-done');
      pct.textContent = 'Downloaded';
    },
  };
}
```

### 21 Dark mode: sun into moon

```html
<button class="icon-btn theme" aria-label="Dark mode" aria-pressed="false">
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <mask id="moon-cut">
      <rect width="24" height="24" fill="#fff"/>
      <circle class="moon-bite" cx="30" cy="2" r="7" fill="#000"/>
    </mask>
    <circle class="sun-core" cx="12" cy="12" r="5" fill="currentColor" stroke="none" mask="url(#moon-cut)"/>
    <g class="sun-rays">
      <path d="M12 1.5v2.5"/><path d="M12 20v2.5"/><path d="M1.5 12h2.5"/><path d="M20 12h2.5"/>
      <path d="M4.6 4.6l1.8 1.8"/><path d="M17.6 17.6l1.8 1.8"/><path d="M4.6 19.4l1.8-1.8"/><path d="M17.6 6.4l1.8-1.8"/>
    </g>
  </svg>
</button>
```

```css
.theme .sun-rays path { transform-origin: 12px 12px; transition: transform 300ms var(--ease-in-out), opacity 300ms; }
.theme .sun-core { transform-origin: 12px 12px; transition: transform 600ms var(--spring); }
.theme .moon-bite { transition: transform 450ms var(--ease-in-out) 150ms; }
.theme[aria-pressed="true"] .sun-rays path { transform: scale(0.3); opacity: 0; }   /* 8 rays retract */
.theme[aria-pressed="true"] .sun-core { transform: scale(1.5); }                   /* the moon is bigger */
.theme[aria-pressed="true"] .moon-bite { transform: translate(-13px, 6px); }       /* bite makes the crescent */
/* stagger the rays: 25 ms apart */
.theme .sun-rays path:nth-child(2) { transition-delay: 25ms; } .theme .sun-rays path:nth-child(3) { transition-delay: 50ms; }
.theme .sun-rays path:nth-child(4) { transition-delay: 75ms; } .theme .sun-rays path:nth-child(5) { transition-delay: 100ms; }
.theme .sun-rays path:nth-child(6) { transition-delay: 125ms; } .theme .sun-rays path:nth-child(7) { transition-delay: 150ms; }
.theme .sun-rays path:nth-child(8) { transition-delay: 175ms; }
```

```js
document.querySelectorAll('.theme').forEach((btn) => btn.addEventListener('click', () => {
  const dark = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(dark));
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}));
```

Give the mask a unique `id` per icon if there are several on the page.

### 22 Search / close: turn into the exit

```html
<button class="icon-btn search" aria-label="Search" aria-expanded="false">
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <circle class="lens" cx="10.5" cy="10.5" r="6.5" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"/>
    <path class="stroke-a" d="M15.5 15.5 L20 20"/>
    <path class="stroke-b" d="M18 6 L6 18" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
  </svg>
</button>
```

```css
.search .lens { transition: stroke-dashoffset 300ms var(--ease-in-out), opacity 100ms 250ms; }
.search .stroke-b { transition: stroke-dashoffset 250ms var(--ease-in-out) 150ms; }
.search[aria-expanded="true"] .lens { stroke-dashoffset: 1; opacity: 0; } /* circle undraws (fade hides the round cap) */
.search[aria-expanded="true"] .stroke-b { stroke-dashoffset: 0; }    /* second stroke draws in */
```

```js
const HANDLE = 'M15.5 15.5 L20 20', CROSS_A = 'M6 6 L18 18';
document.querySelectorAll('.search').forEach((btn) => btn.addEventListener('click', () => {
  const open = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', open ? 'Close search' : 'Search');
  // the handle stretches into the first stroke of the x (400 ms total with the CSS)
  morphPath(btn.querySelector('.stroke-a'), open ? HANDLE : CROSS_A, open ? CROSS_A : HANDLE, reduceMotion() ? 0 : 400);
}));
```

### 23 Send: let it fly

```html
<button class="icon-btn send" aria-label="Send">
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="overflow: visible">
    <g class="plane"><path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="M10 13 21 3"/></g>
  </svg>
</button>
```

```js
document.querySelectorAll('.send').forEach((btn) => btn.addEventListener('click', async () => {
  if (reduceMotion()) return;
  const plane = btn.querySelector('.plane');
  // flies out to the top-right in 400 ms, accelerating
  await plane.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: 'translate(22px, -22px) scale(0.6)', opacity: 0 },
  ], { duration: 400, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' }).finished;
  // a new plane springs back in from the bottom-left
  plane.animate([
    { transform: 'translate(-14px, 14px) scale(0.6)', opacity: 0 },
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
  ], { duration: 500, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' });
}));
```

### 24 Unlock: spring it open

```html
<button class="icon-btn lock" aria-label="Unlock" aria-pressed="false">
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="overflow: visible">
    <path class="shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11"/>
    <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" stroke="none"/>
    <circle class="keyhole" cx="12" cy="16" r="1.5" fill="#0f172a" stroke="none"/>
  </svg>
</button>
```

```css
/* 18 px on a 48 px icon = 4.5 units in the 24-unit viewBox */
.lock { --lift: -4.5px; }
.lock[aria-pressed="true"] .shackle { animation: shackle-open 600ms forwards; }
@keyframes shackle-open {             /* lifts and overshoots ~34%, then settles */
  0%   { transform: translateY(0);                        animation-timing-function: cubic-bezier(0.33, 1, 0.68, 1); }
  45%  { transform: translateY(calc(var(--lift) * 1.34)); animation-timing-function: ease-in-out; }
  70%  { transform: translateY(calc(var(--lift) * 0.92)); animation-timing-function: ease-in-out; }
  85%  { transform: translateY(calc(var(--lift) * 1.04)); }
  100% { transform: translateY(var(--lift)); }
}
.lock[aria-pressed="true"] .keyhole { fill: #38bdf8; transition: fill 200ms 200ms; }
```

```js
document.querySelectorAll('.lock').forEach((btn) => btn.addEventListener('click', () => {
  const unlocked = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(unlocked));
  btn.setAttribute('aria-label', unlocked ? 'Lock' : 'Unlock');
}));
```

### Reduced motion (web)

```css
@media (prefers-reduced-motion: reduce) {
  .dl *, .theme *, .search *, .lock * { transition-duration: 0ms !important; transition-delay: 0ms !important; }
  .lock .shackle { animation-duration: 1ms !important; }
}
```

The JS above passes `0` ms to `morphPath` and skips the send flight when
reduced motion is on; the icon still changes state.

---

## React (Framer Motion)

`motion` can animate an SVG `d` between two paths with the same commands, so
the morphs are one prop. `pathLength` animates stroke drawing.

```jsx
import { motion, useAnimate } from 'motion/react';

const ease = [0.65, 0, 0.35, 1];
const spring = { type: 'spring', stiffness: 400, damping: 15 };

// 19 Play / pause
export function PlayPause({ playing, onToggle }) {
  return (
    <button aria-label={playing ? 'Pause' : 'Play'} aria-pressed={playing} onClick={onToggle}>
      <svg viewBox="0 0 24 24" width={32} height={32} fill="currentColor">
        <motion.path initial={false} transition={{ duration: 0.3, ease }}
          animate={{ d: playing ? 'M6 4 L10 4 L10 20 L6 20 Z' : 'M7 4 L12 7.2 L12 16.8 L7 20 Z' }} />
        <motion.path initial={false} transition={{ duration: 0.3, ease }}
          animate={{ d: playing ? 'M14 4 L18 4 L18 20 L14 20 Z' : 'M12 7.2 L19.5 12 L19.5 12 L12 16.8 Z' }} />
      </svg>
    </button>
  );
}

// 20 Download: state 'idle' | 'loading' | 'done', progress 0..1
export function DownloadIcon({ state, progress }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <svg viewBox="0 0 24 24" width={32} height={32} role="img"
         aria-label={state === 'done' ? 'Downloaded' : state === 'loading' ? `${Math.round(progress * 100)}%` : 'Download'}>
      <motion.g style={s} animate={state === 'idle' ? { y: 0, opacity: 1 } : { y: 5, opacity: 0 }} transition={{ duration: 0.3, ease }}>
        <path d="M12 4v11" /><path d="M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19h14" />
      </motion.g>
      <motion.circle cx={12} cy={12} r={9} style={{ ...s, rotate: -90 }}
        animate={{ pathLength: state === 'idle' ? 0 : state === 'done' ? 1 : progress, opacity: state === 'loading' ? 1 : 0 }}
        transition={{ pathLength: { duration: 0.2 } }} />
      <motion.circle cx={12} cy={12} r={10} fill="currentColor"
        animate={{ scale: state === 'done' ? 1 : 0 }} transition={spring} />
      <motion.path d="M8 12.5l2.8 2.8L16.5 9.5" style={{ ...s, stroke: '#fff' }}
        animate={{ pathLength: state === 'done' ? 1 : 0 }} transition={{ duration: 0.25, delay: 0.2, ease }} />
    </svg>
  );
}

// 21 Sun into moon
export function ThemeIcon({ dark }) {
  const rays = ['M12 1.5v2.5','M12 20v2.5','M1.5 12h2.5','M20 12h2.5','M4.6 4.6l1.8 1.8','M17.6 17.6l1.8 1.8','M4.6 19.4l1.8-1.8','M17.6 6.4l1.8-1.8'];
  return (
    <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <mask id="moon-cut-r"><rect width={24} height={24} fill="#fff" />
        <motion.circle cx={30} cy={2} r={7} fill="#000" animate={{ x: dark ? -13 : 0, y: dark ? 6 : 0 }}
          transition={{ duration: 0.45, delay: dark ? 0.15 : 0, ease }} /></mask>
      <motion.circle cx={12} cy={12} r={5} fill="currentColor" stroke="none" mask="url(#moon-cut-r)"
        animate={{ scale: dark ? 1.5 : 1 }} transition={spring} />
      {rays.map((d, i) => (
        <motion.path key={d} d={d} style={{ originX: '12px', originY: '12px' }}
          animate={{ scale: dark ? 0.3 : 1, opacity: dark ? 0 : 1 }}
          transition={{ duration: 0.3, delay: i * 0.025, ease }} />     /* 8 rays retract */
      ))}
    </svg>
  );
}

// 22 Search / close
export function SearchClose({ open }) {
  return (
    <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <motion.circle cx={10.5} cy={10.5} r={6.5} animate={{ pathLength: open ? 0 : 1, opacity: open ? 0 : 1 }}
        transition={{ duration: 0.3, ease, opacity: { duration: 0.1, delay: open ? 0.25 : 0 } }} />
      <motion.path animate={{ d: open ? 'M6 6 L18 18' : 'M15.5 15.5 L20 20' }} transition={{ duration: 0.4, ease }} />
      <motion.path d="M18 6 L6 18" animate={{ pathLength: open ? 1 : 0 }} transition={{ duration: 0.25, delay: open ? 0.15 : 0, ease }} />
    </svg>
  );
}

// 23 Send
export function SendIcon({ onSend }) {
  const [scope, animate] = useAnimate();
  const click = async () => {
    onSend?.();
    await animate(scope.current, { x: 22, y: -22, scale: 0.6, opacity: 0 }, { duration: 0.4, ease: [0.5, 0, 0.75, 0] });
    await animate(scope.current, { x: -14, y: 14, scale: 0.6, opacity: 0 }, { duration: 0 });
    animate(scope.current, { x: 0, y: 0, scale: 1, opacity: 1 }, spring);
  };
  return (
    <button aria-label="Send" onClick={click}>
      <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" style={{ overflow: 'visible' }}>
        <g ref={scope}><path d="M21 3 3 10.5l7 2.5 2.5 7z" /><path d="M10 13 21 3" /></g>
      </svg>
    </button>
  );
}

// 24 Unlock: lift 4.5 units (18 px at 48 px) with a 34% overshoot
export function LockIcon({ unlocked }) {
  return (
    <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" style={{ overflow: 'visible' }}>
      <motion.path d="M8 11V7.5a4 4 0 0 1 8 0V11" initial={false}
        animate={{ y: unlocked ? [0, -6.03, -4.14, -4.68, -4.5] : 0 }}
        transition={{ duration: unlocked ? 0.6 : 0.25, times: unlocked ? [0, 0.45, 0.7, 0.85, 1] : undefined }} />
      <rect x={5} y={11} width={14} height={10} rx={2} fill="currentColor" stroke="none" />
      <circle cx={12} cy={16} r={1.5} fill={unlocked ? '#38bdf8' : '#0f172a'} stroke="none" />
    </svg>
  );
}
```

---

## SwiftUI

SF Symbols already morph. Use them before drawing your own.

```swift
// 19 Play / pause: the symbol morphs between the two shapes
Image(systemName: playing ? "pause.fill" : "play.fill")
    .contentTransition(.symbolEffect(.replace))           // iOS 17+; .replace.magic on iOS 18

// 20 Download: arrow -> ring -> tick
ZStack {
    switch state {
    case .idle: Image(systemName: "arrow.down.to.line").transition(.offset(y: 6).combined(with: .opacity))
    case .loading: Circle().trim(from: 0, to: progress)
            .stroke(.tint, style: StrokeStyle(lineWidth: 2, lineCap: .round)).rotationEffect(.degrees(-90))
            .overlay(Text(progress, format: .percent.precision(.fractionLength(0))).font(.caption2))
    case .done: Image(systemName: "checkmark.circle.fill").transition(.scale.combined(with: .opacity))
    }
}
.animation(.spring(duration: 0.4, bounce: 0.3), value: state)

// 21 Sun into moon
Image(systemName: dark ? "moon.stars.fill" : "sun.max.fill")
    .contentTransition(.symbolEffect(.replace.downUp))

// 22 Search / close
Image(systemName: open ? "xmark" : "magnifyingglass")
    .contentTransition(.symbolEffect(.replace))

// 23 Send: fly out, then spring back
Image(systemName: "paperplane.fill")
    .offset(x: flying ? 30 : 0, y: flying ? -30 : 0).opacity(flying ? 0 : 1)
// withAnimation(.easeIn(duration: 0.4)) { flying = true } completion: {
//     var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { flying = false; offscreenLeft = true }
//     withAnimation(.spring(duration: 0.5, bounce: 0.35)) { offscreenLeft = false } }

// 24 Unlock: shackle springs open with ~34% overshoot
Image(systemName: unlocked ? "lock.open.fill" : "lock.fill")
    .contentTransition(.symbolEffect(.replace))
    .symbolEffect(.bounce.up, value: unlocked)
```

---

## Jetpack Compose

Use `AnimatedImageVector` with an `<animated-vector>` drawable for path
morphs (play/pause, search/close), and Compose animations for the rest.

```kotlin
// 19 Play / pause (res/drawable/avd_play_to_pause.xml morphs pathData in 300 ms)
val image = AnimatedImageVector.animatedVectorResource(R.drawable.avd_play_to_pause)
Icon(rememberAnimatedVectorPainter(image, atEnd = playing), contentDescription = if (playing) "Pause" else "Play")

// avd_play_to_pause.xml (excerpt): both pathData strings have the same commands
// <objectAnimator android:propertyName="pathData" android:duration="300"
//     android:valueFrom="M7,4 L12,7.2 L12,16.8 L7,20 Z" android:valueTo="M6,4 L10,4 L10,20 L6,20 Z"
//     android:valueType="pathType" android:interpolator="@android:interpolator/fast_out_slow_in"/>

// 20 Download: arrow -> ring -> tick
Crossfade(state, animationSpec = tween(300), label = "dl") { s ->
    when (s) {
        Dl.Idle -> Icon(Icons.Default.Download, "Download")
        Dl.Loading -> CircularProgressIndicator(progress = { progress }, strokeWidth = 2.dp)
        Dl.Done -> Icon(Icons.Default.CheckCircle, "Downloaded")
    }
}

// 21 Sun into moon: rays retract one by one, then the bite slides in
val t by animateFloatAsState(if (dark) 1f else 0f, tween(600, easing = Motion.EaseInOut), label = "theme")
Canvas(Modifier.size(32.dp)) {
    val c = center; val r = size.minDimension * 0.22f * (1 + 0.5f * t)
    repeat(8) { i ->
        val k = ((t * 8 - i * 0.2f)).coerceIn(0f, 1f)                 // staggered
        val a = i * PI.toFloat() / 4
        val inner = size.minDimension * 0.36f; val outer = inner + size.minDimension * 0.1f * (1 - k)
        drawLine(color, c + Offset(cos(a), sin(a)) * inner, c + Offset(cos(a), sin(a)) * outer,
                 strokeWidth = 2.dp.toPx(), cap = StrokeCap.Round, alpha = 1 - k)
    }
    drawCircle(color, r, c)
    if (t > 0f) {                                                   // the bite slides in from the top-right
        drawCircle(background, r * 0.9f, c + Offset(r * 0.45f + r * 2f * (1 - t), -r * 0.45f - r * 2f * (1 - t)))
    }
}

// 23 Send / 24 Unlock: Animatable offsets with tween(400) then spring(dampingRatio = 0.45f)
```
