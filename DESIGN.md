# UIF — Design system

The UIF app is a members' investment club app: Bengali first (English too), used on phones,
always in a dark theme. The look is a calm, digital fintech app: deep ink-blue surfaces,
one indigo accent for actions, and green/amber/red only for money status.

Every value below lives as a CSS custom property in `index.html` (`:root` and `html.dark`).
Components use the tokens, never raw hex values.

## Color (dark, the only theme)

| Token | Value | Role |
|---|---|---|
| `--bg` | `#172033` | page background (60%) |
| `--s1` | `#212C40` | card surface (30%) |
| `--s2` | `#2A364C` | raised / inner surface, inputs |
| `--s3` | `#334155` | pressed, selected rows |
| `--ln` | `#35425A` | hairline borders |
| `--ln2` | `#475569` | stronger border, input focus base |
| `--t` | `#FFFFFF` | main text (15:1 on card) |
| `--m` | `#CBD5E1` | secondary text (7:1) |
| `--m2` | `#94A3B8` | tertiary text, captions (≥4.5:1 on card) |
| `--acc` | `#60A5FA` | accent text, links, active icons (6.8:1) |
| `--accf` | `#2563EB` | accent fill: primary buttons, selected pill (white text 5.3:1) |
| `--ok` | `#34D399` | paid, profit, success |
| `--warn` | `#FBBF24` | due, waiting |
| `--bad` | `#F87171` | late, loss, error |

- Accent (10%) marks the one main action and the current selection; at most 3 accent fills per screen.
- Status colors appear only on status. Badges use the status color at 12% as background and the color itself as text, plus an icon.
- Gold is the logo's color; the UI does not use it.

## Type

System font stack (`system-ui, "Noto Sans Bengali", sans-serif`) so it works offline and on old phones.
Numbers use `font-variant-numeric: tabular-nums`.

| Token | Size | Use |
|---|---|---|
| `--f-xs` | 12px | captions, badges |
| `--f-sm` | 14px | secondary lines, labels |
| `--f-md` | 16px | body, buttons, inputs (never smaller in inputs) |
| `--f-lg` | 20px | card numbers, section titles |
| `--f-xl` | 24px | page title |
| `--f-2xl` | 32px | the one hero number (total fund) |

Weights: 400 body, 600 headings and numbers. No weight above 600.

## Space, radius, depth

- Spacing on 4: `4, 8, 12, 16, 24, 32`. Inside a group 8, card padding 16, between cards 12, between sections 24.
- Radius: `--r-sm 8px` (chips, badges), `--r-md 12px` (buttons, inputs, inner tiles), `--r-lg 20px` (cards, sheets), `--r-full` (pills, avatars). Nested: outer = inner + padding.
- Two shadows only: `--sh-1` (cards: none, a 1px hairline instead) and `--sh-2` (floating: menus, toasts, sheets).
- One gradient only: the total-fund hero card.

## Controls

- Every tap target ≥ 44px; primary button 48px.
- One filled primary button per view; others are tonal (`--s2` + border) or text buttons.
- Focus: 2px `--acc` ring with 2px offset on `:focus-visible`.
- Buttons say the action ("টাকা পাঠান"), never "হ্যাঁ/না".

## Motion

| Token | Value | Use |
|---|---|---|
| `--d-1` | 100ms | press feedback |
| `--d-2` | 200ms | fades, menus, page change |
| `--d-3` | 350ms | expand, sheets |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | anything entering or growing |
| `--ease-spring` | `cubic-bezier(.34,1.56,.64,1)` | release after press, small pops |

- Press: scale .96 on `:active` in 100ms, spring back.
- Cards cascade in on page change (70ms apart, capped at 350ms, 320ms each).
- Touch light: tappable `.gl` elements show a soft white radial light under the finger (7.5% white, 22% on filled buttons), in 100ms on press and out in 250ms on release. No colored glow or ring; the border only lifts to 16% white. Plain cards never light.
- Only `transform` and `opacity` animate. No animation loops, except loading spinners while loading.
- `prefers-reduced-motion: reduce`: no movement, 150ms fades only.

## Icons

Line icons from the inline SVG sprite (`<symbol id="i-…">`, Lucide style, 1.75 stroke, `currentColor`).
Emoji are kept only inside message text (notifications, WhatsApp text), not as UI icons.

## নীলের ব্যবহার (v345)

- সমান গাঢ় নীল ভরাট নেই। মূল কার্ড: নীলের ভেতরে টোন-শিফট গ্রেডিয়েন্ট, ওপরে নরম আলো, ভেতরে ১px আলো-রেখা।
- প্রধান বোতাম: `#346EEC → #2456D6` উপর-নিচ আভা, ভেতরে সাদা আলো-রেখা।
- সক্রিয় ট্যাব/সিলেকশন: নীল ১৬% টিন্ট + `#BFDBFE` লেখা + নীল ৩৮% রেখা, পুরো ভরাট নয়।
