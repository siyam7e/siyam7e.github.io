# Perceived speed: plain HTML, CSS and JavaScript

No libraries. `send`, `load`, `upload` and similar functions stand for your
own API calls; each returns a Promise.

## 01 Instant like: success first

```html
<button class="like" aria-pressed="false" aria-label="Like">♥</button>
<span class="like-count">1204</span>
<p class="toast" role="status" aria-live="polite"></p>
```

```js
// Optimistic toggle with rollback. The last tap wins.
function optimisticLike(btn, countEl, send, toast) {
  let version = 0;
  btn.addEventListener('click', async () => {
    const before = { liked: btn.getAttribute('aria-pressed') === 'true',
                     count: Number(countEl.textContent) };
    const liked = !before.liked;

    // 1. Show success at 0 ms.
    btn.setAttribute('aria-pressed', String(liked));
    countEl.textContent = before.count + (liked ? 1 : -1);

    // 2. Then check with the server.
    const mine = ++version;
    try {
      await send(liked);
    } catch {
      if (mine !== version) return;       // a newer tap already took over
      btn.setAttribute('aria-pressed', String(before.liked)); // roll back
      countEl.textContent = before.count;
      if (toast) toast.textContent = "Couldn't save your like. Try again.";
    }
  });
}
```

```css
.like[aria-pressed="true"] { color: #f43f5e; }
```

## 02 Skeleton screen: grey boxes first

```html
<section class="feed" aria-busy="true">
  <!-- skeleton: same layout as a real post -->
  <article class="post is-skeleton" aria-hidden="true">
    <div class="sk sk-avatar"></div>
    <div class="sk sk-line" style="width: 40%"></div>
    <div class="sk sk-media"></div>
  </article>
</section>
```

```css
.sk {
  background: color-mix(in srgb, currentColor 10%, transparent);
  border-radius: 8px;
  animation: sk-pulse 1.4s ease-in-out infinite;
}
.sk-avatar { width: 36px; height: 36px; border-radius: 50%; }
.sk-line { height: 12px; margin: 8px 0; }
.sk-media { aspect-ratio: 16 / 9; }           /* same size as the real image */
@keyframes sk-pulse { 50% { opacity: 0.5; } }

/* Shimmer instead of pulse: a soft highlight sweeping in reading direction */
.sk-shimmer .sk {
  background:
    linear-gradient(90deg, transparent 0%, color-mix(in srgb, currentColor 8%, transparent) 50%, transparent 100%)
      -150% 0 / 60% 100% no-repeat,
    color-mix(in srgb, currentColor 10%, transparent);
  animation: sk-shimmer 1.6s ease-in-out infinite;
}
@keyframes sk-shimmer { to { background-position: 250% 0, 0 0; } }        /* left -> right */
[dir="rtl"] .sk-shimmer .sk { animation-direction: reverse; }             /* right -> left in RTL */

/* Same slot, zero jump: the skeleton and the real post use the same sizes */
.sk-avatar, .post .avatar { width: 36px; height: 36px; }

.feed .post:not(.is-skeleton) { animation: sk-in 260ms ease-out both; }
@keyframes sk-in { from { opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .sk { animation: none; }
}
```

```js
// Show the skeleton only if loading takes longer than `delay` ms,
// so fast loads don't flash grey boxes.
async function loadWithSkeleton(container, load, render, { delay = 250, rows = 3 } = {}) {
  const skeleton = container.innerHTML;          // the skeleton markup already in the page
  container.innerHTML = '';
  const timer = setTimeout(() => {
    container.innerHTML = skeleton.repeat(rows);
  }, delay);
  try {
    const data = await load();
    clearTimeout(timer);
    container.replaceChildren(...render(data));  // render returns real post elements
  } finally {
    container.setAttribute('aria-busy', 'false');
  }
}
```

## 03 Blurry preview: blurry on purpose

The server sends a tiny preview with the post data: a ~1 KB base64 JPEG/WebP
of about 24 px wide (or a BlurHash/ThumbHash string decoded to a data URL).

```html
<figure class="blur-img" style="aspect-ratio: 4 / 3; --preview: url('data:image/webp;base64,UklGR...')">
  <img src="photo-240kb.jpg" alt="Lisbon at night" width="1200" height="900"
       loading="lazy" decoding="async">
</figure>
```

```css
.blur-img {
  position: relative; overflow: hidden; margin: 0;
  background: #1e293b;                         /* in case even the preview is missing */
}
.blur-img::before {                            /* the 1 KB preview, scaled up and blurred */
  content: ''; position: absolute; inset: 0;
  background: var(--preview) center / cover no-repeat;
  filter: blur(16px); transform: scale(1.1);   /* scale hides the blurred edges */
}
.blur-img img {
  position: relative; display: block; width: 100%; height: 100%; object-fit: cover;
  opacity: 0; transition: opacity 250ms ease-out;
}
.blur-img.is-loaded img { opacity: 1; }        /* cross-fade to the 240 KB photo */
```

