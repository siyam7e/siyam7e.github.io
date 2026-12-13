# Rules 37-42: copy button, text field, checkout steps, map pin, delete into the bin, photo viewer

Uses the shared tokens from `web.md` (`--spring`, `--ease-out`,
`--ease-in-out`). Contents: Web · React (Framer Motion) · SwiftUI · Compose

---

## Web

### 37 Copy button: morph, don't swap

```html
<button class="copy" data-text="motion.ui/p/5">
  <span class="copy-icons" aria-hidden="true">
    <svg class="i-copy" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
    <svg class="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>
  </span>
  <span class="copy-label">Copy</span>
</button>
```

```css
.copy { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; overflow: hidden; }
.copy-icons { position: relative; width: 16px; height: 16px; }
.copy-icons svg { position: absolute; inset: 0; fill: none; stroke: currentColor; stroke-width: 2;
                  stroke-linecap: round; stroke-linejoin: round;
                  transition: opacity 150ms, scale 300ms var(--spring), rotate 300ms var(--spring); }
.i-check { opacity: 0; scale: 0.5; rotate: -45deg; }
.i-check path { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 250ms var(--ease-out) 80ms; }
.copy.is-copied .i-copy { opacity: 0; scale: 0.5; rotate: 45deg; }        /* copy icon turns away... */
.copy.is-copied .i-check { opacity: 1; scale: 1; rotate: 0deg; }          /* ...as the check turns in */
.copy.is-copied .i-check path { stroke-dashoffset: 0; }
.copy.is-copied { background: #38bdf8; color: #0f172a; }
```

```js
function copyButton(btn, { resetAfter = 1800 } = {}) {
  const label = btn.querySelector('.copy-label');
  let timer;
  const setLabel = (text) => {
    const from = btn.offsetWidth;
    label.textContent = text;
    const to = btn.offsetWidth;                                 // e.g. 36 px wider for "Copied"
    btn.animate([{ width: `${from}px` }, { width: `${to}px` }],
      { duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' });
  };
  btn.addEventListener('click', async () => {
    await navigator.clipboard?.writeText(btn.dataset.text).catch(() => {});
    clearTimeout(timer);
    btn.classList.add('is-copied');
    setLabel('Copied');
    timer = setTimeout(() => { btn.classList.remove('is-copied'); setLabel('Copy'); }, resetAfter);
  });
}
```

### 38 Text field: float, don't vanish

```html
<div class="field">
  <input id="email" type="email" placeholder=" " autocomplete="email">
  <label for="email">Email address</label>
</div>
```

```css
.field { position: relative; padding-top: 14px; }
.field input { width: 100%; font-size: 16px; padding: 10px 0 6px; border: 0; border-bottom: 1px solid #334155;
               background: transparent; color: inherit; outline: none; }
.field label { position: absolute; left: 0; top: 24px; font-size: 20px; color: #64748b; pointer-events: none;
               transform-origin: left top; transition: transform 220ms var(--ease-out), color 220ms; }
/* focused or filled: the placeholder floats up into a 14 px label */
.field input:focus + label,
.field input:not(:placeholder-shown) + label { transform: translateY(-22px) scale(0.7); color: #38bdf8; }   /* 20 -> 14 px */
.field::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: #38bdf8;
                transform: scaleX(0); transition: transform 250ms var(--ease-out); }   /* origin centre by default */
.field:focus-within::after { transform: scaleX(1); }                                    /* line grows from the centre */
```

### 39 Checkout steps: draw, fill, wake

```html
<ol class="steps">
  <li class="step is-done">Cart</li><li class="line is-full"></li>
  <li class="step is-current">Shipping</li><li class="line"></li>
  <li class="step">Payment</li>
</ol>
<button class="steps-next">Continue</button>
```

