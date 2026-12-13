---
name: premium-motion
description: Twelve interaction-motion rules that make an app or website feel premium instead of cheap - button press (sink then spring), pull to refresh (resist the pull), changing numbers (roll, don't jump), drag to reorder (lift, then make room), card expand (fast then slow), success state (draw the win), add to cart (show where it went), submit button (morph, don't swap), list load (cascade, don't dump), swipe away (follow, then fling), card flip (flip with depth), notification bell (swing, then settle). Each rule has exact numbers and ready code for CSS/JS, React/Framer Motion, SwiftUI and Android Compose. Use when building or polishing buttons, submit/loading states, lists, list loading, counters, cards, flip cards, swipeable cards, pull-to-refresh, reorderable lists, add-to-cart, notification badges or success/confirmation states, or when the user says the UI feels stiff, cheap, janky, flat or "not smooth".
---

# Premium motion

Premium apps aren't faster. They move better. The gap between a cheap
interface and a premium one is mostly in the motion of small moments: most
apps get the big screens right, then the small moments feel cheap.
Each moment below has one rule, the exact numbers, and why it works.
Rules 01-06 are part 1, rules 07-12 are part 2.

Code for each platform is in `references/`:

- `references/web.md` - plain CSS + JavaScript (no libraries)
- `references/react.md` - React with Framer Motion (`motion`)
- `references/native.md` - SwiftUI and Android Jetpack Compose

Read only the file for the platform you are working on.

## The twelve rules

| # | Moment | Rule | Numbers |
|---|---|---|---|
| 01 | Button press | **Sink, then spring.** | Scale to 95% on press, spring back to 100% with a small overshoot on release |
| 02 | Pull to refresh | **Resist the pull.** | Finger moves 100% → list moves ~35% (rubber-band, resistance grows with distance) |
| 03 | Changing number | **Roll, don't jump.** | Each digit rolls vertically with a slight overshoot; digits start 100 ms apart |
| 04 | Drag to reorder | **Lift, then make room.** | Picked item scales to 105% and lifts (shadow); other items slide out of the way in 200 ms |
| 05 | Card expand | **Fast, then slow.** | Ease-out, 350 ms. Never linear |
| 06 | Success | **Draw the win.** | Draw the circle first, then the tick; whole sequence ~470 ms |
| 07 | Add to cart | **Show where it went.** | Item flies to the cart in an arc, 500 ms; cart reacts, badge +1 |
| 08 | Submit | **Morph, don't swap.** | Button shrinks 260 → 64 px into a spinner circle in 270 ms, then becomes the check |
| 09 | List load | **Cascade, don't dump.** | Rows appear one after another, 70 ms apart (4 rows shown) |
| 10 | Swipe away | **Follow, then fling.** | Card tracks the finger, tilts up to 12°, flicks off with the release velocity |
| 11 | Card flip | **Flip with depth.** | Rotate 180°, card lifts (scales up) 8% at mid-flip |
| 12 | Notification | **Swing, then settle.** | Bell swings ±24°, damped, settles in 760 ms |

### 01 Button press: sink, then spring

- On pointer down: scale to `0.95` quickly (~100 ms, ease-out). The button
  "sinks" under the finger, so the touch feels physical.
- On release: spring back to `1.0`. Use a spring with a little bounce, so the
  value dips slightly past 1.0 and settles (the curve overshoots once, then
  a smaller wobble, then rest). Total settle time ~500-800 ms, but the button
  must look "back" within ~250 ms.
- Respond on pointer down, not on click. Waiting for the click is what makes
  buttons feel dead.
- Only scale. Don't change size in layout (no width/height/padding animation).

### 02 Pull to refresh: resist the pull

- The content follows the finger at a fraction of its distance, not 1:1.
  At the start about 35% of finger travel; resistance increases the further
  you pull (a curve that flattens, not a straight line).
- A good formula: `offset = max * (1 - 1 / (distance / max * 0.55 + 1))`
  (the iOS-style rubber band). A simple fixed `0.35 * distance` is acceptable
  when you can't do better.
- Show the spinner/indicator growing with the pull; trigger refresh only past
  a threshold. On release, spring back to 0 (or to the loading position).
- The resistance tells the user "this is an edge, you are stretching it".

### 03 Changing number: roll, don't jump

- Never swap the text instantly. Put each digit in its own column and slide it
  vertically to the new value (like an odometer).
- Stagger the digits: each digit starts 100 ms after the previous one
  (left to right or right to left - be consistent).
- Use a curve that overshoots slightly and settles (spring, or
  `cubic-bezier(0.34, 1.56, 0.64, 1)`), ~600-800 ms per digit.
- Use tabular figures (`font-variant-numeric: tabular-nums`) so the width
  doesn't jitter. Keep currency signs and separators static.
- A small delta chip next to the number (for example `+ $43`) helps explain
  why it changed.

### 04 Drag to reorder: lift, then make room

- On pick up (long press or drag start): scale the item to `1.05`, raise it
  (stronger shadow, higher z-index), slightly brighter border/background.
  The item must clearly sit "above" the list.
- While dragging: the other items slide to open a gap where the item will
  land. Their move takes 200 ms with ease-out. They never jump.
- On drop: the item settles into the gap and scales back to `1.0`
  (spring or ease-out ~250 ms), shadow fades.
- Use transforms for all movement (FLIP technique on the web), never animate
  `top`/`margin`.

### 05 Card expand: fast, then slow

- Expanding cards (or any element growing to a new size/position) use
  **ease-out**: most of the change happens early, then it decelerates into
  place. Linear motion looks mechanical.
- Duration 350 ms. Recommended curve: `cubic-bezier(0.22, 1, 0.36, 1)`
  (ease-out-quint) or `cubic-bezier(0.16, 1, 0.3, 1)`.
- Animate with transforms (FLIP / shared element / `layout` animation), not
  `width`/`height`, so it stays at 60 fps.
- Content inside the card can fade in slightly after the container starts
  (50-100 ms later).

### 06 Success: draw the win

- Don't just show a check icon. Draw it in two beats:
  1. the circle strokes itself around (~250 ms),
  2. then the tick draws in (~220 ms), starting as the circle finishes.
  Total ~470 ms.
- Use an ease-in-out (S-curve) for each stroke: slow start, fast middle,
  soft landing.
- Optional finish: a quick glow or scale pulse (1.0 → 1.08 → 1.0) at the end.
- On the web use SVG `stroke-dasharray` / `stroke-dashoffset`; natively use
  path trimming.

### 07 Add to cart: show where it went

- Don't just bump a counter. Send a copy of the product image (or a dot of
  its colour) from the product to the cart icon so the eye follows it.