```js
document.querySelectorAll('.blur-img img').forEach((img) => {
  const done = () => img.closest('.blur-img').classList.add('is-loaded');
  if (img.complete && img.naturalWidth) done();
  else img.addEventListener('load', () => img.decode().catch(() => {}).then(done), { once: true });
});
```

## 04 Cheating progress bar: save the speed for the end

```html
<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
  <div class="bar-fill"></div>
</div>
<span class="bar-label">0%</span>
```

```css
.bar { height: 8px; border-radius: 4px; background: #1e293b; overflow: hidden; }
.bar-fill { height: 100%; width: 100%; background: #38bdf8;
            transform-origin: left; transform: scaleX(0); }
```

```js
// Real progress 0..1 -> shown progress: slow start, steady middle, fast finish.
const cheat = (real) => Math.pow(real, 1.5);

function setProgress(barEl, labelEl, shown) {
  const pct = Math.round(shown * 100);
  barEl.querySelector('.bar-fill').style.transform = `scaleX(${shown})`;
  barEl.setAttribute('aria-valuenow', pct);
  labelEl.textContent = `${pct}%`;
}

// A) You know the real progress (bytes, steps): map it through the curve.
//    onRealProgress(real) => setProgress(bar, label, cheat(real))
//    Shown never goes backwards because cheat() only grows.

// B) You don't know how long it takes: creep toward 90%, slowly at first,
//    then finish fast when the work really ends.
function fakeProgress(barEl, labelEl, work, { expected = 4000 } = {}) {
  let shown = 0, start = performance.now(), raf;
  const tick = (now) => {
    const t = (now - start) / expected;                 // 0..~1
    shown = Math.max(shown, 0.9 * (1 - Math.exp(-3 * t * t)));  // S-curve, capped at 90%
    setProgress(barEl, labelEl, shown);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return work.finally(() => {
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now();
    const finish = (now) => {                            // fast finish: rest in 300 ms
      const k = Math.min(1, (now - t0) / 300);
      setProgress(barEl, labelEl, from + (1 - from) * k);
      if (k < 1) requestAnimationFrame(finish);
    };
    requestAnimationFrame(finish);
  });
}
```

## 05 Early upload: done before you ask

```html
<input type="file" accept="image/*" class="picker">
<textarea class="caption" placeholder="Write a caption..."></textarea>
<button class="share">Share</button>
<p class="upload-state" role="status" aria-live="polite"></p>
```

```js
// upload(file, signal) -> Promise<{ id }>; post({ mediaId, caption }) -> Promise
function earlyUpload({ picker, caption, share, state }, { upload, post, discard }) {
  let pending = null, controller = null;

  picker.addEventListener('change', () => {
    const file = picker.files[0];
    if (!file) return;
    controller?.abort();
    controller = new AbortController();
    state.textContent = 'Uploading...';
    // Start the upload now, while the user writes the caption.
    pending = upload(file, controller.signal);
    pending.then(() => { state.textContent = 'Uploaded while you typed'; },
                 () => { state.textContent = ''; });
  });

  share.addEventListener('click', async () => {
    if (!pending) return;
    share.disabled = true;
    state.textContent = 'Posting...';            // only visible if the upload isn't done yet
    try {
      const { id } = await pending;              // usually already resolved: 0 s wait
      await post({ mediaId: id, caption: caption.value });
      state.textContent = 'Posted';
    } catch {
      state.textContent = "Couldn't post. Try again.";
      share.disabled = false;
    }
  });

  // If the user leaves without sharing, clean up the draft upload.
  return () => {
    controller?.abort();
    pending?.then(({ id }) => discard?.(id)).catch(() => {});
  };
}
```

Skip the early start on metered connections:
`if (navigator.connection?.saveData) { /* wait for Share */ }`.

## 06 Busy search: show the work

```html
<div class="search" aria-busy="true">
  <p><strong class="checked">0</strong> sites checked</p>
  <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="bar-fill"></div></div>
  <div class="best" hidden></div>
  <ul class="sources"></ul>
</div>
```

```js
// sources: [{ name }]; check(source) -> Promise<{ price } | null>
async function busySearch(root, sources, check, { concurrency = 6 } = {}) {
  const checkedEl = root.querySelector('.checked');
  const fill = root.querySelector('.bar-fill');
  const bestEl = root.querySelector('.best');
  const list = root.querySelector('.sources');
  let done = 0, best = null, next = 0;

  const worker = async () => {
    while (next < sources.length) {
      const src = sources[next++];
      const li = list.appendChild(document.createElement('li'));
      li.textContent = `${src.name} - checking...`;
      let result = null;
      try { result = await check(src); } catch {}
      li.textContent = `${src.name} ✓`;
      done++;                                      // real work, counted on screen
      checkedEl.textContent = done;
      fill.style.transform = `scaleX(${done / sources.length})`;
      if (result && (!best || result.price < best.price)) {
        best = result;                             // show the best so far right away
        bestEl.hidden = false;
        bestEl.textContent = `Best price: $${best.price}`;
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  root.setAttribute('aria-busy', 'false');
  return best;
}
```

Keep the list short on screen (the last ~5 sources) if there are hundreds,
and never add artificial delays: the counter must be real.
