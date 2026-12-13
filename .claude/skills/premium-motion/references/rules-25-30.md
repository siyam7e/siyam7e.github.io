# Rules 25-30: speed dial, slider, large title, long press, page dots, side menu

Uses the shared tokens from `web.md` (`--spring`, `--ease-out`,
`--ease-in-out`). Contents: Web · React (Framer Motion) · SwiftUI · Compose

---

## Web

### 25 Speed dial: fan out, don't pop

```html
<div class="dial">
  <button class="dial-action" aria-label="Share" tabindex="-1">↗</button>
  <button class="dial-action" aria-label="Note" tabindex="-1">✎</button>
  <button class="dial-action" aria-label="Reminder" tabindex="-1">⏱</button>
  <button class="dial-main" aria-expanded="false" aria-label="More actions">+</button>
</div>
```

```css
.dial { position: relative; display: inline-flex; flex-direction: column-reverse; align-items: center; gap: 12px; }
.dial-main { transition: rotate 250ms var(--spring); }
.dial-main[aria-expanded="true"] { rotate: 45deg; }                 /* + turns 45° into x */
.dial-action { opacity: 0; scale: 0.3; translate: 0 var(--from, 40px); pointer-events: none;
               transition: opacity 150ms, scale 450ms var(--spring), translate 450ms var(--spring); }
.dial.is-open .dial-action { opacity: 1; scale: 1; translate: 0 0; pointer-events: auto; }
```

```js
function speedDial(dial) {
  const main = dial.querySelector('.dial-main');
  const actions = [...dial.querySelectorAll('.dial-action')].reverse();  // nearest the button first
  actions.forEach((a, i) => a.style.setProperty('--from', `${(i + 1) * 52}px`)); // start at the button
  main.addEventListener('click', () => {
    const open = !dial.classList.contains('is-open');
    main.setAttribute('aria-expanded', String(open));
    actions.forEach((a, i) => {
      a.style.transitionDelay = open ? `${i * 100}ms` : `${(actions.length - 1 - i) * 40}ms`; // 100 ms apart
      a.tabIndex = open ? 0 : -1;
    });
    dial.classList.toggle('is-open', open);
  });
}
```

### 26 Slider: grow when grabbed

```html
<div class="slider">
  <output class="slider-bubble">80</output>
  <input type="range" min="0" max="100" value="80" aria-label="Volume">
</div>
```

```css
.slider { position: relative; padding-top: 36px; }
.slider input { width: 100%; }
.slider input::-webkit-slider-thumb { transition: scale 250ms var(--spring); }
.slider input::-moz-range-thumb     { transition: scale 250ms var(--spring); }
.slider.is-grabbed input::-webkit-slider-thumb { scale: 1.4; }      /* thumb 140% */
.slider.is-grabbed input::-moz-range-thumb     { scale: 1.4; }
.slider-bubble { position: absolute; top: 0; left: 0; translate: -50% 0;
                 opacity: 0; scale: 0.6; transition: opacity 150ms, scale 250ms var(--spring); }
.slider.is-grabbed .slider-bubble { opacity: 1; scale: 1; }
```

```js
function trailingSlider(root) {
  const input = root.querySelector('input'), bubble = root.querySelector('output');
  const thumbX = () => {
    const t = (input.value - input.min) / (input.max - input.min);
    const thumb = 20;                                    // approximate thumb width in px
    return thumb / 2 + t * (input.offsetWidth - thumb);
  };
  let x = thumbX(), raf = null;
  const follow = () => {                                 // the bubble trails behind the thumb
    const target = thumbX();
    x += (target - x) * 0.25;
    bubble.style.left = `${x}px`;
    raf = Math.abs(target - x) > 0.3 ? requestAnimationFrame(follow) : null;
  };
  input.addEventListener('input', () => { bubble.value = input.value; raf ??= requestAnimationFrame(follow); });
  input.addEventListener('pointerdown', () => root.classList.add('is-grabbed'));
  const release = () => root.classList.remove('is-grabbed');
  input.addEventListener('pointerup', release);
  input.addEventListener('pointercancel', release);
  bubble.style.left = `${x}px`;
}
```

### 27 Large title: shrink, don't vanish

```html
<header class="nav"><span class="nav-title" aria-hidden="true">Inbox</span></header>
<h1 class="large-title">Inbox</h1>
<main>...</main>
```

```css
.nav { position: sticky; top: 0; height: 44px; display: grid; place-items: center; }
.nav-title { font-size: 18px; opacity: 0; }
.large-title { font-size: 34px; transform-origin: left center; margin: 0; }
```