- Path is an **arc**, not a straight line: horizontal movement is steady
  (ease-in-out), vertical movement goes up and then down. Duration 500 ms.
  The copy shrinks (to ~30%) and fades slightly as it lands.
- When it lands: the cart icon gets a short pulse (scale 1 → 1.15 → 1 or a
  ring), and the badge number increases by 1 (roll it, rule 03, or pop it in
  with a spring).
- The original product stays where it is; only the flying copy moves.

### 08 Submit: morph, don't swap

- Never replace the button with a separate spinner. The button itself
  changes shape: the label fades out, the width shrinks from its full width
  (260 px in the video) to a circle (64 px = its height) in 270 ms with an
  S-curve (ease-in-out), and the circle becomes the spinner (spinning arc).
- When the request succeeds, the same circle fills and shows a check
  (rule 06). On error, it morphs back to full width and shows the message.
- Keep the element in place (same centre) so nothing else on the page shifts.
- Disable the button while loading and announce the state to screen readers
  (`aria-busy`, a live region).

### 09 List load: cascade, don't dump

- When a list arrives, don't show all rows at once. Each row fades in and
  slides up a little (8-16 px), starting **70 ms** after the previous row.
- Only stagger the rows that are visible (first ~4-8). Rows further down
  appear with the last visible one; never make the user wait for row 30.
- Each row's own animation is short (200-300 ms, ease-out); the whole
  cascade should be finished in about half a second.
- Skeleton → content works the same: cascade the swap.

### 10 Swipe away: follow, then fling

- While dragging, the card follows the finger 1:1 horizontally and **tilts**
  with the distance (rotation up to 12° at the edge; rotate around a point
  below the card so it feels held at the bottom).
- On release, look at both distance and **velocity**:
  - past the threshold (about 35-40% of the card width) or a fast flick
    (> ~0.5 px/ms): the card keeps its speed and flies off screen in that
    direction, accelerating out (total ~300-400 ms), then is removed;
  - otherwise it springs back to centre and 0°.
