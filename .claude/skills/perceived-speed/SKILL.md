---
name: perceived-speed
description: Six perceived-performance tricks that make an app feel instant without making the server faster - optimistic UI (success first), skeleton screens (grey boxes first), progressive image loading (blurry on purpose), a progress bar that finishes fast (peak-end rule), work-ahead / early upload (done before you ask), and the labour illusion (show the work, not a spinner). Each has the rule, the numbers, when not to use it, and code for CSS/JS, React, SwiftUI and Android Compose. Use when building or reviewing loading states, spinners, likes/toggles, feeds, image galleries, progress bars, upload or post flows and search screens, or when the user says the app feels slow, laggy or "takes forever" and the backend can't simply be made faster.
---

# Perceived speed: how apps fake being fast

Fast apps aren't always fast. Often the server takes just as long; the app
just never makes you stare at nothing. These six tricks change what the user
sees while they wait, not how long the work takes.

Code for each platform is in `references/`:

- `references/web.md` - plain HTML, CSS and JavaScript
- `references/react.md` - React (hooks, no extra libraries)
- `references/native.md` - SwiftUI and Android Jetpack Compose

Read only the file for the platform you are working on. For the motion of
the pieces (how the heart pops, how rows cascade in) see the
`premium-motion` skill.

## The six tricks

| # | Trick | Rule | Numbers from the video |
|---|---|---|---|
| 01 | Instant like (optimistic UI) | **Show the result before the server replies.** | Heart on screen at 0 ms; the server took 600 ms |
| 02 | Skeleton screen | **Show the shape before the content.** | Same 1.5 s wait as a spinner, but it feels shorter |
| 03 | Blurry preview (progressive loading) | **Never show an empty box.** | 1 KB preview shown first; the photo is 240 KB (240× smaller) |
| 04 | Cheating progress bar (peak-end rule) | **Save the speed for the end.** | Same 4 s wait: slow start, steady middle, fast finish |
| 05 | Early upload (work ahead) | **Start the work before they ask.** | Photo uploads while the caption is typed; 0 s wait after tapping Share |
| 06 | Busy search (labour illusion) | **Show the work, not a spinner.** | 412 sites counted on screen while you wait |

### 01 Instant like: success first

*Why it works: it shows success first, then checks.*

- Update the UI the moment the user acts (heart fills, count goes
  1,204 → 1,205), then send the request in the background.
- Keep the previous state. If the request fails, roll back to it and tell the
  user briefly ("Couldn't like. Try again"). Don't fail silently: the count
  visibly goes back (129 → 128) together with the message.
- While the request is in flight, a quiet "saving" hint is fine (a small
  dot or "Saving…" in a status line); never block the UI with it.
- If the user taps again before the server answers, the last tap wins:
  cancel or ignore the older request's result.
- **Use it only** for actions that almost always succeed and are cheap to
  undo: likes, follows, toggles, reordering, marking as read, adding to a
  list, sending a chat message (with a "sending" tick).
- **Never** for payments, deleting accounts, bookings, or anything where
  showing a false "done" causes real harm. There, show real progress.

### 02 Skeleton screen: grey boxes first

*Why it works: you see the layout, so the wait feels shorter.*

- **Stop using spinners; show the shape.** A spinner says "wait, for what?"
  and gives nothing to hold onto. A skeleton says "here's what's coming".
  Same wait (1.8 s in the example), but it feels shorter.
- **Match the real content.** Each placeholder copies the real element:
  a circle for the avatar, a short bar for the name, long lines for the
  text, a box with the image's aspect ratio for the photo, small pills for
  the action row. Generic grey rectangles don't work.
- **Shimmer reads left to right.** A soft highlight sweeps in reading
  direction (right to left in RTL languages), ~1.4-1.8 s per pass, low
  contrast. A reversed sweep feels broken; a bright flashing effect feels
  like an error. A gentle opacity pulse is the calm alternative.
- **Same slot, zero jump.** The skeleton occupies exactly the space the
  content will, so nothing moves when content arrives (layout shift 0 px).
  The order of feelings goes waiting → previewing → anticipating. Replace it in place; a short fade or cascade
  (70 ms apart, see premium-motion rule 09) makes the swap smooth.
