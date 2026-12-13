# Rules 43-48: bottom sheet, tooltip, typing dots, toast, file drop, payment

Uses the shared tokens from `web.md` (`--spring`, `--ease-out`,
`--ease-in-out`). Contents: Web · React (Framer Motion) · SwiftUI · Compose

---

## Web

### 43 Bottom sheet: follow, then snap

```html
<section class="sheet" role="dialog" aria-label="Choose a ride">
  <div class="sheet-handle" aria-hidden="true"></div>
  ...
</section>
```

```css
.sheet { position: fixed; left: 0; right: 0; bottom: 0; height: 80vh; border-radius: 16px 16px 0 0;
         background: #1e293b; touch-action: none; will-change: transform; }
.sheet-handle { width: 36px; height: 4px; border-radius: 2px; background: #475569; margin: 8px auto; }
```

```js
// stops = visible heights in px, e.g. [72, 146, sheet height]
function bottomSheet(sheet, stops) {
  const H = () => sheet.offsetHeight;
  const yFor = (visible) => H() - visible;                      // translateY for a visible height
  let y = yFor(stops[0]), startY = null, startSheetY = 0, lastY = 0, lastT = 0, v = 0;
  const set = (val) => { y = val; sheet.style.transform = `translateY(${val}px)`; };
  set(y);

  sheet.addEventListener('pointerdown', (e) => {
    sheet.getAnimations().forEach((a) => { a.commitStyles?.(); a.cancel(); });
    y = new DOMMatrix(getComputedStyle(sheet).transform).m42;
    startY = e.clientY; startSheetY = y; lastY = e.clientY; lastT = e.timeStamp; v = 0;
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    let next = startSheetY + (e.clientY - startY);               // follows the finger 1:1
    const top = yFor(stops.at(-1));
    if (next < top) next = top - (top - next) * 0.35;            // resist past the top stop (rule 02)
    v = (e.clientY - lastY) / Math.max(1, e.timeStamp - lastT); lastY = e.clientY; lastT = e.timeStamp;
    set(next);
  });
  const release = (e) => {
    if (startY === null) return;
    startY = null;
    if (e.timeStamp - lastT > 100) v = 0;
    const projected = y + v * 150;                               // where a flick would carry it
    const target = stops.map(yFor).reduce((a, b) => (Math.abs(b - projected) < Math.abs(a - projected) ? b : a));
    const dir = Math.sign(target - y) || 1;
    const from = y;
    set(target);
    sheet.animate([                                              // snap with a 7 px overshoot
      { transform: `translateY(${from}px)`, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      { transform: `translateY(${target + dir * 7}px)`, offset: 0.6, easing: 'ease-in-out' },
      { transform: `translateY(${target}px)` },
    ], { duration: Math.min(500, 250 + Math.abs(target - from) * 0.6) });
  };
  sheet.addEventListener('pointerup', release);
  sheet.addEventListener('pointercancel', release);
}
```

### 44 Tooltip: grow from the arrow

```html
<span class="tip-wrap">
  <button class="tip-trigger" aria-describedby="tip-1" aria-label="More info">i</button>
  <span class="tip" id="tip-1" role="tooltip">A code goes to your phone</span>
</span>
```

```css
.tip-wrap { position: relative; display: inline-block; }
.tip { position: absolute; bottom: calc(100% + 10px); left: 50%; translate: -50% 0; white-space: nowrap;
       padding: 6px 10px; border-radius: 8px; background: #1e293b; color: #e2e8f0;
       transform-origin: 50% calc(100% + 6px);                          /* = the arrow's tip */
       opacity: 0; scale: 0.5; pointer-events: none;
       transition: opacity 150ms, scale 250ms var(--spring); }
.tip::after { content: ''; position: absolute; top: 100%; left: 50%; margin-left: -6px;
              border: 6px solid transparent; border-top-color: #1e293b; }
.tip-trigger:hover + .tip, .tip-trigger:focus-visible + .tip { opacity: 1; scale: 1; }   /* 50% -> 100% */
```

### 45 Typing dots: wave, don't blink

```html
<span class="typing" role="status" aria-label="Maya is typing"><i></i><i></i><i></i></span>
```

