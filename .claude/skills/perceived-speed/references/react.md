# Perceived speed: React

Plain React hooks (React 18 or 19), no extra libraries. `send`, `load`,
`upload` and similar props stand for your own API calls returning Promises.
If the project uses TanStack Query or SWR, use their built-in optimistic
updates and prefetching instead of hand-written state.

## 01 Instant like: success first

```jsx
import { useRef, useState } from 'react';

export function LikeButton({ initialLiked, initialCount, send }) {
  const [state, setState] = useState({ liked: initialLiked, count: initialCount });
  const [error, setError] = useState('');
  const version = useRef(0);

  const toggle = async () => {
    const before = state;
    const liked = !before.liked;
    setState({ liked, count: before.count + (liked ? 1 : -1) });   // success at 0 ms
    setError('');
    const mine = ++version.current;
    try {
      await send(liked);                                              // then check
    } catch {
      if (mine !== version.current) return;                           // last tap wins
      setState(before);                                               // roll back
      setError("Couldn't save your like. Try again.");
    }
  };

  return (
    <>
      <button aria-pressed={state.liked} aria-label="Like" onClick={toggle}>♥</button>
      <span>{state.count.toLocaleString()} likes</span>
      <p role="status" aria-live="polite">{error}</p>
    </>
  );
}
```

React 19's `useOptimistic` does the same inside a form action or transition;
the version above works in any event handler.

## 02 Skeleton screen: grey boxes first

```jsx
import { useEffect, useState } from 'react';

// true only after `ms` have passed, so fast loads never flash a skeleton
function useDelayedFlag(active, ms = 250) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active) { setOn(false); return; }
    const t = setTimeout(() => setOn(true), ms);
    return () => clearTimeout(t);
  }, [active, ms]);
  return on;
}

function PostSkeleton() {
  return (
    <article className="post" aria-hidden="true">
      <div className="sk sk-avatar" />
      <div className="sk sk-line" style={{ width: '40%' }} />
      <div className="sk sk-media" />
    </article>
  );
}

export function Feed({ load, renderPost }) {
  const [posts, setPosts] = useState(null);
  useEffect(() => { let live = true; load().then((p) => live && setPosts(p)); return () => { live = false; }; }, [load]);
  const showSkeleton = useDelayedFlag(posts === null);

  return (
    <section aria-busy={posts === null}>
      {posts === null
        ? showSkeleton && Array.from({ length: 3 }, (_, i) => <PostSkeleton key={i} />)
        : posts.map(renderPost)}
    </section>
  );
}
```

The `.sk` styles are in `web.md` (rule 02). With Suspense, put
`<PostSkeleton />` in the `fallback`.

## 03 Blurry preview: blurry on purpose

```jsx
import { useState } from 'react';

// preview: ~1 KB data URL sent with the post data (or decoded from a BlurHash)
export function BlurImage({ src, preview, alt, width, height }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <figure style={{ position: 'relative', overflow: 'hidden', margin: 0,
                     aspectRatio: `${width} / ${height}`, background: '#1e293b' }}>
      <img src={preview} alt="" aria-hidden
           style={{ position: 'absolute', inset: 0, width: '100%', height: '100%',
                    objectFit: 'cover', filter: 'blur(16px)', transform: 'scale(1.1)' }} />
      <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async"
           onLoad={() => setLoaded(true)}
           style={{ position: 'relative', display: 'block', width: '100%', height: '100%',
                    objectFit: 'cover', opacity: loaded ? 1 : 0, transition: 'opacity 250ms ease-out' }} />
    </figure>
  );
}
```

Next.js: `<Image placeholder="blur" blurDataURL={preview} />` does this for you.

## 04 Cheating progress bar: save the speed for the end