- The card underneath (next item) is already there, slightly smaller
  (scale ~0.95); it grows to 1.0 as the top card leaves.
- Optional: show the result (a check or label) on the card while it tilts.

### 11 Card flip: flip with depth

- Flip around the Y axis 180° with real 3D perspective
  (`perspective: 800-1000px`), front and back faces with
  `backface-visibility: hidden`.
- Give it depth: the card scales up to **1.08 at the half-way point** (90°)
  and back to 1.0 at the end, and its shadow grows at the midpoint, as if it
  were lifted off the table to turn it over.
- S-curve easing (ease-in-out), about 600 ms.
- Example from the video: a vocabulary card, "English · Hello" ↔
  "Spanish · Hola".

### 12 Notification: swing, then settle

- A new notification makes the bell swing like a real bell: rotate around
  the top (transform-origin at the top centre), first to about **24°**, then
  back past zero to the other side, each swing smaller, and come to rest
  in **760 ms** (a damped oscillation, not a constant shake).
- The badge pops in with a spring at the same time (scale 0 → 1, slight
  overshoot); optional sound-wave arcs fade out beside the bell.
- Play it once per new notification, never on a loop.

## General principles behind all twelve

1. **Physics over timers.** Real objects overshoot and settle. Use springs for
   anything the user directly touches (press, release, drop, pull-back).
2. **Respond instantly.** The first frame of feedback starts on pointer down,
   within ~100 ms.
3. **Ease-out for things entering or growing; never linear** for UI movement
   (linear is only for spinners and progress loops).
4. **Stagger instead of all-at-once.** Small delays (50-100 ms) between
   related parts read as fluid, not busy.
5. **Animate only `transform` and `opacity`** for performance.
6. **Keep it short.** UI motion lives between 150 and 500 ms. Settling tails of
   springs can run longer because they are barely visible.
7. **Respect reduced motion.** When `prefers-reduced-motion: reduce` (or the
   OS setting) is on: remove overshoot, bounce, rolling and drawing; use a
   simple 150 ms fade or instant change instead. Never remove the feedback
   itself (the state change must still be visible).

## How to apply this skill

1. Find which of the twelve moments exist in the screen you are working on
   (buttons, lists, counters, cards, pull to refresh, success states).
2. Open the reference file for the project's platform and apply the matching
   snippets. Reuse the project's existing animation library if it has one;
   don't add a dependency for something CSS can do.
3. Put the shared numbers in one place (CSS custom properties or a motion
   constants file) instead of hard-coding them in each component.
4. Add the reduced-motion fallback.
5. Verify: in the browser, slow animations down (Chrome DevTools > Animations
   panel at 25%, or the "slow-mo" idea from the source video) and check each
   moment against the table above. Check for layout jank (no width/height/top
   animations) and that nothing waits for `click` to start reacting.

## Review checklist

- [ ] Buttons scale to 0.95 on pointer down and spring back on release
- [ ] Pull-to-refresh content moves less than the finger (~35%) with rising resistance
- [ ] Changing numbers roll per digit, 100 ms stagger, tabular numerals
- [ ] Dragged items lift to 1.05 with a shadow; siblings slide in 200 ms
- [ ] Expanding cards use ease-out 350 ms, no linear easing
- [ ] Success states draw circle then tick, ~470 ms total
- [ ] Add to cart: item flies in an arc to the cart (500 ms), cart pulses, badge +1
- [ ] Submit buttons morph to a 64 px spinner circle in 270 ms instead of swapping
- [ ] Lists cascade in, 70 ms between rows, only visible rows staggered
- [ ] Swipe cards follow the finger, tilt up to 12°, fling with release velocity or spring back
- [ ] Card flips rotate 180° in 3D and lift 8% at mid-flip
- [ ] Notification bell swings ±24° and settles in 760 ms, once
- [ ] Only `transform`/`opacity` animated
- [ ] `prefers-reduced-motion` handled

Source: two short videos by @motion_ui_interface: "Why premium apps feel
smooth - 6 details in slow-mo" (rules 01-06) and "More smooth details, in
slow-mo - part 2" (rules 07-12). The rules and their numbers come from the
videos; the code, curves, thresholds and formulas are implementation guidance
added for this skill.
