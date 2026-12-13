# Color and design tokens

Contents: tokens.css (dark + light) · applying 60-30-10 · tinted grays ·
the blur test · Tailwind · React · SwiftUI · Compose

## tokens.css

One file, five token groups. Components only ever use these variables.

```css
:root {
  /* brand hue, used for the accent and to tint the grays */
  --brand: #14b8a6;

  /* 1. color roles: dark theme (default) */
  --background: color-mix(in oklch, var(--brand) 4%, #0b0d0e);   /* 60%: the page */
  --surface:    color-mix(in oklch, var(--brand) 4%, #16191b);   /* 30%: cards, panels */
  --surface-2:  color-mix(in oklch, var(--brand) 4%, #1f2326);   /* raised surface, inputs */
  --border:     color-mix(in oklch, var(--brand) 4%, #2a2f33);
  --text:       color-mix(in oklch, var(--brand) 3%, #eef1f2);
  --muted:      color-mix(in oklch, var(--brand) 4%, #8b9499);
  --primary:    var(--brand);                                     /* 10%: the one action */
  --on-primary: #04211e;

  /* status: separate from the accent, only used for status */
  --success: #2dd4bf;
  --warning: #fbbf24;
  --danger:  #f87171;
  --neutral: #94a3b8;

  /* 2. spacing on 4 */
  --space-1: 0.25rem;  /*  4 */
  --space-2: 0.5rem;   /*  8  tight */
  --space-4: 1rem;     /* 16  default */
  --space-6: 1.5rem;   /* 24 */
  --space-8: 2rem;     /* 32  section */
  --space-12: 3rem;    /* 48 */

  /* 3. type scale: four sizes */
  --text-sm: 0.8125rem; /* 13 */
  --text-md: 1rem;      /* 16 */
  --text-lg: 1.25rem;   /* 20 */
  --text-xl: 1.75rem;   /* 28 */
  --leading-tight: 1.2;
  --leading-body: 1.5;

  /* 4. nested radius: outer = inner + padding */
  --radius-inner: 8px;
  --pad-card: var(--space-4);                                     /* 16 */
  --radius-outer: calc(var(--radius-inner) + 16px);               /* 24 */
  --radius-pill: 999px;

  /* 5. two shadows */
  --shadow-sm: 0 1px 2px rgb(0 0 0 / .25), 0 1px 1px rgb(0 0 0 / .15);        /* on the surface */
  --shadow-lg: 0 12px 32px rgb(0 0 0 / .35), 0 4px 8px rgb(0 0 0 / .2);       /* floating above it */

  color-scheme: dark;
}

/* light theme: same roles, new values.
   Chosen explicitly with <html data-theme="light">, or by the OS (block below). */
:root[data-theme="light"] {
  --background: color-mix(in oklch, var(--brand) 3%, #f6f7f7);
  --surface:    #ffffff;
  --surface-2:  color-mix(in oklch, var(--brand) 3%, #f0f2f2);
  --border:     color-mix(in oklch, var(--brand) 4%, #e2e6e7);
  --text:       color-mix(in oklch, var(--brand) 4%, #111415);
  --muted:      color-mix(in oklch, var(--brand) 4%, #5d666b);
  --primary:    #0d9488;
  --on-primary: #ffffff;
  --shadow-sm: 0 1px 2px rgb(16 24 40 / .06), 0 1px 1px rgb(16 24 40 / .04);
  --shadow-lg: 0 12px 32px rgb(16 24 40 / .14), 0 4px 8px rgb(16 24 40 / .06);
  color-scheme: light;
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    --background: color-mix(in oklch, var(--brand) 3%, #f6f7f7);
    --surface:    #ffffff;
    --surface-2:  color-mix(in oklch, var(--brand) 3%, #f0f2f2);
    --border:     color-mix(in oklch, var(--brand) 4%, #e2e6e7);
    --text:       color-mix(in oklch, var(--brand) 4%, #111415);
    --muted:      color-mix(in oklch, var(--brand) 4%, #5d666b);
    --primary:    #0d9488;
    --on-primary: #ffffff;
    --shadow-sm: 0 1px 2px rgb(16 24 40 / .06), 0 1px 1px rgb(16 24 40 / .04);
    --shadow-lg: 0 12px 32px rgb(16 24 40 / .14), 0 4px 8px rgb(16 24 40 / .06);
    color-scheme: light;
  }
}

body { background: var(--background); color: var(--text); font-size: var(--text-md); line-height: var(--leading-body); }
.card { background: var(--surface); border-radius: var(--radius-outer); padding: var(--pad-card); box-shadow: var(--shadow-sm); }
.card .inner { border-radius: var(--radius-inner); }                   /* 8 inside a 24 card with 16 padding */
.toast, .menu, .dialog { box-shadow: var(--shadow-lg); }
```

`color-mix()` works in all current browsers. If you must support older ones,
pre-compute the tinted hex values (see "Tinted grays" below) and write them
in directly.

The light values appear twice (for `data-theme="light"` and for the OS
setting) because plain CSS cannot share one block between a selector and a
media query; a preprocessor mixin or a build step can remove the repeat.

## Applying 60-30-10

