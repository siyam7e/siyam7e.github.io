---
name: restyle
description: Diagnoses an existing UI axis by axis, applies DESIGN.md, hands back a before/after.
---

Run the `visual-character` skill, then the `design-system` skill, on the existing UI
at the path below.

This is a **visual-only** pass. Logic, component structure, props, state handling,
routing, and copy meaning stay exactly where they are. You change how it looks, not
what it does. If a visual fix requires a structural change, report it instead of
making it.

Work in four steps:

**1. Read `DESIGN.md` at the project root.** If it exists, its tokens are binding —
every value you apply comes from it. If it does not exist, run the `design-system`
skill's first-run flow first: read the Tailwind config, CSS variables, theme files,
and the most-reused component, ask at most five questions about genuine gaps, and
write `DESIGN.md` before restyling anything.

**2. Diagnose the current UI axis by axis.** For each of the four axes, report what
the screen does today and whether it was a decision or a default:

- **Type** — which faces are actually in use? Is there a display face, a body face, a
  mono face, or is everything one system stack?
- **Colour** — which colours appear, how many distinct values, and do they map to
  `DESIGN.md` tokens or were they invented per-screen?
- **Space** — what spacing values appear? Are they multiples of one base unit, or
  arbitrary?
- **Finish** — flat, subtle shadow, or strong shadow? Is one treatment applied
  consistently, or mixed per component?

**3. Apply the system.** Replace off-system values with their nearest token. Where a
value has no token equivalent, flag it as a proposed extension with the reason it
needs to exist — never invent it silently. Enforce one decision per axis.

**4. Hand back a before/after.** For each axis, one line: what it was, what it is now,
and the token that justifies the change. Then run the lineup test: would a screenshot
of this UI be recognisable among ten AI-generated UIs built from the same prompt? If
not, say what still reads as default and iterate.

Report every value you changed as a list, so the diff is reviewable at a glance.

Target: $ARGUMENTS
