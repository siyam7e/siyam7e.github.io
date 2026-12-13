# Spacing and CSS units

Uses the tokens from `color-and-tokens.md` (`--space-*`, `--text-*`).

## Spacing: one scale, three values

```css
:root {
  --space-1: 0.25rem;  /*  4  hairline gaps: icon to text */
  --space-2: 0.5rem;   /*  8  tight: inside a group */
  --space-4: 1rem;     /* 16  default: between items, card padding */
  --space-6: 1.5rem;   /* 24 */
  --space-8: 2rem;     /* 32  section: between groups */
  --space-12: 3rem;    /* 48  page sections */
}
```

Before / after for a typical card list (the "cheap" version uses 13, 15, 19
and 22 px gaps):

```css
/* before */
.metric + .metric { margin-top: 13px; }
.metric:nth-child(3) { margin-top: 19px; }
.card { padding: 15px 22px; }

/* after: one scale, one value per role */
.metrics { display: grid; gap: var(--space-4); }          /* 16 */
.card { padding: var(--space-4); }                        /* 16 */
```

### Group with space

Space is the cheapest divider. Small gaps inside a group, big gaps between
groups, and most borders and separators can go.

```html
<form class="form">
  <fieldset class="group">
    <legend>Dates</legend>
    <div class="row"><label>Check in <input type="date"></label><label>Check out <input type="date"></label></div>
  </fieldset>
  <fieldset class="group">
    <legend>Guests</legend>
    <div class="row"><label>Adults <input type="number" value="2"></label><label>Children <input type="number" value="0"></label></div>
  </fieldset>
</form>
```

```css
.form  { display: grid; gap: var(--space-8); }   /* 32 between groups */
.group { display: grid; gap: var(--space-2); border: 0; padding: 0; margin: 0; }  /* 8 inside a group */
.row   { display: flex; gap: var(--space-2); }
```

### Three values

On most screens only three spacing values are needed. Name them by role so
nobody reaches for 12 or 20:

```css
:root { --gap-tight: var(--space-2); --gap: var(--space-4); --gap-section: var(--space-8); }   /* 8 / 16 / 32 */
```

### Padding follows type

```css
h1, .title { font-size: var(--text-xl); line-height: var(--leading-tight); margin: 0 0 var(--space-8); }  /* big title, big space after */
h2 { font-size: var(--text-lg); margin: var(--space-8) 0 var(--space-2); }    /* more space above a heading than below */
.btn { font-size: var(--text-md); padding: var(--space-2) var(--space-4); }    /* 8 / 16 around 16 px text */
.btn-sm { font-size: var(--text-sm); padding: var(--space-1) var(--space-2); }
```

A heading sits closer to the content it introduces than to the content
before it.

### Check on the grid

Edges of elements should land on the 8 px grid (`y % 8 === 0`). The audit
script (`scripts/ui-audit.js`) reports elements whose margin, padding or gap
is off the 4/8 scale. For a quick visual check, overlay the grid:

```css
.debug-grid { background-image: linear-gradient(to bottom, rgb(255 0 0 / .15) 1px, transparent 1px);
              background-size: 100% 8px; }
```

## CSS units: which one when

| Use | Unit | Example |
|---|---|---|
| Text | `rem` | `font-size: 1rem;` (16 px by default, follows the user's setting) |
| Layout widths | `%`, `fr`, flex/grid | `width: 60%;` `grid-template-columns: 2fr 1fr;` |
| Full-screen sections | `vw`, `dvh` | `min-height: 100dvh;` |
| Borders, hairlines | `px` | `border: 1px solid var(--border);` |
| Spacing that grows with the text it surrounds | `em` | `.btn { padding: 0.6em 1em; }` |
| Caps on readable widths | `ch`, `rem` | `max-width: 65ch;` |

### px is fixed

```css
/* breaks on a 375 px phone: 560 px never changes */
.card { width: 560px; }
/* fits: as wide as it can be, but never wider than the screen */
.card { width: min(100%, 35rem); }
```

### % follows the parent, vw follows the screen

```css
.sidebar-layout > main { width: 60%; }           /* 60% of its parent */
.hero { width: 100vw; min-height: 100dvh; }      /* the whole screen; dvh accounts for mobile browser bars */
```

Avoid `100vw` inside a page with a vertical scrollbar on desktop (it
includes the scrollbar and causes a horizontal scroll); use `width: 100%` on
a full-width block instead.

### em stacks, rem doesn't

```css
.nested { font-size: 1.5em; }   /* 16 -> 24 -> 36 -> 54 px when nested three times */
.nested { font-size: 1.5rem; }  /* 24 px at any depth */
```

### Respect "bigger font, please"

```css
html { font-size: 100%; }        /* never 10px or 62.5% tricks with px everywhere else */
body { font-size: 1rem; }
.caption { font-size: 0.8125rem; }   /* 13 px at default, grows with the user's setting */
```

Test: set the browser's default font size to "Large" (or 20 px). Text set in
`rem` grows; text in `px` stays small.

### Save this

- `rem` → text
- `%` (or grid/flex) → layouts
- `vw` / `dvh` → full-screen sections
- `px` → borders

## React

Use the same tokens through CSS (modules, Tailwind or CSS-in-JS). In inline
styles, pass strings with units: `style={{ gap: 'var(--space-4)', fontSize: '1rem' }}`;
a bare number becomes `px`.

## SwiftUI

Points are already density-independent. Use the three spacing constants
(`8 / 16 / 32`) from `Tokens.Space`, and `Font.TextStyle` (`.body`,
`.headline`) or `.font(.system(size: 16, relativeTo: .body))` so text scales
with Dynamic Type (the native `rem`).

## Jetpack Compose

`dp` for spacing and sizes, `sp` for text (`sp` follows the user's font
scale, like `rem`). Use `Space.tight / default / section` (`8.dp / 16.dp /
32.dp`) and `Arrangement.spacedBy(...)` instead of padding on every child.
