# Design references

`~/awesome-design-md/design-md/<site>/` holds ready-made DESIGN.md files from popular sites (Stripe, Linear, Airbnb and about 130 more). A SessionStart hook clones it outside this repo, so none of it is published with the site. When asked to style the site after one of them, read that site's DESIGN.md from there.

# Which design skill to use

Several design skills overlap. Pick by the job, and use more than one when the job has several parts.

| Job | Skill or command |
|---|---|
| Plan a screen before building: who it's for, the main task, all six states | `/ux-design` (UX Engine), `intent-discovery`, `state-completeness` |
| Pick a style, palette, fonts or chart type for a new product | `ui-ux-pro-max:ui-ux-pro-max` (searchable database) |
| Build or restyle a whole page or site so it doesn't look generic | `design-taste-frontend` or `impeccable` |
| Remove the "AI look" from an existing screen | `unslop`, or `/restyle` (UX Engine) |
| Concrete rules with numbers: color split, spacing scale, CSS units, tokens, buttons, badges, selection controls, success screens | `ui-fundamentals` |
| Animation and interaction feel (press, toggles, lists, menus, icons, sheets) | `premium-motion` |
| Loading, skeletons, optimistic updates, progress bars | `perceived-speed` |
| Forms, validation, OTP, password, uploads | `form-ux` |
| Design tokens and DESIGN.md | `design-system` (UX Engine; writes DESIGN.md) or `ui-ux-pro-max:design-system` (three-layer token build) |
| Shadcn/Tailwind components | `ui-ux-pro-max:ui-styling` |
| Logos, banners, brand voice, slides | `ui-ux-pro-max:design`, `:banner-design`, `:brand`, `:slides` |
| Review a page or file | `/ux-audit` (UX Engine), `web-design-guidelines`, and run `.claude/skills/ui-fundamentals/scripts/ui-audit.js` in the browser |
| Review the current diff before merging | `/ux-review` (UX Engine) |
| Accessibility (WCAG 2.2, keyboard, focus, ARIA, contrast) | `better-accessibility`, `accessibility` |
| Layout, surfaces, color systems, typography polish | `better-layout`, `better-ui`, `better-colors`, `better-typography`, `make-interfaces-feel-better` |
| Make the PWA feel like an installed phone app | `mobile-native`; Android look and feel: `material-3` |
| Stress-test a screen with worst-case data (long Bengali names, huge amounts, empty lists) | `break-ui` |
| Animation audit and smoothness | `improve-animations`, `animation-performance` (with `premium-motion` for the rules) |
| Modern HTML/CSS/JS without a framework (dialogs, popovers, forms, security) | `modern-web-guidance` |
| Bugs and "is it really done?" | `systematic-debugging`, `verification-before-completion` |
| Member journey: stages, pain points, opportunities | `customer-journey-map` |
| Security before launch: per-user data, secret keys, ownership checks, login limits, tokens; moving to Supabase | `app-security-basics` |
| Full security audit before launch or after a big feature (secrets, personal data, production checks, deep logic, attacker's view) | `launch-security-audit` |

The UIF app is plain HTML/CSS/JS (no React or Tailwind) with a Google Apps Script backend, in Bengali, also shipped as an Android APK. Prefer framework-free answers.

When skills disagree, an existing `DESIGN.md` in the project wins, then the numbers in `ui-fundamentals`, then style preferences.
