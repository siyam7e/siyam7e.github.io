---
name: ux-review
description: A UX pass on your current diff before merge — state gaps, hierarchy, affordance, copy.
---

Run the `ux-auditor` skill against the current uncommitted diff.

Start by reading the actual diff (`git diff` plus `git diff --staged`). Identify every
changed file that renders UI, and every changed line that affects interaction, state,
copy, or layout.

**Scope the audit to the diff.** Findings cover changed lines and their immediate
consequences. Pre-existing issues outside the diff get one summary line at the end —
never itemised, never counted toward totals. This keeps the review actionable rather
than turning it into a rewrite request.

Then run the six checks against only what changed:

1. **Data-loss risk** — does the diff add or move a destructive action? Is it still
   reachable in one click? Did it land in the confirm position?
2. **Accessibility** — new controls reachable by keyboard? Focus visible? Meaning
   carried by anything other than colour alone? A disabled control used to signal a
   validation problem?
3. **Mobile** — new layout usable at ~375px? Any new hover-only interaction without a
   touch equivalent? Tap targets at least ~44px?
4. **Missing states** — for each new data region or async action, walk all six:
   loading, empty, partial, error, success, offline. A new mutation with no error
   branch is the single most common diff-level defect.
5. **Hierarchy** — did the diff add a second primary action, or demote the existing
   one? New table columns past five? Search pushed into a filter control?
6. **Affordance and copy** — new clickable elements with real affordance? Errors with
   a recovery path? Toasts used for errors? Validation firing on keydown? Placeholders
   standing in for labels? Verb-named buttons?

Rank findings **Critical** (data loss, inaccessible, broken on mobile), **Major**
(missing state, wrong hierarchy, affordance failure), **Minor** (spacing, copy,
density).

Every finding names the exact file, line, and element, plus the exact fix. Minimum
three findings; if the diff is clean, say so plainly and list the three things closest
to failing, rather than manufacturing problems.

End with a one-line merge verdict: **ship**, **ship after Minor fixes**, or
**blocked on Critical**.

Do not apply fixes in this pass unless asked.

Diff context: $ARGUMENTS