```css
.typing { display: inline-flex; gap: 4px; padding: 10px 12px; border-radius: 14px; background: #1e293b; }
.typing i { width: 6px; height: 6px; border-radius: 50%; background: #94a3b8;
            animation: wave 1000ms ease-in-out infinite; }
.typing i:nth-child(2) { animation-delay: 100ms; }                    /* 100 ms apart */
.typing i:nth-child(3) { animation-delay: 200ms; }
@keyframes wave {
  0%, 50%, 100% { translate: 0 0; opacity: 0.5; }
  25%           { translate: 0 -5px; opacity: 1; }                     /* rise and fall */
}
@media (prefers-reduced-motion: reduce) { .typing i { animation: none; opacity: 0.7; } }
```

### 46 Toast: slide in, stack up

```html
<div class="toasts" role="status" aria-live="polite"></div>
```

```css
.toasts { position: fixed; left: 50%; bottom: 24px; translate: -50% 0; display: grid; }
.toast { grid-area: 1 / 1; padding: 10px 14px; border-radius: 10px; background: #1e293b; color: #e2e8f0;
         box-shadow: 0 8px 24px rgb(0 0 0 / .3);
         transition: transform 400ms var(--spring), opacity 250ms; }
```

```js
function toast(container, text, { duration = 3000, max = 3 } = {}) {
  const el = container.appendChild(Object.assign(document.createElement('div'), { className: 'toast', textContent: text }));
  const restack = () => {
    const all = [...container.children].reverse();                       // newest first
    all.forEach((t, i) => {
      t.style.zIndex = 100 - i;
      t.style.transform = `translateY(${-i * 10}px) scale(${Math.pow(0.92, i)})`;  // old one -> 92% behind
      t.style.opacity = i >= max ? 0 : 1 - i * 0.25;
    });
  };
  el.animate([{ transform: 'translateY(64px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],   // slides 64 px
    { duration: 450, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' });
  restack();
  setTimeout(async () => {
    await el.animate([{ opacity: 1 }, { opacity: 0, transform: `${el.style.transform} translateY(16px)` }],
      { duration: 200, fill: 'forwards' }).finished;
    el.remove();
    restack();
  }, duration);
}
```

### 47 File drop: lift, then land

```html
<div class="drop-zone" tabindex="0">
  <span class="drop-hint">Drop files here</span>
  <span class="drop-done" hidden>✓ Uploaded</span>
</div>
```

```css
.drop-zone { position: relative; border: 2px dashed #475569; border-radius: 12px; padding: 24px; text-align: center;
             transition: border-color 200ms, background-color 200ms, scale 200ms var(--spring); }
.drop-zone.is-over { border-color: #38bdf8; background: rgb(56 189 248 / .08); scale: 1.03; }   /* zone lights up */
.file-chip { position: fixed; z-index: 1000; pointer-events: none; padding: 8px 10px; border-radius: 8px;
             background: #334155; color: #fff; box-shadow: 0 12px 28px rgb(0 0 0 / .35); }
```

```js
function fileDrop(zone, upload) {
  let chip = null;
  const place = (x, y) => { chip.style.left = `${x - 40}px`; chip.style.top = `${y - 20}px`; };
  zone.ownerDocument.addEventListener('dragover', (e) => {
    e.preventDefault();
    const over = zone.contains(e.target);
    zone.classList.toggle('is-over', over);
    if (!chip) {                                                     // the dragged file lifts to 110%
      chip = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'file-chip', textContent: '📄 File' }));
      chip.animate([{ scale: 1 }, { scale: 1.1 }], { duration: 200, fill: 'forwards', easing: 'ease-out' });
    }
    place(e.clientX, e.clientY);
  });
  const clear = () => { zone.classList.remove('is-over'); chip?.remove(); chip = null; };
  zone.ownerDocument.addEventListener('dragleave', (e) => { if (!e.relatedTarget) clear(); });
  zone.addEventListener('drop', async (e) => {
    e.preventDefault();
    const files = [...e.dataTransfer.files];
    if (!chip) return;
    chip.textContent = `📄 ${files[0]?.name ?? 'File'}`;
    const z = zone.getBoundingClientRect(), c = chip.getBoundingClientRect();
    await chip.animate([                                              // lands in the zone at 55%
      { transform: 'translate(0, 0) scale(1.1)' },
      { transform: `translate(${z.left + z.width / 2 - (c.left + c.width / 2)}px, ${z.top + z.height / 2 - (c.top + c.height / 2)}px) scale(0.5)`, offset: 0.8 },
      { transform: `translate(${z.left + z.width / 2 - (c.left + c.width / 2)}px, ${z.top + z.height / 2 - (c.top + c.height / 2)}px) scale(0.55)` },
    ], { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }).finished;
    clear();
    await upload(files);
    zone.querySelector('.drop-hint').hidden = true;
    const done = zone.querySelector('.drop-done');
    done.hidden = false;
    done.animate([{ scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 300, easing: 'ease-out' });
  });
}
```

