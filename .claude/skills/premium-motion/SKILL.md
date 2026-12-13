---
name: premium-motion
description: Forty-eight interaction-motion rules, each with exact numbers and ready code (CSS/JS, React/Framer Motion, SwiftUI, Jetpack Compose), that make an app or website feel premium instead of cheap. Covers button press, toggles, sliders, like and reaction buttons, star ratings, copy buttons, submit/loading states, success checks, text fields and OTP codes, password strength, form errors, menus, speed dials, side menus, tab bars, page dots, large titles, accordions, cards (expand, flip, swipe), lists (load, reorder, delete, to-do), pull to refresh, counters, add to cart, notifications, map pins, photo viewers, checkout steps, bottom sheets, tooltips, typing indicators, toasts, file drop zones, payment confetti and animated icons (play/pause, download, dark mode, search/close, send, unlock). Use when building or polishing any of these, or when the user says the UI feels stiff, cheap, janky, flat or "not smooth".
---

# Premium motion

Premium apps aren't faster. They move better. The gap between a cheap
interface and a premium one is mostly in the motion of small moments: most
apps get the big screens right, then the small moments feel cheap.
Each moment below has one rule, the exact numbers, and why it works.
Rules 01-06 are part 1, 07-12 part 2, 13-18 "which feels better?", 19-24 icons,
25-30 part 3, 31-36 part 4, 37-42 part 5 and 43-48 part 6 of the source series.

Code is in `references/`:

| Rules | File | Platforms |
|---|---|---|
| 01-18 | `references/web.md` | plain CSS + JavaScript (no libraries) |
| 01-18 | `references/react.md` | React with Framer Motion (`motion`) |
| 01-18 | `references/native.md` | SwiftUI and Android Jetpack Compose |
| 19-24 | `references/rules-19-24-icons.md` | all four, in one file |
| 25-30 | `references/rules-25-30.md` | all four, in one file |
| 31-36 | `references/rules-31-36.md` | all four, in one file |
| 37-42 | `references/rules-37-42.md` | all four, in one file |
| 43-48 | `references/rules-43-48.md` | all four, in one file |

Read only the files (and, inside the 19-48 files, only the platform section)
you need.

## The forty-eight rules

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
| 13 | Toggle | **A spring, not a slide.** | Knob stretches while it travels, overshoots, settles |
| 14 | Like button | **Pop and burst.** | Heart pops (scale up then settle) with a ring and particle burst |
| 15 | Menu | **Grow from the button.** | Menu scales out of the button you tapped and back into it |
| 16 | Wrong password | **Shake means no.** | The field shakes side to side, plus red border and message |
| 17 | Tab bar | **The pill slides.** | One active pill slides from the old tab to the new one |
| 18 | Delete a row | **Close the gap smoothly.** | Row leaves, then the rows below slide up; nothing jumps |
| 19 | Play / pause icon | **Morph, don't swap.** | Triangle → 2 bars, 300 ms |
| 20 | Download icon | **Tell the whole story.** | Arrow → progress ring → tick, 1.2 s |
| 21 | Dark-mode icon | **Sun into moon.** | 8 rays retract, sun becomes a crescent, 600 ms |
| 22 | Search / close icon | **Turn into the exit.** | Circle undraws, handle becomes the ×, 400 ms |
| 23 | Send icon | **Let it fly.** | Plane flies out 400 ms, then springs back in |
| 24 | Unlock icon | **Spring it open.** | Shackle lifts 18 px with 34% overshoot |
| 25 | Speed dial | **Fan out, don't pop.** | + turns 45°, actions spring out 100 ms apart |
| 26 | Slider | **Grow when grabbed.** | Thumb scales to 140%, the value bubble trails behind |
| 27 | Large title | **Shrink, don't vanish.** | 34 → 18 px, tied to scroll position |
| 28 | Long press | **Sink, then lift.** | Sinks during a 400 ms hold, then lifts 5% and opens the menu |
| 29 | Page dots | **Stretch, then snap.** | Leading and trailing edges move 130 ms apart |
| 30 | Side menu | **Push, don't cover.** | Page scales to 86% and slides 150 px aside |
| 31 | Star rating | **Fill them in turn.** | Stars fill and pop 100 ms apart |
| 32 | One-time code | **Drop in, then glow.** | 6 digits drop in 70 ms apart, then the boxes glow, "Verified" |
| 33 | Accordion | **Grow, make room.** | Arrow turns 180°, panel opens (62 px), rows below slide down |
| 34 | Password strength | **Grade as you type.** | 4 segments fill, red → orange → yellow → blue |
| 35 | To-do | **Draw, strike, sink.** | Check draws + text strikes through (470 ms), row sinks to the bottom |
| 36 | Reactions | **Pop, grow, fly.** | Emojis pop in 70 ms apart, hovered one grows 1.6×, picked one flies to the message |
| 37 | Copy button | **Morph, don't swap.** | Copy icon morphs into a check, button widens 36 px for "Copied" |
| 38 | Text field label | **Float, don't vanish.** | Placeholder becomes the label, 20 → 14 px; focus line grows from the centre |
| 39 | Checkout steps | **Draw, fill, wake.** | Line fills to the next step in 400 ms, then that step wakes up |
| 40 | Map pin | **Drop, then bounce.** | Lands in 200 ms, 2 small bounces, ripple on the ground |
| 41 | Delete a file | **Fly into the bin.** | Item flies into the bin in 400 ms, the gap closes |
| 42 | Photo viewer | **Follow, then return.** | Drag-to-dismiss follows 1:1, the photo springs home into its thumbnail |
| 43 | Bottom sheet | **Follow, then snap.** | Follows the finger, snaps to its stop (146 px) with a 7 px overshoot |
| 44 | Tooltip | **Grow from the arrow.** | Scales 50% → 100% from the arrow's tip |
| 45 | Typing dots | **Wave, don't blink.** | 3 dots rise and fall in a wave, 100 ms apart |
| 46 | Toast | **Slide in, stack up.** | New toast slides up 64 px; the old one shrinks to 92% behind it |
| 47 | File drop | **Lift, then land.** | Dragged file lifts to 110%, lands in the drop zone at 55%, then "Uploaded" |
| 48 | Payment | **Burst on the win.** | 18 confetti pieces fly up from the button, peak at 460 ms, fall |