- Don't show a skeleton for very fast loads: wait ~200-300 ms first, or a
  flash of grey makes it feel slower.
- Mark the region `aria-busy="true"` while loading.

### 03 Blurry preview: blurry on purpose

*Why it works: something is there right away.*

- For every image, have a tiny preview (about 1 KB: a 16-32 px wide
  thumbnail, a BlurHash/ThumbHash string, or the dominant colour) delivered
  with the data itself, not as a separate request.
- Show the preview immediately, scaled up and blurred, at the final size.
  Load the full image (240 KB in the example) behind it and cross-fade
  (200-300 ms) when it has decoded.
- Always reserve the image's space (`width`/`height` or `aspect-ratio`) so the
  page doesn't jump.
- Never show an empty box or a broken-image icon while loading.

### 04 Cheating progress bar: save the speed for the end

*Why it works: we remember how a wait ends (peak-end rule).*

- For the same total time, a bar that starts slowly and finishes fast feels
  faster than one that moves evenly or one that crawls at the end.
- Shape: **slow start → steady middle → fast finish**. With real progress,
  map it through an accelerating curve (for example `shown = real^1.5`, or a
  piecewise curve); with unknown duration, ease toward ~90% and jump to 100%
  when the work really ends.
- Never stall at 99%, never go backwards, and never show 100% before the work
  is actually done.
- Finish with a clear end state (check icon, "Update installed").

### 05 Early upload: done before you ask

*Why it works: the work happens while you're busy.*

- Start slow work as soon as you can predict it will be needed, while the
  user is still busy with something else:
  - upload the photo/video as soon as it is picked, while they write the
    caption; tapping Share then only sends the small text (0 s wait);
  - prefetch the next page or the screen a hovered/pressed link opens;
  - validate a username while it is being typed.
- If the user cancels, delete the uploaded draft (or let it expire).
- Show a small, quiet indicator that the upload is in progress
  ("Uploaded while you typed"), and if Share is tapped before the upload ends,
  show the post as "Posting..." rather than blocking the screen.
- Respect data limits: on metered connections, or for huge files, ask first or
  wait for the explicit action.

### 06 Busy search: show the work

*Why it works: seeing the work makes the wait feel worth it (labour
illusion).*

- For long operations that do many things (searching many sites, checking
  many files, generating a report), show the actual work happening: a live
  counter ("356 sites checked"), the list of sources ticking off, a progress
  bar tied to that count.
- Show the best result so far as soon as you have one, while the rest keeps
  loading.
- **Be honest:** the counter and items must reflect real work. Don't invent
  fake steps or add delays to look busy; that is a dark pattern and users
  notice.

## When to use which

| Waiting for... | Use |
|---|---|
| A quick action that almost always succeeds | 01 Optimistic UI |
| A screen or list of data | 02 Skeleton (+ premium-motion cascade) |
| Images | 03 Blurry preview |
| A long task with a known end (install, export, upload) | 04 Progress bar with fast finish |
| Something you can predict before the user confirms | 05 Work ahead |
| A long search or multi-step job | 06 Show the work |

## Review checklist

- [ ] Likes/toggles update instantly and roll back with a message on failure
- [ ] No optimistic UI on payments, deletions or bookings
- [ ] Lists and screens show a skeleton matching the final layout, after a short delay
- [ ] No layout shift when content replaces the skeleton
- [ ] Every image has a tiny preview and reserved space; no empty boxes
- [ ] Progress bars start slow and finish fast; never stall at 99% or go backwards
- [ ] Uploads/prefetches start before the user confirms where it is predictable
- [ ] Long jobs show real, honest progress (counts, sources), not just a spinner
- [ ] Loading regions use `aria-busy` and announce completion to screen readers

Sources: short videos "How apps fake being fast - 6 speed tricks"
(@motion_ui_interface) and "Stop using spinners. Show the shape." (@designmotionhq). The six tricks, their rules and numbers come from the
video; the "when not to use", accessibility notes and code are guidance added
for this skill.