The OS draws its own drag image for files from the desktop; the chip above is
the in-page stand-in that lifts and lands. Always keep a normal
`<input type="file">` next to the zone for keyboard and screen-reader users.

### 48 Payment: burst on the win

```html
<button class="pay">Pay $24</button>
```

```css
.confetti { position: fixed; width: 6px; height: 10px; border-radius: 2px; pointer-events: none; z-index: 1000; }
```

```js
// 18 pieces, highest point at 460 ms, then they fall and fade (1000 ms total).
function confetti(fromEl, { pieces = 18, peakMs = 460, duration = 1000 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = fromEl.getBoundingClientRect();
  const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
  const colors = ['#38bdf8', '#f43f5e', '#fbbf24', '#a3e635', '#e2e8f0'];
  for (let i = 0; i < pieces; i++) {
    const el = document.body.appendChild(Object.assign(document.createElement('span'), { className: 'confetti' }));
    el.style.left = `${x0}px`; el.style.top = `${y0}px`;
    el.style.background = colors[i % colors.length];
    const height = 70 + Math.random() * 50;                     // how high this piece rises
    const g = (2 * height) / (peakMs / 1000) ** 2;               // gravity so the peak is at 460 ms
    const vy = g * (peakMs / 1000);
    const vx = (Math.random() - 0.5) * 260;
    const spin = (Math.random() - 0.5) * 720;
    const frames = Array.from({ length: 11 }, (_, k) => {
      const t = (k / 10) * (duration / 1000);
      return { transform: `translate(${vx * t}px, ${-vy * t + 0.5 * g * t * t}px) rotate(${spin * t}deg)`,
               opacity: k < 8 ? 1 : 1 - (k - 7) / 3 };
    });
    el.animate(frames, { duration, easing: 'linear' }).finished.then(() => el.remove());
  }
}

// usage
document.querySelector('.pay').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  // await pay();                                          // the real payment first
  btn.textContent = '✓ Paid';
  confetti(btn);
});
```

---

## React (Framer Motion)