```css
.steps { display: flex; align-items: center; list-style: none; padding: 0; gap: 8px; }
.step { position: relative; padding-top: 30px; color: #64748b; }
.step::before { content: ''; position: absolute; top: 0; left: 50%; width: 22px; height: 22px; margin-left: -11px;
                border-radius: 50%; border: 2px solid #475569; box-sizing: border-box;
                transition: background-color 200ms, border-color 200ms, box-shadow 300ms; }
.step.is-current { color: #e2e8f0; }
.step.is-current::before { border-color: #38bdf8; box-shadow: 0 0 0 4px rgb(56 189 248 / .2); }
.step.is-done::before { background: #38bdf8 center / 12px no-repeat
  url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230f172a' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5L20 7'/%3E%3C/svg%3E");
  border-color: #38bdf8; }
.step.is-waking::before { animation: wake 400ms var(--spring); }
@keyframes wake { 0% { scale: 0.8; } 60% { scale: 1.2; } 100% { scale: 1; } }
.line { flex: 1; height: 2px; background: #334155; position: relative; overflow: hidden; }
.line::after { content: ''; position: absolute; inset: 0; background: #38bdf8; transform: scaleX(0); transform-origin: left;
               transition: transform 400ms var(--ease-in-out); }        /* line fills in 400 ms */
.line.is-full::after { transform: scaleX(1); }
```

```js
function checkoutSteps(list) {
  return function next() {
    const current = list.querySelector('.step.is-current');
    const line = current?.nextElementSibling, nextStep = line?.nextElementSibling;
    if (!nextStep) return;
    current.classList.replace('is-current', 'is-done');          // 1. draw: the current step fills with a tick
    line.classList.add('is-full');                               // 2. fill: the line fills (400 ms)
    line.addEventListener('transitionend', () => {               // 3. wake: then the next step lights up
      nextStep.classList.add('is-current', 'is-waking');
      nextStep.addEventListener('animationend', () => nextStep.classList.remove('is-waking'), { once: true });
    }, { once: true });
  };
}
```

### 40 Map pin: drop, then bounce

```html
<div class="map">
  <div class="pin" hidden><svg viewBox="0 0 24 32" width="24" height="32"><path d="M12 0a12 12 0 0 0-12 12c0 9 12 20 12 20s12-11 12-20A12 12 0 0 0 12 0z" fill="#38bdf8"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg></div>
  <span class="pin-ripple" hidden></span>
  <span class="pin-label" hidden>Pickup here</span>
</div>
```

```css
.map { position: relative; }
.pin, .pin-ripple, .pin-label { position: absolute; left: var(--x); top: var(--y); }
.pin { translate: -50% -100%; transform-origin: 50% 100%; }
.pin-ripple { width: 40px; height: 14px; margin: -7px 0 0 -20px; border-radius: 50%; border: 2px solid #38bdf8; }
.pin-label { translate: 14px -150%; opacity: 0; transition: opacity 200ms; }
.pin-label.is-on { opacity: 1; }
```

```js
async function dropPin(map, x, y) {
  const pin = map.querySelector('.pin'), ripple = map.querySelector('.pin-ripple'), label = map.querySelector('.pin-label');
  for (const el of [pin, ripple, label]) { el.hidden = false; el.style.setProperty('--x', `${x}px`); el.style.setProperty('--y', `${y}px`); }
  label.classList.remove('is-on');
  ripple.animate([{ scale: 0.3, opacity: 1 }, { scale: 2, opacity: 0 }],            // ripple when it lands
    { duration: 600, delay: 200, easing: 'ease-out', fill: 'both' });
  await pin.animate([
    { transform: 'translateY(-80px)', opacity: 0, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },   // falls...
    { transform: 'translateY(0) scale(1.1, 0.85)', opacity: 1, offset: 0.2, easing: 'ease-out' }, // ...lands in 200 ms
    { transform: 'translateY(-14px) scale(1)', offset: 0.4, easing: 'ease-in' },                 // bounce 1
    { transform: 'translateY(0) scale(1.04, 0.96)', offset: 0.6, easing: 'ease-out' },
    { transform: 'translateY(-5px)', offset: 0.78, easing: 'ease-in' },                          // bounce 2
    { transform: 'translateY(0)' },
  ], { duration: 1000 }).finished;
  label.classList.add('is-on');
}
```

### 41 Delete a file: fly into the bin

```html
<ul class="files">
  <li>Q3 report.pdf <button class="file-del" aria-label="Delete Q3 report.pdf">×</button></li>
  <li>Old draft.docx <button class="file-del" aria-label="Delete Old draft.docx">×</button></li>
</ul>
<span class="bin" aria-hidden="true"><span class="bin-lid"></span><span class="bin-body"></span></span>
```