```jsx
import { useEffect, useRef, useState } from 'react';

// A) real progress known: shown = real^1.5 (slow start, fast finish)
export const cheat = (real) => Math.pow(Math.min(Math.max(real, 0), 1), 1.5);

// B) unknown duration: creep to 90% on an S-curve, finish in 300 ms when done
export function useFakeProgress(done, expected = 4000) {
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);
  useEffect(() => {
    let raf;
    const start = performance.now();
    if (!done) {
      const tick = (now) => {
        const t = (now - start) / expected;
        shownRef.current = Math.max(shownRef.current, 0.9 * (1 - Math.exp(-3 * t * t)));
        setShown(shownRef.current);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    } else {
      const from = shownRef.current;
      const finish = (now) => {
        const k = Math.min(1, (now - start) / 300);
        shownRef.current = from + (1 - from) * k;
        setShown(shownRef.current);
        if (k < 1) raf = requestAnimationFrame(finish);
      };
      raf = requestAnimationFrame(finish);
    }
    return () => cancelAnimationFrame(raf);
  }, [done, expected]);
  return shown;
}

export function ProgressBar({ value }) {               // value 0..1
  const pct = Math.round(value * 100);
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
         style={{ height: 8, borderRadius: 4, background: '#1e293b', overflow: 'hidden' }}>
      <div style={{ height: '100%', background: '#38bdf8', transformOrigin: 'left',
                    transform: `scaleX(${value})` }} />
    </div>
  );
}
// <ProgressBar value={useFakeProgress(installDone)} />  or  <ProgressBar value={cheat(bytes / total)} />
```

## 05 Early upload: done before you ask

```jsx
import { useEffect, useRef, useState } from 'react';

export function NewPost({ upload, post, discard }) {
  const pending = useRef(null);
  const controller = useRef(null);
  const posted = useRef(false);
  const [caption, setCaption] = useState('');
  const [status, setStatus] = useState('');

  const pick = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    controller.current?.abort();
    controller.current = new AbortController();
    setStatus('Uploading...');
    pending.current = upload(file, controller.current.signal);     // start now
    pending.current.then(() => setStatus('Uploaded while you typed'), () => setStatus(''));
  };

  const share = async () => {
    if (!pending.current) return;
    setStatus('Posting...');
    try {
      const { id } = await pending.current;                         // usually already done
      await post({ mediaId: id, caption });
      posted.current = true;
      setStatus('Posted');
    } catch {
      setStatus("Couldn't post. Try again.");
    }
  };

  useEffect(() => () => {                                           // left without sharing
    if (posted.current) return;
    controller.current?.abort();
    pending.current?.then(({ id }) => discard?.(id)).catch(() => {});
  }, []);

  return (
    <>
      <input type="file" accept="image/*" onChange={pick} />
      <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Write a caption..." />
      <button onClick={share} disabled={status === 'Posting...' || status === 'Posted'}>Share</button>
      <p role="status" aria-live="polite">{status}</p>
    </>
  );
}
```

Prefetching follows the same idea: start the request in `onPointerEnter` /
`onPointerDown` of a link, and reuse the promise when the screen opens.

## 06 Busy search: show the work

```jsx
import { useEffect, useState } from 'react';

// sources: [{ name }]; check(source) -> Promise<{ price } | null>
export function BusySearch({ sources, check, concurrency = 6 }) {
  const [done, setDone] = useState(0);
  const [best, setBest] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    let live = true, next = 0;
    setDone(0); setBest(null); setRecent([]);
    const worker = async () => {
      while (live && next < sources.length) {
        const src = sources[next++];
        let r = null;
        try { r = await check(src); } catch {}
        if (!live) return;
        setDone((d) => d + 1);                                     // real work, counted
        setRecent((list) => [src.name, ...list].slice(0, 5));
        if (r) setBest((b) => (!b || r.price < b.price ? r : b));  // best so far
      }
    };
    Promise.all(Array.from({ length: concurrency }, worker));
    return () => { live = false; };
  }, [sources, check, concurrency]);

  const finished = done === sources.length;
  return (
    <div aria-busy={!finished}>
      <p><strong>{done}</strong> sites {finished ? 'checked' : 'checking...'}</p>
      <ProgressBar value={done / sources.length} />{/* from rule 04 */}
      {best && <p>Best price: ${best.price}</p>}
      <ul>{recent.map((n, i) => <li key={`${n}-${i}`}>{n} ✓</li>)}</ul>
    </div>
  );
}
```
