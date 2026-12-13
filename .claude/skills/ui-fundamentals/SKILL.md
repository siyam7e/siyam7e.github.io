---
name: ui-fundamentals
description: The static design rules that separate a professional interface from a cheap or "AI-made" one - color (60-30-10, accent count, tinted grays, blur test), spacing (8-point scale, three values), CSS units (rem, %, vw, px), a five-token design system, buttons (44 px target, action labels, one primary, same-width loading, visible focus, disabled says why), status badges (four meanings, 12% tint, icon not color alone), selection controls (switch, checkbox, radio, segmented, tri-state, row as target) and success states (say what happened, next action, dismissal by stakes, open loop, celebrate only milestones). Includes CSS tokens, component code and a browser audit script. Use when designing, building, restyling or reviewing any screen, form, dashboard, settings page, confirmation or success screen, or when the user says a UI looks cheap, cluttered, inconsistent or generic.
---

# UI fundamentals

Eight areas decide whether a screen looks designed or thrown together. Each
has a handful of rules with numbers you can check. Motion is covered by the
`premium-motion` skill and loading states by `perceived-speed`; this skill is
about what the screen looks like when it is still.

Code is in `references/`:

| Topic | File |
|---|---|
| Color, tokens, dark/light | `references/color-and-tokens.md` |
| Spacing and CSS units | `references/spacing-and-units.md` |
| Buttons, status badges, selection controls, success states | `references/components.md` |
| Automatic check of a page | `scripts/ui-audit.js` (paste into the browser console, or run with Playwright) |

## 1. Color

| Rule | Numbers |
|---|---|
| **Sixty, thirty, ten.** | ~60% background, ~30% secondary surfaces, ~10% accent |
| **Ten is for one action.** | The accent marks the main action and key data, not decoration |
| **Same weight looks cheap.** | Never three colors at equal weight; shrink the third to ~10% (a badge, a dot) |
| **Count your accent.** | At most 3 accent-colored elements per screen; more and nothing stands out |
| **Tint your grays.** | Mix ~4% of the brand hue into every neutral (e.g. `#16201F` instead of `#18181B`) |
| **Blur test.** | Blur the screen: you should see three flat zones (60/30/10), not confetti |

- A third brand color at full strength next to the other two is the most
  common "cheap" tell. Use it only as a small highlight.
- Pure gray next to a colored accent looks dead; warm or cool the grays toward
  the accent hue.
- Status colors (rule 5) are separate from the accent and only appear on
  status.

## 2. Spacing

| Rule | Numbers |
|---|---|
| **Snap it to 8.** | Every gap, padding and size comes from one scale: 4, 8, 16, 24, 32, 48 |
| **One scale.** | No 13 px, 15 px, 19 px, 22 px: those are what make spacing look accidental |
| **Group with space.** | Inside a group a small gap (8), between groups a large one (32). Space shows what belongs together, so you need fewer lines and boxes |
| **Three values.** | Most screens need only 3 spacing values: tight 8, default 16, section 32 |
| **Padding follows type.** | Big headings get more space after them (title margin 32, not 8); buttons get padding that fits their text (8-12 vertical for 14-16 px text, still on the 4-scale) |
| **Check on the grid.** | Element edges should land on the 8 px grid: `y % 8 === 0` |

## 3. CSS units