Part 3 shows the right and wrong version side by side but gives no exact
timings; the numbers in rules 13-18 below are recommended values.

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

### 13 Toggle: a spring, not a slide

*It stretches, overshoots, then settles, like a real switch.*

- The knob moves with a spring (slight overshoot past the end, then settles),
  not a linear or plain ease slide. ~350-450 ms including the settle.
- While it travels, the knob **stretches** in the direction of motion (about
  1.3-1.4× wider in the middle of the move) and returns to a circle at rest.
  On press-and-hold the knob can already widen a little.
- The track colour cross-fades at the same time (~200 ms).
- Use a real `<input type="checkbox" role="switch">` or `button[aria-checked]`.

### 14 Like button: pop and burst

*The pop and the burst tell you the tap landed.*

- On like: the heart shrinks slightly on press (0.85), then **pops** past full
  size (≈1.25) and springs back to 1.0 while it fills with colour (~400 ms).
- At the same time a thin ring expands from the heart and fades, and 6-8 small
  dots fly outward and fade (≈500-600 ms). This "burst" is the confirmation.
- On unlike: no burst; just a small shrink and the outline returns.
- Pairs with perceived-speed trick 01: show it instantly, then send the request.

### 15 Menu: grow from the button

*It grows out of the button you tapped.*

- Set the menu's transform origin to the button that opened it (the corner or
  edge nearest the button). Open: scale 0.85 → 1 plus fade in, ease-out
  ~200 ms; items can cascade 20-30 ms apart. Close: shrink back into the same
  point, slightly faster (~150 ms).
- The trigger button can morph too (for example + rotates 45° into ×).
- Never open a menu from the centre of the screen or from nowhere; spatial
  origin tells the user what caused it and where it will go back to.

### 16 Wrong password: shake means no

*A shake means no before you read a word.*

- On a failed submit, shake the field (or the whole form) horizontally like a
  head saying no: about ±8 px, 3-4 decaying swings, ~400 ms.
- Keep the other signals: red border, an error message in text linked with
  `aria-describedby` and announced (`aria-live` / `role="alert"`), and focus
  back in the field. The shake is extra meaning, not the only one.
- Shake only on an explicit submit, never while typing. With reduced motion,
  skip the shake and keep the colour and message.

### 17 Tab bar: the pill slides

*The pill slides, so your eye follows it.*

- Use one shared highlight (pill or underline) that **moves** from the old tab
  to the new one, rather than one tab turning off and another turning on.
- Spring or ease-out, ~250-350 ms. The pill may stretch to cover both tabs
  mid-way and then shrink onto the new tab.
- The icon of the new tab can switch to its filled style as the pill arrives.

### 18 Delete a row: close the gap smoothly

*Nothing jumps, so you never lose your place.*

- Two steps: first the row leaves (slides out to the side after a swipe, or
  fades/shrinks, ~200 ms), then its height collapses to 0 and the rows below
  slide up into the space (~250 ms, ease-out).
- Never remove the row instantly so the rest of the list snaps up.
- Offer Undo (a snackbar for a few seconds) and, if used, reverse the same
  animation: open the gap, then bring the row back.

### 19-24 Animated icons: no swaps

Icons should change shape, not be replaced by a different icon. Each change
tells the user what happened.

