---
name: ux-audit
description: A prioritized, actionable audit of a file, URL, or screen description.
---

Run the `ux-auditor` skill on the target given below.

First, resolve the target:

- A file path → read the actual source. Do not audit from memory or from the filename.
- A URL → fetch and read it.
- A screen description → audit the description, and state at the top what is
  unknowable from a description alone.

Then classify the screen type (form / dashboard / landing / detail / flow / list) and
infer the brief. If no brief exists in the conversation or in a project `DESIGN.md`,
state the assumed user, task, and worst case, each marked `[ASSUMED]`.

Run all six checks: data-loss risk, accessibility, mobile, missing states, hierarchy,
affordance and copy.

Output a severity-ranked list — **Critical**, then **Major**, then **Minor** — where:

- **Critical** = data-loss risk, inaccessible to keyboard or screen reader, or broken
  on mobile
- **Major** = a missing state, wrong hierarchy, or an affordance failure
- **Minor** = spacing, copy, density

Every finding MUST name the exact element (selector, label, line number, or region)
and the exact fix. "Move Delete into the row overflow menu and require typed
confirmation" is a finding. "Improve destructive action handling" is not — if a
finding cannot be made that specific, look at the element again rather than shipping
advice.

Produce a minimum of three findings. If the screen genuinely passes, report the three
closest-to-failing items as Minor, say explicitly that no Critical or Major issues
were found, and never pad with invented problems.

Close with a `Passed` section listing the checks that came back clean, so the reader
knows what was covered.

Do not fix anything in this pass. The deliverable is the audit.

Target: $ARGUMENTS