```jsx
import { motion, AnimatePresence, useMotionValue, animate } from 'motion/react';
import { useState } from 'react';

const spring = { type: 'spring', stiffness: 400, damping: 20 };

// 43 Bottom sheet: follows, snaps to the nearest stop with a small overshoot
export function BottomSheet({ stops = [72, 146, 560], height = 600, children }) {
  const yFor = (visible) => height - visible;
  const y = useMotionValue(yFor(stops[0]));
  return (
    <motion.section role="dialog" drag="y" style={{ y, position: 'fixed', left: 0, right: 0, bottom: 0, height, touchAction: 'none' }}
      dragConstraints={{ top: yFor(stops.at(-1)), bottom: yFor(stops[0]) }} dragElastic={0.35} dragMomentum={false}
      onDragEnd={(_, info) => {
        const projected = y.get() + info.velocity.y * 0.15;
        const target = stops.map(yFor).reduce((a, b) => (Math.abs(b - projected) < Math.abs(a - projected) ? b : a));
        animate(y, target, { type: 'spring', stiffness: 380, damping: 26, velocity: info.velocity.y });   // ~7 px overshoot
      }}>
      {children}
    </motion.section>
  );
}

// 44 Tooltip: scale 50% -> 100% from the arrow
export function Tooltip({ label, children }) {
  const [show, setShow] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}
          onPointerEnter={() => setShow(true)} onPointerLeave={() => setShow(false)}
          onFocus={() => setShow(true)} onBlur={() => setShow(false)}>
      {children}
      <AnimatePresence>
        {show && (
          <motion.span role="tooltip"
            style={{ position: 'absolute', bottom: 'calc(100% + 10px)', left: '50%', x: '-50%', whiteSpace: 'nowrap',
                     transformOrigin: '50% calc(100% + 6px)' }}            // origin = arrow tip
            initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.12 } }} transition={spring}>
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

// 45 Typing dots
export function TypingDots({ name }) {
  return (
    <span role="status" aria-label={`${name} is typing`} style={{ display: 'inline-flex', gap: 4 }}>
      {[0, 1, 2].map((i) => (
        <motion.i key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#94a3b8' }}
          animate={{ y: [0, -5, 0, 0], opacity: [0.5, 1, 0.5, 0.5] }}
          transition={{ duration: 1, times: [0, 0.25, 0.5, 1], repeat: Infinity, delay: i * 0.1, ease: 'easeInOut' }} />  // 100 ms apart
      ))}
    </span>
  );
}

// 46 Toasts: newest slides up 64 px, older ones stack at 92%
export function Toasts({ toasts }) {           // toasts: [{ id, text }], newest last
  const list = [...toasts].reverse();
  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', display: 'grid' }}>
      <AnimatePresence>
        {list.map((t, i) => (
          <motion.div key={t.id} layout style={{ gridArea: '1 / 1', zIndex: 100 - i }}
            initial={{ y: 64, opacity: 0 }}
            animate={{ y: -i * 10, scale: Math.pow(0.92, i), opacity: i > 2 ? 0 : 1 - i * 0.25 }}
            exit={{ opacity: 0, y: 16, transition: { duration: 0.2 } }} transition={spring}>
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// 47 File drop (in-app draggable file): lifts to 110%, lands at 55%
export function DraggableFile({ zoneRef, onDropped }) {
  const [landed, setLanded] = useState(false);
  return (
    <motion.div drag dragSnapToOrigin={!landed} whileDrag={{ scale: 1.1, boxShadow: '0 12px 28px rgba(0,0,0,.35)' }}
      animate={landed ? { scale: 0.55 } : { scale: 1 }} transition={spring}
      onDragEnd={(e, info) => {
        const z = zoneRef.current.getBoundingClientRect();
        const inside = info.point.x > z.left && info.point.x < z.right && info.point.y > z.top && info.point.y < z.bottom;
        if (inside) { setLanded(true); onDropped(); }
      }}>📄 File</motion.div>
  );
}

// 48 Confetti: 18 pieces, peak at 460 ms
export function Confetti({ fire, pieces = 18, peak = 0.46, duration = 1 }) {
  if (!fire) return null;
  const colors = ['#38bdf8', '#f43f5e', '#fbbf24', '#a3e635', '#e2e8f0'];
  return (
    <span aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none' }}>
      {Array.from({ length: pieces }, (_, i) => {
        const h = 70 + ((i * 37) % 50), g = (2 * h) / (peak * peak), vy = g * peak, vx = (((i * 53) % 100) / 100 - 0.5) * 260;
        const ts = Array.from({ length: 11 }, (_, k) => (k / 10) * duration);
        return (
          <motion.span key={`${fire}-${i}`} style={{ position: 'absolute', width: 6, height: 10, borderRadius: 2, background: colors[i % colors.length] }}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x: ts.map((t) => vx * t), y: ts.map((t) => -vy * t + 0.5 * g * t * t), rotate: ts.map((t) => (i % 2 ? 1 : -1) * 360 * t),
                       opacity: ts.map((_, k) => (k < 8 ? 1 : 1 - (k - 7) / 3)) }}
            transition={{ duration, ease: 'linear' }} />
        );
      })}
    </span>
  );
}
// <button style={{ position: 'relative' }} onClick={pay}>{paid ? '✓ Paid' : 'Pay $24'}<Confetti fire={paidCount} /></button>
```

---

## SwiftUI