- **19 Play / pause - morph, don't swap.** The triangle splits into the two
  pause bars (and back) in 300 ms, ease-in-out. Draw both shapes with the
  same number of points so the path can interpolate.
- **20 Download - tell the whole story.** Tap: the arrow drops into the tray
  and becomes a progress ring with a percentage (0% → 100%), then the ring
  fills into a solid circle with a tick. About 1.2 s for the shape changes,
  plus the real download time.
- **21 Dark mode - sun into moon.** The 8 rays retract into the sun (staggered),
  then a circle slides over the sun to cut it into a crescent; a few small
  stars twinkle in. 600 ms. Reverse for moon into sun.
- **22 Search / close - turn into the exit.** The lens circle undraws (stroke
  shrinks to nothing) while the handle rotates into one stroke of the × and
  the second stroke draws in. 400 ms.
- **23 Send - let it fly.** On send the plane flies up and out to the
  top-right (400 ms, ease-in, with a short trail), then a new plane springs
  back into place from the bottom-left.
- **24 Unlock - spring it open.** The shackle lifts 18 px (and swings open)
  with a spring that overshoots about 34% before settling; the keyhole can
  light up.

### 25 Speed dial: fan out, don't pop

- The main button's + turns 45° into ×. The actions come out of the button,
  one by one, 100 ms apart, each with a spring (slight overshoot), along a
  line or an arc. They return in reverse order, faster.

### 26 Slider: grow when grabbed

- When the thumb is pressed it grows to 140% (spring), so the finger doesn't
  hide it and it feels held. A value bubble appears above it and **trails**
  slightly behind the thumb while dragging (a soft spring), then catches up.
- On release the thumb shrinks back and the bubble fades.

### 27 Large title: shrink, don't vanish

- A large page title (34 px) shrinks smoothly into the compact navigation bar
  title (18 px) and moves into place as the page scrolls. The progress is
  **tied to the scroll position** (not a timed animation), so scrolling back
  grows it again. Never just hide one title and show another.

### 28 Long press: sink, then lift

- While the finger holds, the item slowly sinks (scale down to ~0.95) for the
  400 ms hold time, which shows "keep holding". When the hold completes, it
  **lifts** to 105% with a spring, the rest of the screen dims, and the
  context menu opens next to it. Releasing early springs it back.

### 29 Page dots: stretch, then snap

- The active dot doesn't jump. Its leading edge moves to the next dot first
  and the trailing edge follows 130 ms later, so the dot stretches into a
  pill, then snaps into the new circle.

### 30 Side menu: push, don't cover

- Opening the side menu pushes the page aside instead of sliding a panel over
  it: the page scales to 86%, slides 150 px to the side, gets rounded corners
  and a shadow, and the menu is revealed underneath. Spring or ease-out,
  ~400-500 ms. Tap the page to close.

### 31 Star rating: fill them in turn

- Tapping the 4th star fills stars 1 to 4 one after another, 100 ms apart;
  each one pops (scale ~1.3, then settles with a spring) and the tapped star
  sends out a few sparkles. Then a short message fades in ("Great, thanks!").

### 32 One-time code: drop in, then glow

- When the code arrives (autofill or paste), the digits drop into their boxes
  one by one, 70 ms apart, each falling a little and settling with a spring.
  When all 6 are in and the code is correct, the boxes glow and "Verified"
  appears.

### 33 Accordion: grow, make room

- The arrow turns 180°. The panel's height grows (the example opens 62 px)
  with an ease-out/spring and the rows below **slide down** to make room; the
  content fades in. Closing reverses it. Nothing jumps.

### 34 Password strength: grade as you type

- A 4-segment meter under the field fills as the password gets stronger:
  Too short (0) → Weak (1, red/orange) → Fair (2-3, yellow) → Strong (4,
  blue). Segments fill with a short ease-out and the colour changes smoothly;
  the label and character count update next to it.

### 35 To-do: draw, strike, sink

- Checking an item: the checkbox fills and the tick draws, the text gets a
  line drawn through it from left to right (together ~470 ms), then the row
  sinks to the bottom of the list while the others move up.

### 36 Reactions: pop, grow, fly

- Long-pressing a message opens the reaction bar; the emojis pop in one by one,
  70 ms apart. The emoji under the finger grows to 1.6× (others stay 1×).
  Releasing on one: it **flies** from the bar to the corner of the message
  and lands there; the bar closes.

### 37 Copy button: morph, don't swap

- On copy, the copy icon morphs into a check and the label changes to
  "Copied"; the button widens (36 px in the example) with a spring to fit it,
  then returns after ~1.5-2 s.

### 38 Text field: float, don't vanish

- On focus, the placeholder doesn't disappear: it floats up and shrinks into
  the label (20 → 14 px) and stays there. The focus underline grows out from
  the centre to both sides. ~200-250 ms ease-out.

