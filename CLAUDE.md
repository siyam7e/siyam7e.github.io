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

When skills disagree, an existing `DESIGN.md` in the project wins, then the numbers in `ui-fundamentals`, then style preferences.
