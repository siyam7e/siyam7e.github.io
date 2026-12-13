# Premium motion: React + Framer Motion

Uses the `motion` package (Framer Motion v11+). Install with
`npm i motion` and import from `motion/react`. On older projects the same
API is in `framer-motion` (`import { motion } from 'framer-motion'`).

## Shared tokens

```js
// motion-tokens.js
export const spring = { type: 'spring', stiffness: 400, damping: 15, mass: 1 }; // overshoots once, settles
export const springSoft = { type: 'spring', stiffness: 300, damping: 22 };
export const easeOut = [0.22, 1, 0.36, 1];
export const easeInOut = [0.65, 0, 0.35, 1];
export const SLIDE = 0.2;     // 04 others make room (s)
export const EXPAND = 0.35;   // 05 card expand (s)
export const DIGIT_STAGGER = 0.1; // 03 (s)
```

Wrap the app once so every animation respects the OS setting:

```jsx
import { MotionConfig } from 'motion/react';

<MotionConfig reducedMotion="user">
  <App />
</MotionConfig>
```

`reducedMotion="user"` turns transform animations into instant changes when
the user has "reduce motion" on. Opacity still animates.

## 01 Button press: sink, then spring

```jsx
import { motion } from 'motion/react';
import { spring } from './motion-tokens';

export function Button(props) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      transition={spring}
      {...props}
    />
  );
}
```

`whileTap` starts on pointer down. The spring handles both the sink and the
overshooting spring-back.

## 02 Pull to refresh: resist the pull

```jsx
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import { useRef, useState } from 'react';
import { spring } from './motion-tokens';

const MAX = 140, TRIGGER = 60, LOADING_AT = 56;
const rubber = (d) => MAX * (1 - 1 / ((d / MAX) * 0.55 + 1)); // ~35% at first

export function PullToRefresh({ onRefresh, children }) {
  const y = useMotionValue(0);
  const progress = useTransform(y, [0, TRIGGER], [0, 1]);
  const rotate = useTransform(progress, [0, 1], [0, 270]);
  const start = useRef(null);
  const [loading, setLoading] = useState(false);

  const down = (e) => {
    if (loading || e.currentTarget.scrollTop > 0) return;
    start.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (start.current === null) return;
    y.set(rubber(Math.max(0, e.clientY - start.current)));
  };
  const up = async () => {
    if (start.current === null) return;
    start.current = null;
    if (y.get() >= TRIGGER) {
      setLoading(true);
      animate(y, LOADING_AT, spring);
      try { await onRefresh(); } finally {
        setLoading(false);
        animate(y, 0, spring);
      }
    } else {
      animate(y, 0, spring);
    }
  };

  return (
    <div style={{ overflow: 'hidden', position: 'relative', touchAction: 'pan-x' }}
         onPointerDown={down} onPointerMove={move}
         onPointerUp={up} onPointerCancel={up}>
      <motion.div
        aria-hidden
        className="ptr-indicator"
        style={{ opacity: progress, scale: progress, rotate }}
        animate={loading ? { rotate: 360 } : undefined}
        transition={loading ? { repeat: Infinity, duration: 0.8, ease: 'linear' } : undefined}
      />
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}
```

## 03 Changing number: roll, don't jump

```jsx
import { motion } from 'motion/react';
import { DIGIT_STAGGER } from './motion-tokens';

const digitSpring = { type: 'spring', stiffness: 220, damping: 18 };

function Digit({ value, index }) {
  return (
    <span style={{ display: 'inline-block', height: '1em', overflow: 'hidden' }}>
      <motion.span
        style={{ display: 'flex', flexDirection: 'column' }}
        animate={{ y: `${-value}em` }}
        transition={{ ...digitSpring, delay: index * DIGIT_STAGGER }} // 100 ms apart
      >
        {[0,1,2,3,4,5,6,7,8,9].map((d) => <span key={d} style={{ height: '1em' }}>{d}</span>)}
      </motion.span>
    </span>
  );
}

export function RollingNumber({ value }) {
  const text = String(value);
  return (
    <span aria-label={text}
          style={{ display: 'inline-flex', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
      {[...text].map((ch, i) =>
        /\d/.test(ch)
          ? <Digit key={text.length - i} value={Number(ch)} index={i} />
          : <span key={`s${i}`} aria-hidden>{ch}</span>
      )}
    </span>
  );
}

// <span>$</span><RollingNumber value={total} />
```

Keys count from the right so units stay units when the length changes.

## 04 Drag to reorder: lift, then make room

```jsx
import { Reorder } from 'motion/react';
import { useState } from 'react';
import { SLIDE, easeOut, spring } from './motion-tokens';

export function TodoList() {
  const [items, setItems] = useState(['Gym at 7', 'Groceries', 'Read 20 pages']);
  return (
    <Reorder.Group axis="y" values={items} onReorder={setItems}>
      {items.map((item) => (
        <Reorder.Item
          key={item}
          value={item}
          // others make room: layout move in 200 ms, ease-out
          transition={{ layout: { duration: SLIDE, ease: easeOut } }}
          // lift: 105% with a shadow while dragging
          whileDrag={{ scale: 1.05, boxShadow: '0 12px 28px rgba(0,0,0,0.28)', zIndex: 10 }}
          style={{ position: 'relative' }}
        >
          {item}
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}
```