### 39 Checkout steps: draw, fill, wake

- On Continue, the current step's circle fills with a tick, the line to the
  next step fills from left to right in 400 ms (S-curve), and then the next
  step "wakes": its ring lights up and grows slightly.

### 40 Map pin: drop, then bounce

- A new pin drops from above and lands in 200 ms (ease-in, accelerating),
  bounces twice, each smaller, and a ripple spreads on the ground where it
  landed; its label ("Pickup here") appears after it settles.

### 41 Delete a file: fly into the bin

- The deleted item shrinks and flies along an arc into the bin icon in 400 ms;
  the bin lid opens as it arrives and closes; the list gap closes (rule 18).

### 42 Photo viewer: follow, then return

- A full-screen photo can be dragged down to close. It follows the finger
  1:1 and shrinks as it moves away; the background fades. On release past a
  threshold it **springs home** into its thumbnail in the grid (shared element);
  otherwise it springs back to full screen.

### 43 Bottom sheet: follow, then snap

- While dragged, the sheet follows the finger 1:1. On release it snaps to the
  nearest stop (the example's stop is 146 px tall), choosing by position and
  release velocity, with a spring that overshoots ~7 px and settles.
  Beyond the top stop, resist (rubber-band, see rule 02).

### 44 Tooltip: grow from the arrow

- The tooltip scales from 50% to 100% (plus fade) with the transform origin at
  its arrow's tip, so it grows out of the thing it explains. Spring or
  ease-out, ~200-250 ms; it closes back into the same point, faster.

### 45 Typing dots: wave, don't blink

- The 3 dots of a typing indicator rise and fall one after another, 100 ms
  apart, so a wave runs through them. Don't blink or fade them all at once.
  When the message arrives, the bubble grows into the message.

### 46 Toast: slide in, stack up

- A new toast slides up 64 px into place (spring, slight overshoot). If a
  toast is already showing, it moves back and shrinks to 92% (and dims)
  behind the new one, so they stack instead of replacing each other.
- Toasts must be announced (`role="status"`) and stay long enough to read.

### 47 File drop: lift, then land

- When a file is dragged over the page it lifts (110%, shadow) and the drop
  zone lights up. On drop, the file shrinks to 55% and lands in the zone with a
  small settle, then a check and "Uploaded" appear.

### 48 Payment: burst on the win

- When the payment succeeds the button turns into "Paid" with a check, and
  18 confetti pieces burst up from the button, reach their highest point at
  460 ms, then fall and fade (gravity arc, random spread and rotation).
  Reserve this for real wins; never for routine actions.

## General principles behind all forty-eight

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

1. Find which of the forty-eight moments exist in the screen you are working on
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
- [ ] Toggles move with a spring and the knob stretches while moving
- [ ] Like buttons pop and burst on like (not on unlike)
- [ ] Menus and popovers grow out of the button that opened them and close back into it
- [ ] Failed submits shake the field, with colour and an announced message too
- [ ] Tab bars have one sliding pill/indicator, not separate on/off states
- [ ] Deleted rows leave first, then the gap closes smoothly; Undo is offered
- [ ] Icons morph between states (play/pause, download, theme, search/close, send, lock)
- [ ] Speed dials fan out 100 ms apart; sliders grow to 140% with a trailing value bubble
- [ ] Large titles shrink with scroll; long press sinks then lifts 5%; page dots stretch
- [ ] Side menus push the page (86%, 150 px) instead of covering it
- [ ] Ratings, OTP digits and reactions stagger (100 / 70 / 70 ms); OTP glows when complete
- [ ] Accordions grow and push content; password meters fill 4 segments as you type
- [ ] To-dos draw, strike and sink; copy buttons morph and widen; labels float
- [ ] Checkout lines fill in 400 ms; map pins drop and bounce; deleted files fly to the bin
- [ ] Photo viewers follow the finger 1:1 and spring home into the thumbnail
- [ ] Bottom sheets follow the finger and snap with a small overshoot
- [ ] Tooltips grow from their arrow; typing dots wave 100 ms apart
- [ ] Toasts slide in and stack (old one 92% behind); file drops lift and land
- [ ] Payment success bursts confetti once (18 pieces, peak ~460 ms)
- [ ] Only `transform`/`opacity` animated
- [ ] `prefers-reduced-motion` handled

Source: short videos by @motion_ui_interface: "Why premium apps feel
smooth - 6 details in slow-mo" (rules 01-06) and "More smooth details, in
slow-mo - part 2" (rules 07-12), plus "One feels right. Can you tell? -
which feels better" (rules 13-18), "Icons that feel alive" (rules 19-24) and
"More smooth details" parts 3 to 6 (rules 25-48). The rules and their numbers come from the
videos; the code, curves, thresholds and formulas are implementation guidance
added for this skill.