```js
// Progress is tied to the scroll position, not to a timer.
function largeTitle(title, navTitle, range = 60) {
  const update = () => {
    const p = Math.min(1, Math.max(0, scrollY / range));     // 0 = large, 1 = compact
    const s = 1 - p * (1 - 18 / 34);                          // 34 px -> 18 px
    title.style.transform = `translateY(${p * -8}px) scale(${s})`;
    title.style.opacity = 1 - p;
    navTitle.style.opacity = p;                                // compact title takes over
  };
  addEventListener('scroll', update, { passive: true });
  update();
}
```

CSS-only alternative in Chromium: `animation-timeline: scroll()` on the title
with `animation-range: 0 60px`.

### 28 Long press: sink, then lift

```css
.pressable { transition: scale 400ms linear; }
.pressable.is-holding { scale: 0.95; }                                 /* sinks during the hold */
.pressable.is-lifted { scale: 1.05; transition: scale 350ms var(--spring);  /* lifts 5% */
                       box-shadow: 0 16px 32px rgb(0 0 0 / .3); position: relative; z-index: 20; }
.dim { position: fixed; inset: 0; background: rgb(0 0 0 / .35); opacity: 0; transition: opacity 200ms; pointer-events: none; }
.dim.is-on { opacity: 1; pointer-events: auto; }
```

```js
function longPress(el, openMenu, { hold = 400 } = {}) {
  let timer = null;
  const cancel = () => { clearTimeout(timer); el.classList.remove('is-holding'); };
  el.addEventListener('pointerdown', () => {
    el.classList.add('is-holding');
    timer = setTimeout(() => {
      el.classList.replace('is-holding', 'is-lifted');
      navigator.vibrate?.(10);
      openMenu(el, () => el.classList.remove('is-lifted'));   // call the second arg on close
    }, hold);                                                  // 400 ms hold
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
```

Also open the same menu from the keyboard (Shift+F10 / the context-menu key)
and from a visible "more" button: long press alone is not discoverable.

### 29 Page dots: stretch, then snap

```html
<div class="dots" role="tablist" aria-label="Slides">
  <span class="dots-pill" aria-hidden="true"></span>
  <button role="tab" aria-selected="true" aria-label="Slide 1"></button>
  <button role="tab" aria-selected="false" aria-label="Slide 2"></button>
  <button role="tab" aria-selected="false" aria-label="Slide 3"></button>
  <button role="tab" aria-selected="false" aria-label="Slide 4"></button>
</div>
```

```css
.dots { position: relative; display: flex; gap: 12px; }
.dots button { width: 8px; height: 8px; border-radius: 50%; border: 0; padding: 0; background: #475569; }
.dots-pill { position: absolute; top: 0; height: 8px; border-radius: 4px; background: #38bdf8;
             transition: left 260ms var(--ease-out), right 260ms var(--ease-out); }
```

```js
function pageDots(root) {
  const pill = root.querySelector('.dots-pill');
  const dots = [...root.querySelectorAll('button')];
  let current = 0;
  const place = (i) => {
    const d = dots[i];
    pill.style.left = `${d.offsetLeft}px`;
    pill.style.right = `${root.clientWidth - d.offsetLeft - d.offsetWidth}px`;
  };
  place(0);
  return function go(i) {
    if (i === current) return;
    const forward = i > current;
    // the leading edge moves first, the trailing edge 130 ms later
    pill.style.transitionDelay = forward ? '130ms, 0ms' : '0ms, 130ms';   // left, right
    dots[current].setAttribute('aria-selected', 'false');
    dots[i].setAttribute('aria-selected', 'true');
    current = i;
    place(i);
  };
}
```

### 30 Side menu: push, don't cover

```html
<nav class="side-menu" aria-label="Main" inert>...</nav>
<div class="page">
  ...
  <button class="page-shield" aria-label="Close menu" tabindex="-1"></button>
</div>
```

```css
.side-menu { position: fixed; inset: 0 auto 0 0; width: 220px; }
.page { position: relative; min-height: 100vh; background: var(--bg, #0f172a);
        transform-origin: left center;
        transition: transform 450ms var(--ease-out), border-radius 450ms, box-shadow 450ms; }
body.menu-open .page {
  transform: translateX(150px) scale(0.86);         /* page -> 86%, slides 150 px */
  border-radius: 20px; box-shadow: -12px 0 40px rgb(0 0 0 / .35); overflow: hidden;
}
.page-shield { position: absolute; inset: 0; border: 0; background: transparent; display: none; z-index: 50; }
body.menu-open .page-shield { display: block; cursor: pointer; }   /* tap the page to close */
```