```css
.bin { position: relative; display: inline-block; width: 24px; height: 28px; }
.bin-lid { position: absolute; left: -2px; right: -2px; top: 0; height: 4px; border-radius: 2px; background: #94a3b8;
           transform-origin: left bottom; transition: rotate 200ms var(--ease-out); }
.bin-body { position: absolute; left: 2px; right: 2px; top: 6px; bottom: 0; border-radius: 0 0 4px 4px; background: #64748b; }
.bin.is-open .bin-lid { rotate: -35deg; }
.files li { overflow: hidden; }
```

```js
async function deleteIntoBin(row, bin) {
  const a = row.getBoundingClientRect(), b = bin.getBoundingClientRect();
  const ghost = row.cloneNode(true);
  Object.assign(ghost.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`,
                               margin: 0, pointerEvents: 'none', zIndex: 1000, transformOrigin: 'left center' });
  document.body.append(ghost);
  row.style.visibility = 'hidden';
  bin.classList.add('is-open');
  const dx = b.left + b.width / 2 - a.left, dy = b.top - a.top;
  await ghost.animate([                                              // shrinks and flies into the bin, 400 ms
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.6}px, ${Math.min(dy, 0) - 30}px) scale(0.4)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.1)`, opacity: 0 },
  ], { duration: 400, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' }).finished;
  ghost.remove();
  bin.classList.remove('is-open');
  bin.animate([{ scale: 1 }, { scale: 1.15 }, { scale: 1 }], { duration: 250 });
  // then the gap closes (rule 18)
  const h = row.offsetHeight;
  await row.animate([{ height: `${h}px` }, { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px' }],
    { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }).finished;
  row.remove();
}
```

### 42 Photo viewer: follow, then return

```html
<div class="grid"><img src="a.jpg" alt="Sunset" class="thumb"><img src="b.jpg" alt="Harbour" class="thumb"></div>
<div class="viewer" hidden><div class="viewer-bg"></div><img class="viewer-img" alt=""></div>
```

```css
.viewer { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; touch-action: none; }
.viewer[hidden] { display: none; }                    /* display: grid would override [hidden] */
.viewer-bg { position: absolute; inset: 0; background: #000; }
.viewer-img { position: relative; max-width: 100%; max-height: 100%; }
```

```js
function photoViewer(grid, viewer) {
  const img = viewer.querySelector('.viewer-img'), bg = viewer.querySelector('.viewer-bg');
  let thumb = null;
  // transform that puts the full image exactly over the thumbnail
  const toThumb = () => {
    const a = thumb.getBoundingClientRect(), b = img.getBoundingClientRect();
    return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  };
  const spring = getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out';

  grid.addEventListener('click', (e) => {
    if (!e.target.matches('.thumb')) return;
    thumb = e.target;
    img.src = thumb.src; img.alt = thumb.alt;
    viewer.hidden = false;
    img.style.transformOrigin = 'top left';
    img.animate([{ transform: toThumb() }, { transform: 'none' }], { duration: 400, easing: spring });
    bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
  });

  let y0 = null, dy = 0, last = 0, vy = 0;
  viewer.addEventListener('pointerdown', (e) => { y0 = e.clientY; last = e.timeStamp; viewer.setPointerCapture(e.pointerId); });
  viewer.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    const ndy = e.clientY - y0;
    vy = (ndy - dy) / Math.max(1, e.timeStamp - last); last = e.timeStamp; dy = ndy;
    const s = 1 - Math.min(0.4, Math.abs(dy) / 800);
    img.style.transform = `translateY(${dy}px) scale(${s})`;          // follows the finger 1:1, shrinks a little
    bg.style.opacity = 1 - Math.min(1, Math.abs(dy) / 300);
  });
  const release = async (e) => {
    if (y0 === null) return;
    y0 = null;
    if (e && e.timeStamp - last > 100) vy = 0;                        // finger stopped before lifting
    const from = img.style.transform;
    img.style.transform = '';
    if (Math.abs(dy) > 120 || Math.abs(vy) > 0.6) {                   // springs home into the thumbnail
      bg.animate([{ opacity: bg.style.opacity || 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      await img.animate([{ transform: from, transformOrigin: 'center' }, { transform: toThumb(), transformOrigin: 'top left' }],
        { duration: 450, easing: spring, fill: 'forwards' }).finished;
      viewer.hidden = true;
      img.getAnimations().forEach((a) => a.cancel()); bg.getAnimations().forEach((a) => a.cancel());
      bg.style.opacity = '';
      thumb.focus?.();
    } else {                                                           // springs back to full screen
      img.animate([{ transform: from }, { transform: 'none' }], { duration: 400, easing: spring });
      bg.style.opacity = '';
    }
    dy = 0;
  };
  viewer.addEventListener('pointerup', release);
  viewer.addEventListener('pointercancel', release);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !viewer.hidden) { dy = 200; y0 = 0; release(); } });
}
```