| Unit | Measures against | Use it for |
|---|---|---|
| `rem` | the root font size (follows the user's browser font setting) | **text**, and spacing that should grow with text |
| `%` | the parent | **layouts** (columns, widths inside a container) |
| `vw` / `vh` / `dvh` | the screen | **full-screen sections** (hero, full-bleed) |
| `px` | nothing; fixed | **borders** and hairlines |
| `em` | the current element's font size; **stacks** when nested | only for things that must scale with their own text (icon next to a label, padding of a button) |

- `px` for widths overflows small screens (a 560 px card on a 375 px phone).
- `em` compounds: `1.5em` nested three times is 1.5³ × 16 = 54 px. `1.5rem`
  is always 24 px.
- `px` font sizes ignore the user's "bigger font, please" setting; `rem`
  respects it. Never set `html { font-size: 10px }` or any px value there.

## 4. A design system in five tokens

Hard-coded values (`padding: 13px`, `color: #14B8A6`) become tokens
(`padding: var(--space-4)`, `color: var(--primary)`). Five groups are enough:

1. **Color roles:** `background`, `surface`, `text`, `muted`, `primary`
   (plus the four status colors). Name by role, not by hue, so dark and light
   themes just swap values.
2. **Spacing on 4:** 4, 8, 16, 24 (and 32, 48 for sections).
3. **Type scale:** 4 sizes are enough for a screen: 28, 20, 16, 13.
4. **Nested radius:** `outer radius = inner radius + padding` (inner 8 +
   padding 16 = outer 24). Equal radii on nested boxes look wrong.
5. **Two shadows:** `shadow-sm` for things on the surface (cards, inputs),
   `shadow-lg` for things floating above it (toasts, menus, dialogs). Layers:
   background → surface → components → text → toast.

## 5. Buttons: six rules

1. **44 px tap area.** The visual button can be 32 px, but the touch target
   must be at least 44 × 44 px (extend it with padding or a pseudo-element).
2. **Say the action.** "Create workspace", not "Submit" or "OK". The label
   says what will happen.
3. **One primary.** One filled primary button per view; the others are
   secondary or text buttons ("Cancel").
4. **Loading keeps its width.** Show a spinner inside the button at the same
   width, and block repeat clicks (one request, not two).
5. **Focus always visible.** Never `outline: none` without a replacement:
   keyboard users need a visible focus ring (`:focus-visible`).
6. **Disabled says why.** A disabled button explains what is missing next to
   it ("Name your workspace first"), or better, stays enabled and shows the
   error on click.

Parts of a button, top to bottom: focus ring (keyboard), label (the action),
border (the edge), fill (the color), shadow (depth).

## 6. Status badges: five fixes

1. **Four meanings, four colors.** success (green/teal), warning (amber),
   danger (red), neutral (gray). Not a new color for every status: "Review",
   "Draft" and "Archived" are neutral.
2. **Drop the solid fill, tint it at 12%.** Background = the status color at
   12% opacity, text = a lighter or darker shade of the same color. A table of
   solid badges shouts.
3. **One icon per status, not color alone.** ✓ success, clock pending,
   × failed (Lucide: `check`, `clock`, `x`). Color-blind users and grayscale
   prints still read it.
4. **Label the state, not the action.** "Paid", "Failed", "Active", never
   "Pay" or "Retry". A badge that reads like an action looks like a button;
   put the action in a real button next to it.
5. **Keep it small; the name leads.** Badge 22 px tall, 12 px text; the row's
   main text (customer name) 14 px and always louder than the badge.

## 7. Selection controls: which one?

| Situation | Control |
|---|---|
| The setting takes effect immediately | **Switch** (acts now) |
| The choice is applied when the form is saved | **Checkbox** (waits for Save) |
| Pick one of up to 5 options | **Radio buttons** (all visible) |
| Pick one of more than 5 | **Dropdown / select** |
| Pick one of 2-4 short options that change a view | **Segmented control** (always visible) |
| A parent controls a group of checkboxes | **Tri-state checkbox:** checked / empty / mixed |

- **Only one matches.** Each situation has one right control; mixing switches
  and checkboxes in one form leaves users unsure whether it is saved ("live or
  not?").
- **Three states, not two.** A parent checkbox shows *mixed* when some
  children are checked (`el.indeterminate = true` in JS; there is no HTML
  attribute).
- **The row is the target.** Wrap the whole row in the `<label>` so tapping
  the text toggles it; the row is ≥ 44 px tall. A 16 px box alone gets missed.
- **Five controls, one question:** "When does it apply, and how many options?"

## 8. Success states: success is a system

Three "done" screens can look alike; only one keeps the user. A success
screen is not the end of the flow, it is the start of the next step.

1. **Say what happened.** Specific: *what*, *who*, *when*. "Invoice sent to
   Northwind Labs · €2,400 · INV-2051 · just now", not "Success! Your action
   was completed."
2. **Offer the next action.** One primary next step ("View invoice") plus
   one way back ("Back to invoices"); a secondary option is fine ("Send
   another"). Never a dead end with only "OK" or "Nothing left to do here".
3. **Dismissal follows stakes.** Reversible, low-stakes changes (settings,
   toggles) get a toast with Undo that disappears by itself. Money, contracts
   and anything the user may need later get a full page: a receipt with the
   details, "Download PDF", "Receipt emailed to …".
4. **Leave one open loop.** Give the user one thread to pull: a status that
   will change (Sent → Opened → Paid) with "Notify me when paid", a report
   to share, a teammate to invite. One, not five.
5. **Celebrate the rare win.** Confetti, a badge or a big animation only for
   real milestones (the first invoice paid, a goal reached), once, never on
   routine saves. Routine success is quiet: a check and a line of text.

**Five decisions, one screen:** specific · next step · stakes · open loop ·
rare joy.

## How to apply this skill

1. Run `scripts/ui-audit.js` on the page (see the file header) to list
   off-scale spacing, small targets, removed focus outlines, vague button
   labels, px font sizes and how many accent-colored elements there are.
2. Fix tokens first (`color-and-tokens.md`): roles, spacing, type, radius,
   shadows. Most other fixes then become a one-word change.
3. Fix spacing (`spacing-and-units.md`), then components (`components.md`).
4. Do the blur test (screenshot, blur 12-16 px): three flat zones?
5. Check both themes and 200% browser zoom / a larger default font size.

## Review checklist

- [ ] Colors split roughly 60/30/10; the accent marks the one main action
- [ ] No more than 3 accent-colored elements on the screen
- [ ] Grays are tinted toward the brand hue (~4%)
- [ ] Blur test shows three flat zones
- [ ] All spacing is on the 4/8 scale; ideally only 8 / 16 / 32
- [ ] Groups are separated by space (8 inside, 32 between), not extra borders
- [ ] Text uses `rem`; layouts `%`/flex/grid; full-screen sections `vw`/`dvh`; borders `px`
- [ ] Values come from tokens: color roles, spacing, 4-step type scale, nested radius, two shadows
- [ ] Buttons: ≥ 44 px target, action labels, one primary, same-width loading, visible focus, disabled explains why
- [ ] Status badges: 4 meanings, 12% tint, icon + text, state labels, 22 px / 12 px
- [ ] Switch = instant, checkbox = on save, radio ≤ 5, dropdown > 5, segmented 2-4, tri-state parents
- [ ] Whole rows are clickable labels, ≥ 44 px tall
- [ ] Success messages say what, who and when; no generic "Success!"
- [ ] Every success state offers one primary next step and one way back
- [ ] Reversible changes: toast with Undo; money/contracts: a receipt page
- [ ] One open loop (status to follow, notify me, share/invite)
- [ ] Celebration only for milestones, once

Source: short videos by @designmotionhq (color, selection controls, CSS
units, design system, status badges, buttons, spacing, success states). The rules and numbers
come from the videos; the code, the audit script and the accessibility notes
are added for this skill. The videos end with an advert for a paid plugin;
nothing from that product is used here.