```js
function sideMenu(button, menu, page) {
  const shield = page.querySelector('.page-shield');
  const set = (open) => {
    document.body.classList.toggle('menu-open', open);
    button.setAttribute('aria-expanded', String(open));
    menu.inert = !open;
    (open ? menu.querySelector('a, button') : button)?.focus();
  };
  button.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
  shield.addEventListener('click', () => set(false));
  addEventListener('keydown', (e) => e.key === 'Escape' && set(false));
}
```

### Reduced motion (web)

```css
@media (prefers-reduced-motion: reduce) {
  .dial-action, .dial-main, .slider-bubble, .dots-pill, .page { transition-duration: 0ms !important; transition-delay: 0ms !important; }
  .pressable.is-holding { scale: 1; }
  .slider.is-grabbed input::-webkit-slider-thumb { scale: 1; }
}
```

---

## React (Framer Motion)

```jsx
import { motion, AnimatePresence, useScroll, useTransform, useMotionValue, useSpring, animate } from 'motion/react';
import { useRef, useState } from 'react';

const spring = { type: 'spring', stiffness: 400, damping: 18 };

// 25 Speed dial
export function SpeedDial({ actions }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column-reverse', alignItems: 'center', gap: 12 }}>
      <motion.button aria-expanded={open} aria-label="More actions" onClick={() => setOpen(!open)}
        animate={{ rotate: open ? 45 : 0 }} transition={spring}>+</motion.button>
      <AnimatePresence>
        {open && actions.map((a, i) => (
          <motion.button key={a.label} aria-label={a.label} onClick={a.onClick}
            initial={{ opacity: 0, scale: 0.3, y: (i + 1) * 52 }}           // start at the main button
            animate={{ opacity: 1, scale: 1, y: 0, transition: { ...spring, delay: i * 0.1 } }}   // 100 ms apart
            exit={{ opacity: 0, scale: 0.3, y: (i + 1) * 52, transition: { duration: 0.15, delay: (actions.length - 1 - i) * 0.04 } }}>
            {a.icon}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

// 26 Slider: thumb grows to 140%, the bubble trails on a soft spring
export function TrailingSlider({ value, onChange, width = 280 }) {
  const [grabbed, setGrabbed] = useState(false);
  const x = useMotionValue((value / 100) * width);
  const bubbleX = useSpring(x, { stiffness: 300, damping: 25 });     // trails behind
  return (
    <div style={{ position: 'relative', width, height: 48, paddingTop: 36 }}
         onPointerDown={() => setGrabbed(true)} onPointerUp={() => setGrabbed(false)} onPointerCancel={() => setGrabbed(false)}>
      <motion.output style={{ position: 'absolute', top: 0, x: bubbleX, translateX: '-50%' }}
        animate={{ opacity: grabbed ? 1 : 0, scale: grabbed ? 1 : 0.6 }}>{value}</motion.output>
      <div style={{ height: 4, background: '#334155', borderRadius: 2 }}>
        <div style={{ width: `${value}%`, height: '100%', background: '#38bdf8' }} />
      </div>
      <motion.div role="slider" tabIndex={0} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}
        drag="x" dragConstraints={{ left: 0, right: width }} dragElastic={0} dragMomentum={false}
        style={{ x, position: 'absolute', top: 30, marginLeft: -8, width: 16, height: 16, borderRadius: '50%', background: '#fff' }}
        animate={{ scale: grabbed ? 1.4 : 1 }} transition={spring}               // 140%
        onDrag={() => onChange(Math.round((x.get() / width) * 100))}
        onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const v = Math.min(100, Math.max(0, value + d)); x.set((v / 100) * width); onChange(v); } }} />
    </div>
  );
}

// 27 Large title tied to scroll
export function LargeTitle({ children }) {
  const { scrollY } = useScroll();
  const scale = useTransform(scrollY, [0, 60], [1, 18 / 34]);         // 34 -> 18 px
  const y = useTransform(scrollY, [0, 60], [0, -8]);
  const big = useTransform(scrollY, [0, 60], [1, 0]);
  const small = useTransform(scrollY, [0, 60], [0, 1]);
  return (
    <>
      <header style={{ position: 'sticky', top: 0, height: 44, display: 'grid', placeItems: 'center' }}>
        <motion.span aria-hidden style={{ fontSize: 18, opacity: small }}>{children}</motion.span>
      </header>
      <motion.h1 style={{ fontSize: 34, margin: 0, originX: 0, scale, y, opacity: big }}>{children}</motion.h1>
    </>
  );
}

// 28 Long press: sink for 400 ms, then lift 5%
export function LongPressItem({ children, onLongPress }) {
  const [phase, setPhase] = useState('idle');                 // idle | holding | lifted
  const timer = useRef();
  const start = () => { setPhase('holding'); timer.current = setTimeout(() => { setPhase('lifted'); onLongPress(() => setPhase('idle')); }, 400); };
  const cancel = () => { clearTimeout(timer.current); setPhase((p) => (p === 'holding' ? 'idle' : p)); };
  return (
    <motion.div onPointerDown={start} onPointerUp={cancel} onPointerLeave={cancel} onContextMenu={(e) => e.preventDefault()}
      animate={{ scale: phase === 'holding' ? 0.95 : phase === 'lifted' ? 1.05 : 1 }}
      transition={phase === 'holding' ? { duration: 0.4, ease: 'linear' } : spring}
      style={{ position: 'relative', zIndex: phase === 'lifted' ? 20 : 0 }}>
      {children}
    </motion.div>
  );
}

// 29 Page dots: edges 130 ms apart
export function PageDots({ count, index, dot = 8, gap = 12 }) {
  const prev = useRef(index);
  const forward = index >= prev.current;
  prev.current = index;
  const total = count * dot + (count - 1) * gap;
  const left = index * (dot + gap), right = total - left - dot;     // distances from each side
  const edge = (leads) => ({ duration: 0.26, ease: [0.22, 1, 0.36, 1], delay: leads ? 0 : 0.13 });
  return (
    <div style={{ position: 'relative', display: 'flex', gap, width: total }}>
      {Array.from({ length: count }, (_, i) => <span key={i} style={{ width: dot, height: dot, borderRadius: '50%', background: '#475569' }} />)}
      <motion.span aria-hidden initial={false}
        animate={{ left, right }}
        transition={{ left: edge(!forward), right: edge(forward) }}   // the leading edge moves first
        style={{ position: 'absolute', top: 0, height: dot, borderRadius: dot / 2, background: '#38bdf8' }} />
    </div>
  );
}

// 30 Side menu pushes the page
export function PushMenuLayout({ open, menu, children }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      <nav aria-label="Main" inert={!open} style={{ position: 'absolute', inset: '0 auto 0 0', width: 220 }}>{menu}</nav>
      <motion.div animate={open ? { x: 150, scale: 0.86, borderRadius: 20 } : { x: 0, scale: 1, borderRadius: 0 }}   // 86%, 150 px
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        style={{ originX: 0, position: 'relative', background: 'var(--bg, #0f172a)', overflow: 'hidden' }}>
        {children}
      </motion.div>
    </div>
  );
}
```

