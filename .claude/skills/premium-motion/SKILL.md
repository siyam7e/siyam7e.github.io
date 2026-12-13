---
name: premium-motion
description: Six interaction-motion rules that make an app or website feel premium instead of cheap - button press (sink then spring), pull to refresh (resist the pull), changing numbers (roll, don't jump), drag to reorder (lift, then make room), card expand (fast then slow), success state (draw the win). Each rule has exact numbers and ready code for CSS/JS, React/Framer Motion, SwiftUI and Android Compose. Use when building or polishing buttons, lists, counters, cards, pull-to-refresh, reorderable lists or success/confirmation states, or when the user says the UI feels stiff, cheap, janky, flat or "not smooth".
---

# Premium motion

Premium apps aren't faster. They move better. The gap between a cheap
interface and a premium one is mostly in the motion of six small moments.
Each moment below has one rule, the exact numbers, and why it works.

Code for each platform is in `references/`:

- `references/web.md` - plain CSS + JavaScript (no libraries)
- `references/react.md` - React with Framer Motion (`motion`)
- `references/native.md` - SwiftUI and Android Jetpack Compose

Read only the file for the platform you are working on.

## The six rules

| # | Moment | Rule | Numbers |
|---|---|---|---|
| 01 | Button press | **Sink, then spring.** | Scale to 95% on press, spring back to 100% with a small overshoot on release |
| 02 | Pull to refresh | **Resist the pull.** | Finger moves 100% → list moves ~35% (rubber-band, resistance grows with distance) |
| 03 | Changing number | **Roll, don't jump.** | Each digit rolls vertically with a slight overshoot; digits start 100 ms apart |
| 04 | Drag to reorder | **Lift, then make room.** | Picked item scales to 105% and lifts (shadow); other items slide out of the way in 200 ms |
| 05 | Card expand | **Fast, then slow.** | Ease-out, 350 ms. Never linear |
| 06 | Success | **Draw the win.** | Draw the circle first, then the tick; whole sequence ~470 ms |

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

## General principles behind all six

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

1. Find which of the six moments exist in the screen you are working on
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
- [ ] Only `transform`/`opacity` animated
- [ ] `prefers-reduced-motion` handled

Source: short video "Why premium apps feel smooth - 6 details in slow-mo"
(@motion_ui_interface). The six rules and their numbers come from it; the
code, curves and formulas are implementation guidance added for this skill.