Make the thumbnails focusable (wrap them in `<button>`s) so the viewer can be
opened and closed from the keyboard too.

### Reduced motion (web)

```css
@media (prefers-reduced-motion: reduce) {
  .copy-icons svg, .i-check path, .field label, .field::after, .line::after { transition-duration: 0ms !important; transition-delay: 0ms !important; }
  .step.is-waking::before { animation: none; }
}
```

In JS, check `matchMedia('(prefers-reduced-motion: reduce)').matches` and skip
the pin drop, the bin flight and the viewer zoom (show the end state at once).

---

## React (Framer Motion)

```jsx
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'motion/react';
import { useState } from 'react';

const spring = { type: 'spring', stiffness: 400, damping: 22 };

// 37 Copy button: layout animation widens the button, the icons rotate past each other
export function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <motion.button layout transition={spring} onClick={copy}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', background: copied ? '#38bdf8' : undefined }}>
      <span style={{ position: 'relative', width: 16, height: 16 }} aria-hidden>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={copied ? 'check' : 'copy'} style={{ position: 'absolute', inset: 0 }}
            initial={{ opacity: 0, scale: 0.5, rotate: -45 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.5, rotate: 45 }} transition={spring}>
            {copied ? '✓' : '⧉'}
          </motion.span>
        </AnimatePresence>
      </span>
      <motion.span layout="position">{copied ? 'Copied' : 'Copy'}</motion.span>
    </motion.button>
  );
}

// 38 Floating label: 20 -> 14 px, line grows from the centre
export function FloatingField({ id, label, value, onChange, type = 'text' }) {
  const [focus, setFocus] = useState(false);
  const up = focus || value.length > 0;
  return (
    <div style={{ position: 'relative', paddingTop: 14 }}>
      <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={{ width: '100%', fontSize: 16, border: 0, borderBottom: '1px solid #334155', background: 'transparent', outline: 'none', padding: '10px 0 6px' }} />
      <motion.label htmlFor={id} initial={false}
        animate={{ y: up ? -22 : 0, scale: up ? 0.7 : 1, color: up ? '#38bdf8' : '#64748b' }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{ position: 'absolute', left: 0, top: 24, fontSize: 20, originX: 0, originY: 0, pointerEvents: 'none' }}>{label}</motion.label>
      <motion.span animate={{ scaleX: focus ? 1 : 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: '#38bdf8' }} />
    </div>
  );
}

// 39 Checkout steps
export function Steps({ steps, current }) {
  return (
    <ol style={{ display: 'flex', alignItems: 'center', gap: 8, listStyle: 'none', padding: 0 }}>
      {steps.map((s, i) => (
        <li key={s} style={{ display: 'contents' }}>
          <motion.span aria-current={i === current ? 'step' : undefined}
            animate={{ scale: i === current ? [0.8, 1.2, 1] : 1, backgroundColor: i < current ? '#38bdf8' : 'rgba(0,0,0,0)',
                       borderColor: i <= current ? '#38bdf8' : '#475569' }}
            transition={{ delay: i === current ? 0.4 : 0, duration: 0.4 }}        // wakes after the line fills
            style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid', display: 'grid', placeItems: 'center' }}>
            {i < current ? '✓' : ''}
          </motion.span>
          {i < steps.length - 1 && (
            <span style={{ flex: 1, height: 2, background: '#334155', overflow: 'hidden' }}>
              <motion.span style={{ display: 'block', height: '100%', background: '#38bdf8', originX: 0 }}
                animate={{ scaleX: i < current ? 1 : 0 }} transition={{ duration: 0.4, ease: [0.65, 0, 0.35, 1] }} />  {/* 400 ms */}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

// 40 Map pin: drop, land in 200 ms, 2 bounces
export function MapPin({ x, y, label }) {
  return (
    <>
      <motion.svg viewBox="0 0 24 32" width={24} height={32}
        style={{ position: 'absolute', left: x - 12, top: y - 32, originY: 1 }}
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: [-80, 0, -14, 0, -5, 0], scaleY: [1, 0.85, 1, 0.96, 1, 1], opacity: [0, 1, 1, 1, 1, 1] }}
        transition={{ duration: 1, times: [0, 0.2, 0.4, 0.6, 0.78, 1], ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'] }}>
        <path d="M12 0a12 12 0 0 0-12 12c0 9 12 20 12 20s12-11 12-20A12 12 0 0 0 12 0z" fill="#38bdf8" /><circle cx={12} cy={12} r={4.5} fill="#fff" />
      </motion.svg>
      <motion.span style={{ position: 'absolute', left: x - 20, top: y - 7, width: 40, height: 14, borderRadius: '50%', border: '2px solid #38bdf8' }}
        initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 2, opacity: [0, 1, 0] }} transition={{ delay: 0.2, duration: 0.6 }} />
      <motion.span style={{ position: 'absolute', left: x + 14, top: y - 48 }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>{label}</motion.span>
    </>
  );
}

// 41 Delete into the bin: exit animation flies toward the bin (pass its offset)
export function FileRow({ name, binOffset, onDelete }) {
  return (
    <motion.li layout style={{ overflow: 'hidden', listStyle: 'none' }}
      exit={{ x: [0, binOffset.x * 0.6, binOffset.x], y: [0, Math.min(binOffset.y, 0) - 30, binOffset.y],
              scale: [1, 0.4, 0.1], opacity: [1, 1, 0], transition: { duration: 0.4 } }}>   {/* 400 ms */}
      {name} <button aria-label={`Delete ${name}`} onClick={onDelete}>×</button>
    </motion.li>
  );
}
// Wrap the rows in <AnimatePresence> and the list in <motion.ul layout>; the remaining
// rows close the gap through their own `layout` animation.

// 42 Photo viewer: shared element + drag to dismiss
export function PhotoViewer({ photo, onClose }) {
  const y = useMotionValue(0);
  const scale = useTransform(y, [-400, 0, 400], [0.6, 1, 0.6]);
  const bg = useTransform(y, [-300, 0, 300], [0, 1, 0]);
  return (
    <motion.div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', zIndex: 100 }}>
      <motion.div style={{ position: 'absolute', inset: 0, background: '#000', opacity: bg }} />
      <motion.img layoutId={`photo-${photo.id}`} src={photo.src} alt={photo.alt}
        drag="y" dragElastic={1} dragMomentum={false} style={{ y, scale, position: 'relative', maxWidth: '100%' }}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.y) > 120 || Math.abs(info.velocity.y) > 600) onClose();   // springs home via layoutId
          else animate(y, 0, spring);                                                         // back to full screen
        }} />
    </motion.div>
  );
}
// Grid: <motion.img layoutId={`photo-${p.id}`} ... onClick={() => setOpen(p)} />
// Render {open && <PhotoViewer photo={open} onClose={() => setOpen(null)} />} inside <AnimatePresence>.
```