---

## SwiftUI

```swift
// 25 Speed dial
ZStack(alignment: .bottom) {
    ForEach(Array(actions.enumerated()), id: \.offset) { i, action in
        ActionButton(action)
            .offset(y: open ? -CGFloat(i + 1) * 56 : 0)
            .scaleEffect(open ? 1 : 0.3).opacity(open ? 1 : 0)
            .animation(.spring(duration: 0.45, bounce: 0.35).delay(open ? Double(i) * 0.1 : 0), value: open) // 100 ms apart
    }
    Button { open.toggle() } label: { Image(systemName: "plus").rotationEffect(.degrees(open ? 45 : 0)) }
        .animation(.spring(duration: 0.3, bounce: 0.3), value: open)
}

// 26 Slider: thumb 140% while editing, bubble trails
Slider(value: $value, in: 0...100) { editing in
    withAnimation(.spring(duration: 0.3, bounce: 0.35)) { grabbed = editing }
}
// custom thumb: .scaleEffect(grabbed ? 1.4 : 1); bubble: .offset(x: thumbX).animation(.spring(duration: 0.35), value: thumbX)

// 27 Large title: built in
NavigationStack { List { ... }.navigationTitle("Inbox") }       // .navigationBarTitleDisplayMode(.large)

// 28 Long press: sink, then lift - built into .contextMenu; custom:
Row()
    .scaleEffect(lifted ? 1.05 : holding ? 0.95 : 1)
    .animation(holding ? .linear(duration: 0.4) : .spring(duration: 0.35, bounce: 0.35), value: holding || lifted)
    .onLongPressGesture(minimumDuration: 0.4) { lifted = true } onPressingChanged: { holding = $0 }

// 29 Page dots: leading edge first, trailing 130 ms later
Capsule().fill(.cyan)
    .frame(width: right - left, height: 8).offset(x: left)
// on page change: withAnimation(.easeOut(duration: 0.26).delay(forward ? 0 : 0.13)) { right = newRight }
//                 withAnimation(.easeOut(duration: 0.26).delay(forward ? 0.13 : 0)) { left = newLeft }

// 30 Side menu pushes the page
ZStack(alignment: .leading) {
    SideMenu()
    Page()
        .clipShape(RoundedRectangle(cornerRadius: open ? 20 : 0))
        .scaleEffect(open ? 0.86 : 1, anchor: .leading)
        .offset(x: open ? 150 : 0)                              // 86%, 150 pt
        .shadow(radius: open ? 20 : 0)
        .animation(.spring(duration: 0.45, bounce: 0.1), value: open)
}
```