```swift
// 43 Bottom sheet: built in, with detents
.sheet(isPresented: $show) {
    RideOptions().presentationDetents([.height(146), .medium, .large])   // follows, snaps with a spring
}

// 44 Tooltip: .popover on iOS 16.4+ with .presentationCompactAdaptation(.popover) grows from its arrow;
// custom: .scaleEffect(show ? 1 : 0.5, anchor: .bottom).opacity(show ? 1 : 0).animation(.spring(duration: 0.25, bounce: 0.3), value: show)

// 45 Typing dots
HStack(spacing: 4) {
    ForEach(0..<3) { i in
        Circle().frame(width: 6, height: 6)
            .phaseAnimator([0.0, -5.0, 0.0]) { v, y in v.offset(y: y) } animation: { _ in .easeInOut(duration: 0.25).delay(Double(i) * 0.1) }
    }
}

// 46 Toasts: ZStack of the last 3, newest on top
ZStack(alignment: .bottom) {
    ForEach(Array(toasts.suffix(3).reversed().enumerated()), id: \.element.id) { i, t in
        ToastView(t).scaleEffect(pow(0.92, Double(i))).offset(y: -CGFloat(i) * 10).opacity(1 - Double(i) * 0.25).zIndex(Double(-i))
            .transition(.move(edge: .bottom).combined(with: .opacity))
    }
}
.animation(.spring(duration: 0.45, bounce: 0.3), value: toasts.map(\.id))

// 47 File drop: .onDrop / .dropDestination(for: URL.self) { urls, _ in ... } isTargeted: { over = $0 }
// zone: .scaleEffect(over ? 1.03 : 1); dropped item: matchedGeometryEffect into the zone at scaleEffect(0.55)

// 48 Confetti: Canvas + TimelineView; for each piece y = -vy*t + 0.5*g*t*t with g = 2h / 0.46^2 (peak at 460 ms)
```

---

## Jetpack Compose

```kotlin
// 43 Bottom sheet: ModalBottomSheet / BottomSheetScaffold follow and snap already.
// Custom stops: AnchoredDraggableState with anchors { Collapsed at 72dp; Half at 146dp; Full at maxHeight }
// and snapAnimationSpec = spring(dampingRatio = 0.8f, stiffness = 380f) for the small overshoot.

// 44 Tooltip: Material 3 TooltipBox(positionProvider = TooltipDefaults.rememberPlainTooltipPositionProvider(), ...)
// custom: AnimatedVisibility(enter = scaleIn(initialScale = 0.5f, transformOrigin = TransformOrigin(0.5f, 1f)) + fadeIn())

// 45 Typing dots
val t = rememberInfiniteTransition(label = "typing")
Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
    repeat(3) { i ->
        val y by t.animateFloat(0f, 0f, infiniteRepeatable(keyframes {
            durationMillis = 1000; 0f at 0; -5f at 250 using FastOutSlowInEasing; 0f at 500
        }, initialStartOffset = StartOffset(i * 100)), label = "d$i")                     // 100 ms apart
        Box(Modifier.offset(y = y.dp).size(6.dp).background(Color(0xFF94A3B8), CircleShape))
    }
}

// 46 Toasts: Box of the last 3; for index i (0 = newest) animate
// scale = 0.92f.pow(i), translationY = -10.dp * i, alpha = 1 - 0.25f * i; enter = slideInVertically { 64.dp } + fadeIn()

// 47 File drop: Modifier.dragAndDropTarget(shouldStartDragAndDrop = { true }, target = object : DragAndDropTarget {
//     override fun onEntered(event: DragAndDropEvent) { over = true }  // zone scale 1.03
//     override fun onDrop(event: DragAndDropEvent): Boolean { landed = true; return true } })   // item scale -> 0.55

// 48 Confetti
val t = remember { Animatable(0f) }
LaunchedEffect(paid) { if (paid) { t.snapTo(0f); t.animateTo(1f, tween(1000, easing = LinearEasing)) } }
Canvas(Modifier.fillMaxSize()) {
    pieces.forEach { p ->                         // p.h, p.vx, p.color precomputed for 18 pieces
        val s = t.value                            // seconds (duration 1 s)
        val g = 2 * p.h / (0.46f * 0.46f); val vy = g * 0.46f
        drawRect(p.color, topLeft = origin + Offset(p.vx * s, -vy * s + 0.5f * g * s * s), size = Size(6f, 10f),
                 alpha = if (s < 0.7f) 1f else (1 - s) / 0.3f)
    }
}
```