```html
<body>                                   <!-- 60%: --background -->
  <aside class="sidebar">...</aside>     <!-- 30%: --surface -->
  <main>
    <section class="card">               <!-- 30%: --surface -->
      <h2>Revenue</h2>
      <p class="metric">$48.2k</p>
      <button class="btn btn-primary">New report</button>   <!-- 10%: the ONE accent -->
    </section>
  </main>
</body>
```

Rules of thumb:

- Count elements that use `--primary` (filled buttons, active tab, links,
  progress, highlighted chart bar): **3 at most** per screen.
- A third color, if the brand has one, goes on something small (a dot, a
  badge, one chart series), never on a header or a large card.
- Icons, chart grids, secondary buttons and borders use `--muted` /
  `--border`, never the accent.

## Tinted grays

Mix ~4% of the brand hue into each neutral. To compute fixed hex values (for
design tools, native apps, or old browsers):

```js
// tint('#18181b', '#14b8a6', 0.04) -> '#171c1d'
function tint(gray, brand, amount = 0.04) {
  const p = (h) => h.match(/\w\w/g).map((x) => parseInt(x, 16));
  const [g, b] = [p(gray), p(brand)];
  return '#' + g.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}
```

Warm brand (orange/red) → warm grays; cool brand (teal/blue) → cool grays.
Keep the same amount for every neutral so they stay a family.

## The blur test

Blur the whole screen and look at the shapes. You should see three flat zones
(background, surfaces, one accent spot), not many small colored spots.

```js
// In the browser console: toggle a 14 px blur on the page
document.documentElement.style.filter = document.documentElement.style.filter ? '' : 'blur(14px)';
```

```js
// With Playwright: save a blurred screenshot to look at
await page.addStyleTag({ content: 'html { filter: blur(14px) !important; }' });
await page.screenshot({ path: 'blur-test.png' });
```

## Tailwind

Map the tokens instead of using raw palette classes (`bg-teal-500`):

```js
// tailwind.config.js
export default {
  theme: {
    extend: {
      colors: {
        background: 'var(--background)', surface: 'var(--surface)', 'surface-2': 'var(--surface-2)',
        border: 'var(--border)', text: 'var(--text)', muted: 'var(--muted)',
        primary: 'var(--primary)', 'on-primary': 'var(--on-primary)',
        success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', neutral: 'var(--neutral)',
      },
      spacing: { 1: '0.25rem', 2: '0.5rem', 4: '1rem', 6: '1.5rem', 8: '2rem', 12: '3rem' },
      fontSize: { sm: '0.8125rem', base: '1rem', lg: '1.25rem', xl: '1.75rem' },
      borderRadius: { inner: '8px', outer: '24px' },
      boxShadow: { sm: 'var(--shadow-sm)', lg: 'var(--shadow-lg)' },
    },
  },
};
```

With Tailwind v4, put the same values in `@theme { --color-primary: ...; }`.

## React

Use the CSS variables; for logic that needs values (charts, canvas), read
them once:

```jsx
const tokens = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// <Bar fill={tokens('--primary')} />

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  };
  return <button onClick={toggle}>Toggle theme</button>;
}
```

## SwiftUI

```swift
enum Tokens {
    // Color roles: define each as a Color Set in the asset catalog with Any/Dark appearances
    static let background = Color("Background")   // 60%
    static let surface = Color("Surface")         // 30%
    static let text = Color("Text")
    static let muted = Color("Muted")
    static let primary = Color("Primary")         // 10%

    enum Space { static let tight: CGFloat = 8, `default`: CGFloat = 16, section: CGFloat = 32 }
    enum TextSize { static let sm = Font.system(size: 13), md = Font.body, lg = Font.title3, xl = Font.title } // scales with Dynamic Type
    enum Radius { static let inner: CGFloat = 8; static let outer: CGFloat = inner + Space.default }        // 24
}

extension View {
    func shadowSm() -> some View { shadow(color: .black.opacity(0.25), radius: 1, y: 1) }
    func shadowLg() -> some View { shadow(color: .black.opacity(0.35), radius: 16, y: 12) }
}
```

Use `Font.TextStyle` sizes (`.body`, `.title3`) rather than fixed points so
text follows Dynamic Type, the native equivalent of `rem`.

## Jetpack Compose

```kotlin
private val Brand = Color(0xFF14B8A6)
fun tint(gray: Color, amount: Float = 0.04f) = lerp(gray, Brand, amount)

val DarkColors = darkColorScheme(
    background = tint(Color(0xFF0B0D0E)), surface = tint(Color(0xFF16191B)),
    surfaceVariant = tint(Color(0xFF1F2326)), outline = tint(Color(0xFF2A2F33)),
    onBackground = tint(Color(0xFFEEF1F2), 0.03f), onSurfaceVariant = tint(Color(0xFF8B9499)),
    primary = Brand, onPrimary = Color(0xFF04211E),
)

object Space { val tight = 8.dp; val default = 16.dp; val section = 32.dp }
object Radius { val inner = 8.dp; val outer = inner + Space.default }   // 24.dp
val AppType = Typography(
    headlineSmall = TextStyle(fontSize = 28.sp), titleLarge = TextStyle(fontSize = 20.sp),
    bodyLarge = TextStyle(fontSize = 16.sp), labelMedium = TextStyle(fontSize = 13.sp),
)   // sp follows the user's font size setting
// Shadows: Modifier.shadow(1.dp, shape) for surface items, Modifier.shadow(12.dp, shape) for floating ones
```
