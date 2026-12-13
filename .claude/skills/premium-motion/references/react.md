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