On drop, Reorder springs the item into its slot; `whileDrag` releases the
scale and shadow back to rest.

## 05 Card expand: fast, then slow

```jsx
import { motion } from 'motion/react';
import { useState } from 'react';
import { EXPAND, easeOut } from './motion-tokens';

export function Card() {
  const [open, setOpen] = useState(false);
  return (
    <motion.div
      layout
      onClick={() => setOpen(!open)}
      transition={{ layout: { duration: EXPAND, ease: easeOut } }} // 350 ms ease-out
      className={open ? 'card card--open' : 'card'}
    >
      <motion.h3 layout="position">Lisbon nights</motion.h3>
      {open && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ delay: 0.08, duration: 0.2 }}>
          ...
        </motion.p>
      )}
    </motion.div>
  );
}
```

For a thumbnail that opens into a full view, give both elements the same
`layoutId` and wrap them in `<AnimatePresence>`.

## 06 Success: draw the win

```jsx
import { motion } from 'motion/react';
import { easeInOut } from './motion-tokens';

export function SuccessCheck({ color = '#38bdf8' }) {
  const stroke = { fill: 'none', stroke: color, strokeWidth: 3,
                   strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <motion.svg viewBox="0 0 52 52" width={64} height={64} role="img" aria-label="Done"
      initial={{ scale: 1 }} animate={{ scale: [1, 1.08, 1] }}
      transition={{ delay: 0.47, duration: 0.2 }}>
      <motion.circle cx="26" cy="26" r="24" style={{ ...stroke, rotate: -90 }}
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 0.25, ease: easeInOut }} />
      <motion.path d="M15 27 l7 7 l15 -16" style={stroke}
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 0.22, ease: easeInOut, delay: 0.25 }} />
    </motion.svg>
  );
}
```

Circle first (250 ms), tick right after (220 ms): ~470 ms total.

## 07 Add to cart: show where it went

```jsx
import { animate } from 'motion/react';

// Call from the "Add to cart" handler. Uses plain DOM for the flying copy so it
// can cross any layout boundary; the badge itself is normal React state.
export async function flyToCart(fromEl, cartEl) {
  const a = fromEl.getBoundingClientRect();
  const b = cartEl.getBoundingClientRect();
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
  const dx = b.left + b.width / 2 - x0, dy = b.top + b.height / 2 - y0;
  const peak = Math.max(Math.min(0, dy) - 80, 12 - y0); // arc, never off screen

  const dot = fromEl.cloneNode(true);
  Object.assign(dot.style, {
    position: 'fixed', left: `${x0 - 20}px`, top: `${y0 - 20}px`,
    width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden',
    pointerEvents: 'none', zIndex: 1000,
  });
  document.body.append(dot);

  await animate(dot, {
    x: [0, dx],                         // steady sideways
    y: [0, peak, dy],                   // up, then down: the arc
    scale: [1, 0.8, 0.3],
    opacity: [1, 1, 0.6],
  }, {
    duration: 0.5,                      // 500 ms
    x: { duration: 0.5, ease: [0.65, 0, 0.35, 1] },
    y: { duration: 0.5, times: [0, 0.4, 1], ease: ['easeOut', 'easeIn'] }, // rise, then fall
  });
  dot.remove();
  animate(cartEl, { scale: [1, 1.15, 1] }, { duration: 0.3 });
}

// const [count, setCount] = useState(0);
// onClick={async () => { await flyToCart(imgRef.current, cartRef.current); setCount(c => c + 1); }}
// Badge: <motion.span key={count} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>{count}</motion.span>
```

## 08 Submit: morph, don't swap

```jsx
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { easeInOut, spring } from './motion-tokens';

export function SubmitButton({ onSubmit, label = 'Send' }) {
  const [state, setState] = useState('idle'); // idle | loading | done
  const click = async () => {
    setState('loading');
    try { await onSubmit(); setState('done'); }
    catch { setState('idle'); }               // morph back on error
  };
  return (
    <div style={{ width: 260, display: 'flex', justifyContent: 'center' }}>{/* fixed slot */}
      <motion.button
        onClick={click}
        disabled={state !== 'idle'}
        aria-busy={state === 'loading'}
        animate={{ width: state === 'idle' ? 260 : 64 }}       // 260 -> 64 px
        transition={{ duration: 0.27, ease: easeInOut }}       // 270 ms
        style={{ height: 64, borderRadius: 32, overflow: 'hidden', position: 'relative' }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {state === 'idle' && (
            <motion.span key="label" exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              {label}
            </motion.span>
          )}
          {state === 'loading' && (
            <motion.span key="spin" className="spinner"
              initial={{ opacity: 0 }} animate={{ opacity: 1, rotate: 360 }}
              transition={{ opacity: { delay: 0.2 }, rotate: { repeat: Infinity, duration: 0.8, ease: 'linear' } }} />
          )}
          {state === 'done' && (
            <motion.span key="done" aria-label="Sent"
              initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>✓</motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
```

