---
name: ux-design
description: Wireframe + spec before you implement, via the ux-designer agent.
---

Run the `intent-discovery` skill first. Do not output any UI until the brief is
locked.

If the user's message already answers who / what / worst-case, generate the brief
directly and flag every inference with `[ASSUMED]`. If it does not, ask at most three
questions and stop — do not sketch, do not speculate, do not produce a partial layout
while waiting.

Once the brief is locked, run `information-hierarchy` and then `state-completeness`.

Then produce a written wireframe spec covering:

1. **Layout** — regions, their order, and the scanning pattern (F for data-heavy,
   Z for landing), with the primary action placed on that scan path.
2. **Hierarchy** — every action ranked primary / secondary / tertiary, with the
   destructive ones named and placed away from the confirm position.
3. **Density** — column or field list with count, row-height token, and written
   justification if a table exceeds five columns.
4. **All six states** — loading, empty, partial, error, success, offline, per data
   region, each with its chosen pattern and copy.
5. **Copy** — the actual strings for headings, empty states, errors, buttons, and
   confirmations. Verb-named buttons, never "Yes" / "No".

If a `DESIGN.md` exists at the project root, its tokens bind every value in the spec.
If it does not, note that `design-system` should be run before implementation.

**Do not write any implementation code.** No JSX, no HTML, no Tailwind, no component
files. The deliverable is the spec. Implementation is a separate step the user
requests explicitly.

Context: $ARGUMENTS