---

## Jetpack Compose

```kotlin
// 25 Speed dial
actions.forEachIndexed { i, action ->
    key(i) {
        val shown = remember { Animatable(0f) }
        LaunchedEffect(open) {
            if (open) { delay(i * 100L); shown.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = Spring.StiffnessMediumLow)) } // 100 ms apart
            else { delay((actions.size - 1 - i) * 40L); shown.animateTo(0f, tween(150)) }
        }
        SmallFloatingActionButton(onClick = action.onClick, modifier = Modifier.graphicsLayer {
            val v = shown.value
            translationY = (1 - v) * (i + 1) * 56.dp.toPx(); scaleX = 0.3f + 0.7f * v; scaleY = scaleX; alpha = v.coerceIn(0f, 1f)
        }) { Icon(action.icon, action.label) }
    }
}
FloatingActionButton(onClick = { open = !open }) {
    Icon(Icons.Default.Add, "More", Modifier.rotate(animateFloatAsState(if (open) 45f else 0f, label = "r").value))
}

// 26 Slider: Material 3 Slider with a custom thumb
val source = remember { MutableInteractionSource() }
val dragged by source.collectIsDraggedAsState()
val pressed by source.collectIsPressedAsState()
val thumbScale by animateFloatAsState(if (dragged || pressed) 1.4f else 1f, Motion.springy(), label = "t")  // 140%
Slider(value, onValueChange = { value = it }, interactionSource = source,
       thumb = { SliderDefaults.Thumb(source, Modifier.graphicsLayer { scaleX = thumbScale; scaleY = thumbScale }) })
// bubble x: animateFloatAsState(thumbX, spring(stiffness = 300f)) so it trails

// 27 Large title: built in
LargeTopAppBar(title = { Text("Inbox") },
    scrollBehavior = TopAppBarDefaults.exitUntilCollapsedScrollBehavior())   // shrinks with scroll

// 28 Long press: sink during the hold, then lift
val scale by animateFloatAsState(when { lifted -> 1.05f; holding -> 0.95f; else -> 1f },
    if (holding && !lifted) tween(400, easing = LinearEasing) else Motion.springy(), label = "lp")
Modifier.pointerInput(Unit) {
    detectTapGestures(onPress = {
        holding = true
        val job = launch { delay(400); lifted = true; openMenu() }
        tryAwaitRelease(); job.cancel(); holding = false
    })
}.graphicsLayer { scaleX = scale; scaleY = scale }

// 29 Page dots: two edges, 130 ms apart
val left by animateFloatAsState(page * step, tween(260, delayMillis = if (forward) 130 else 0, easing = Motion.EaseOut), label = "l")
val right by animateFloatAsState(page * step + dot, tween(260, delayMillis = if (forward) 0 else 130, easing = Motion.EaseOut), label = "r")
Box(Modifier.offset { IntOffset(left.roundToInt(), 0) }
    .width(with(LocalDensity.current) { (right - left).toDp() }).height(8.dp)
    .background(Color(0xFF38BDF8), CircleShape))

// 30 Side menu pushes the page
val p by animateFloatAsState(if (open) 1f else 0f, spring(dampingRatio = 0.9f, stiffness = 300f), label = "menu")
Box {
    SideMenu()
    Page(Modifier.graphicsLayer {
        translationX = 150.dp.toPx() * p; scaleX = 1 - 0.14f * p; scaleY = scaleX     // 86%, 150 dp
        transformOrigin = TransformOrigin(0f, 0.5f); shape = RoundedCornerShape(20.dp * p); clip = true
    })
}
```