---

## SwiftUI

```swift
// 37 Copy button: symbol morph + width change
Button { UIPasteboard.general.string = link; withAnimation(.spring(duration: 0.4, bounce: 0.3)) { copied = true } } label: {
    Label(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc")
        .contentTransition(.symbolEffect(.replace))
}
.task(id: copied) { if copied { try? await Task.sleep(for: .seconds(1.8)); withAnimation { copied = false } } }

// 38 Floating label
ZStack(alignment: .leading) {
    Text("Email address")
        .font(.system(size: up ? 14 : 20)).foregroundStyle(up ? .cyan : .secondary)
        .offset(y: up ? -24 : 0)
    TextField("", text: $email).focused($focused)
}
.overlay(alignment: .bottom) { Rectangle().fill(.cyan).frame(height: 2).scaleEffect(x: focused ? 1 : 0, anchor: .center) }
.animation(.easeOut(duration: 0.22), value: up)          // up = focused || !email.isEmpty
.animation(.easeOut(duration: 0.25), value: focused)

// 39 Checkout steps: line fills in 400 ms, then the next step wakes
// withAnimation(.easeInOut(duration: 0.4)) { lineFill[i] = 1 } completion: {
//     withAnimation(.spring(duration: 0.4, bounce: 0.5)) { current += 1 } }

// 40 Map pin (MapKit): Annotation content
Image(systemName: "mappin.circle.fill")
    .keyframeAnimator(initialValue: -80.0, trigger: dropID) { v, y in v.offset(y: y) } keyframes: { _ in
        KeyframeTrack {
            CubicKeyframe(0, duration: 0.2)          // lands in 200 ms
            CubicKeyframe(-14, duration: 0.2); CubicKeyframe(0, duration: 0.2)     // bounce 1
            CubicKeyframe(-5, duration: 0.18); CubicKeyframe(0, duration: 0.22)    // bounce 2
        }
    }

// 41 Delete into the bin: matchedGeometryEffect from the row to the bin icon, then remove with animation
// 42 Photo viewer: iOS 18 .navigationTransition(.zoom(sourceID: photo.id, in: ns)) on the detail view and
//    .matchedTransitionSource(id: photo.id, in: ns) on the thumbnail: drag-to-dismiss and spring home are built in.
```