For a drawn check instead of a glyph, render `<SuccessCheck />` from rule 06.

## 09 List load: cascade, don't dump

```jsx
import { motion } from 'motion/react';
import { easeOut } from './motion-tokens';

const list = { show: { transition: { staggerChildren: 0.07 } } };   // 70 ms apart
const row = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.26, ease: easeOut } },
};

export function CascadeList({ items }) {
  return (
    <motion.ul variants={list} initial="hidden" animate="show">
      {items.map((item, i) => (
        <motion.li key={item.id} variants={i < 8 ? row : undefined}>{item.title}</motion.li>
      ))}
    </motion.ul>
  );
}
```

Only the first 8 rows take part in the cascade; later rows appear at once.

## 10 Swipe away: follow, then fling

```jsx
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import { spring } from './motion-tokens';

export function SwipeCard({ children, onDismiss, width = 300 }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-width, 0, width], [-12, 0, 12]); // tilt up to 12°

  const end = (_, info) => {
    const fling = Math.abs(info.offset.x) > width * 0.38 || Math.abs(info.velocity.x) > 500; // px/s
    if (!fling) { animate(x, 0, spring); return; }       // spring back
    const dir = Math.sign(info.offset.x || info.velocity.x);
    const distance = window.innerWidth + width;
    const speed = Math.max(Math.abs(info.velocity.x), 1200);           // px/s, keep the flick's speed
    const duration = Math.min(0.4, Math.max(0.25, distance / speed));
    animate(x, dir * distance, { duration, ease: [0.5, 0, 0.75, 0] })  // accelerate out
      .then(() => onDismiss(dir));
  };

  return (
    <motion.div
      drag="x"
      dragMomentum={false}               // follow the finger 1:1, we handle the release
      onDragEnd={end}
      style={{ x, rotate, transformOrigin: '50% 120%', touchAction: 'pan-y' }}
    >
      {children}
    </motion.div>
  );
}
```

Render the next card underneath with `initial={{ scale: 0.95 }}` and animate
it to `scale: 1` when the top card is dismissed.

## 11 Card flip: flip with depth

```jsx
import { motion, useAnimate } from 'motion/react';
import { useRef } from 'react';
import { easeInOut } from './motion-tokens';

export function FlipCard({ front, back }) {
  const [scope, animate] = useAnimate();
  const flipped = useRef(false);
  const face = { position: 'absolute', inset: 0, backfaceVisibility: 'hidden' };
  const flip = () => {
    flipped.current = !flipped.current;
    animate(scope.current, {
      rotateY: flipped.current ? 180 : 0,
      scale: [1, 1.08, 1],                                   // lifts 8% mid-flip
    }, {
      duration: 0.6, ease: easeInOut,
      scale: { duration: 0.6, times: [0, 0.5, 1], ease: easeInOut },
    });
  };
  return (
    <div style={{ perspective: 900 }} onClick={flip}>
      <motion.div
        ref={scope}
        style={{ position: 'relative', transformStyle: 'preserve-3d', height: 120 }}
      >
        <div style={face}>{front}</div>
        <div style={{ ...face, transform: 'rotateY(180deg)' }}>{back}</div>
      </motion.div>
    </div>
  );
}
```

The flip is started imperatively with `useAnimate`, so the `scale`
keyframes run again on every tap.

## 12 Notification: swing, then settle

```jsx
import { motion, useAnimate } from 'motion/react';
import { useEffect } from 'react';
import { spring } from './motion-tokens';

export function Bell({ count }) {
  const [scope, animate] = useAnimate();
  useEffect(() => {
    if (!count) return;
    animate(scope.current,
      { rotate: [0, 24, -15, 9, -5, 2, 0] },                 // ±24°, damped
      { duration: 0.76, times: [0, 0.12, 0.32, 0.52, 0.7, 0.86, 1], ease: 'easeInOut' }); // 760 ms
  }, [count]);
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <motion.svg ref={scope} style={{ originY: 0.1 }} /* swing from the top */ width={24} height={24}>
        {/* bell path */}
      </motion.svg>
      {count > 0 && (
        <motion.span key={count} className="badge"
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>{count}</motion.span>
      )}
    </span>
  );
}
```

## Reduced motion

`<MotionConfig reducedMotion="user">` covers transforms. Also check
`useReducedMotion()` for things it does not cover, for example to skip the
digit stagger or the path drawing:

```jsx
import { useReducedMotion } from 'motion/react';
const reduce = useReducedMotion();
// transition={{ ...digitSpring, delay: reduce ? 0 : index * DIGIT_STAGGER }}
// initial={{ pathLength: reduce ? 1 : 0 }}
```

With `reduce` true, also: skip `flyToCart` and just update the count; use
`staggerChildren: 0` in the cascade; cross-fade the flip faces instead of
rotating; don't swing the bell (the badge still appears).