---

## Jetpack Compose

```kotlin
// 37 Copy button: AnimatedContent for icon + label, animateContentSize widens the button
Button(onClick = { clipboard.setText(AnnotatedString(link)); copied = true }, modifier = Modifier.animateContentSize(Motion.springy())) {
    AnimatedContent(copied, transitionSpec = {
        (scaleIn(initialScale = 0.5f) + fadeIn() togetherWith scaleOut(targetScale = 0.5f) + fadeOut())
    }, label = "copy") { c -> Row { Icon(if (c) Icons.Default.Check else Icons.Default.ContentCopy, null); Text(if (c) "Copied" else "Copy") } }
}
LaunchedEffect(copied) { if (copied) { delay(1800); copied = false } }

// 38 Floating label: OutlinedTextField / TextField with `label = { Text("Email address") }` floats the label already.
// Focus line from the centre:
val line by animateFloatAsState(if (focused) 1f else 0f, tween(250, easing = Motion.EaseOut), label = "line")
Modifier.drawBehind { val w = size.width * line; drawLine(Color(0xFF38BDF8), Offset((size.width - w) / 2, size.height), Offset((size.width + w) / 2, size.height), 2.dp.toPx()) }

// 39 Checkout steps
val fill by animateFloatAsState(if (step > i) 1f else 0f, tween(400, easing = Motion.EaseInOut), label = "line$i")
// next step: scale animate 0.8 -> 1.2 -> 1 with keyframes, started after the 400 ms fill (delayMillis = 400)

// 40 Map pin
val y = remember { Animatable(-80f) }
LaunchedEffect(pinId) {
    y.snapTo(-80f)
    y.animateTo(0f, keyframes {
        durationMillis = 1000
        0f at 200 using FastOutLinearInEasing      // lands in 200 ms
        -14f at 400; 0f at 600                     // bounce 1
        -5f at 780; 0f at 1000                     // bounce 2
    })
}

// 41 Delete into the bin: animate the row's graphicsLayer (translation toward the bin, scale 1 -> 0.1, alpha) over 400 ms,
//    then remove it; LazyColumn's Modifier.animateItem() closes the gap.
// 42 Photo viewer: SharedTransitionLayout + sharedElement between grid and viewer; in the viewer,
//    detectVerticalDragGestures moves the image 1:1, and on release past 120 dp navigate back (springs home).
```
