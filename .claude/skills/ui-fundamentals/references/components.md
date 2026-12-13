# Buttons, status badges, selection controls

Uses the tokens from `color-and-tokens.md`. Contents: Buttons · Status
badges · Selection controls · Success states · React · SwiftUI · Compose

---

## Buttons: six rules

```html
<div class="actions">
  <button class="btn btn-primary" id="create">Create workspace</button>   <!-- 2. say the action, 3. one primary -->
  <button class="btn btn-text">Cancel</button>
</div>
<p class="btn-hint" id="create-hint" hidden>Name your workspace first</p>   <!-- 6. disabled says why -->
```

```css
.btn {
  position: relative;
  display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
  min-height: 2.25rem;                                   /* 36 px visual */
  padding: var(--space-2) var(--space-4);            /* 8 / 16, on the scale */
  border-radius: var(--radius-inner);
  border: 1px solid transparent;                         /* border: the edge */
  font: inherit; font-weight: 600; font-size: var(--text-md); line-height: 1.5;
  text-decoration: none;                                 /* <a class="btn"> looks the same as <button> */
  box-sizing: border-box;
  cursor: pointer;
}
.btn::before {                                           /* 1. 44 px tap area, even when the button looks smaller */
  content: ''; position: absolute; inset: 50% 50%;
  width: max(100%, 44px); height: max(100%, 44px); translate: -50% -50%;
}
.btn-primary { background: var(--primary); color: var(--on-primary); box-shadow: var(--shadow-sm); }   /* fill + shadow */
.btn-secondary { background: var(--surface-2); color: var(--text); border-color: var(--border); }
.btn-text { background: transparent; color: var(--muted); }
.btn:hover { filter: brightness(1.08); }
.btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }   /* 5. focus always visible */
.btn[aria-disabled="true"] { opacity: 0.5; cursor: not-allowed; }
.btn[aria-busy="true"] { color: transparent; pointer-events: none; }             /* 4. loading keeps its width */
.btn[aria-busy="true"]::after {
  content: ''; position: absolute; width: 1.1em; height: 1.1em; border-radius: 50%;
  border: 2px solid var(--on-primary); border-right-color: transparent;
  animation: btn-spin 0.8s linear infinite;
}
@keyframes btn-spin { to { rotate: 1turn; } }
.btn-hint { color: var(--muted); font-size: var(--text-sm); margin: var(--space-2) 0 0; }
```

```js
// 4. Loading keeps its width and blocks repeat clicks (one request, not two).
async function runButton(btn, action) {
  if (btn.getAttribute('aria-busy') === 'true') return;
  btn.style.width = `${btn.offsetWidth}px`;              // lock the width
  btn.setAttribute('aria-busy', 'true');
  try { await action(); }
  finally { btn.removeAttribute('aria-busy'); btn.style.width = ''; }
}

// 6. Disabled says why: keep it focusable (aria-disabled, not disabled) and explain.
function requireField(btn, input, hintEl, message) {
  const update = () => {
    const ok = input.value.trim().length > 0;
    btn.setAttribute('aria-disabled', String(!ok));
    hintEl.hidden = ok;
    hintEl.textContent = message;
    btn.setAttribute('aria-describedby', hintEl.id);
  };
  input.addEventListener('input', update);
  btn.addEventListener('click', (e) => {
    if (btn.getAttribute('aria-disabled') === 'true') { e.stopImmediatePropagation(); input.focus(); }
  }, true);
  update();
}
```

Label check, rule 2: replace "Submit", "OK", "Yes", "Continue" (when the
next step is known), "Click here" with the action: "Create workspace",
"Save changes", "Delete 3 files", "Pay $24".

---

## Status badges: five fixes

```html
<span class="badge" data-status="success"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>Paid</span>
<span class="badge" data-status="warning"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Pending</span>
<span class="badge" data-status="danger"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>Failed</span>
<span class="badge" data-status="neutral"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>Draft</span>
```

```css
.badge {
  --c: var(--neutral);                                       /* 1. four meanings */
  display: inline-flex; align-items: center; gap: 4px;
  height: 22px; padding: 0 8px; border-radius: var(--radius-pill);    /* 5. keep it small: 22 px */
  font-size: 0.75rem; font-weight: 600; line-height: 1;                /*    12 px text (rem) */
  color: color-mix(in oklch, var(--c) 75%, white);                     /* 2. same hue, lighter text */
  background: color-mix(in srgb, var(--c) 12%, transparent);           /* 2. tint at 12%, no solid fill */
  white-space: nowrap;
}
.badge svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2.5;
             stroke-linecap: round; stroke-linejoin: round; }          /* 3. icon, not color alone */
.badge[data-status="success"] { --c: var(--success); }
.badge[data-status="warning"] { --c: var(--warning); }
.badge[data-status="danger"]  { --c: var(--danger); }
.badge[data-status="neutral"] { --c: var(--neutral); }
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) .badge { color: color-mix(in oklch, var(--c) 70%, black); }
}
:root[data-theme="light"] .badge { color: color-mix(in oklch, var(--c) 70%, black); }

/* 5. the name leads: the row's main text is louder than the badge */
.invoice-row .name { font-size: 0.875rem; font-weight: 600; }          /* 14 px */
```

```js
// Map every status your data has onto the four meanings (1) with a state label (4).
const STATUS = {
  paid:     { tone: 'success', label: 'Paid',     icon: 'check' },
  active:   { tone: 'success', label: 'Active',   icon: 'check' },
  pending:  { tone: 'warning', label: 'Pending',  icon: 'clock' },
  failed:   { tone: 'danger',  label: 'Failed',   icon: 'x' },
  draft:    { tone: 'neutral', label: 'Draft',    icon: null },
  review:   { tone: 'neutral', label: 'In review', icon: null },   // not a fifth color
  archived: { tone: 'neutral', label: 'Archived', icon: null },
};
```

Rule 4 in practice: a failed payment row shows the badge "Failed" and, next
to it, a real button "Retry". The badge never says "Retry" or "Pay".

---

## Selection controls

### Which one

```js
// "When does it apply, and how many options?"
function pickControl({ appliesImmediately, options, multiple, parentOfGroup }) {
  if (parentOfGroup) return 'tri-state checkbox';
  if (options === 1 || options === undefined) return appliesImmediately ? 'switch' : 'checkbox';
  if (multiple) return 'checkboxes';
  if (options <= 4 && appliesImmediately) return 'segmented control';
  if (options <= 5) return 'radio buttons';
  return 'dropdown';
}
```

### Switch acts now, checkbox waits for Save

```html
<!-- applies immediately: switch, no Save button -->
<label class="row">
  <span><strong>Mute all notifications</strong><small>All channels and DMs</small></span>
  <input type="checkbox" role="switch" class="switch" checked>
</label>

<!-- part of a form: checkboxes, applied by Save -->
<form>
  <label class="row"><span>Email digest</span><input type="checkbox" checked></label>
  <label class="row"><span>Weekly summary</span><input type="checkbox"></label>
  <button class="btn btn-primary">Save changes</button>
</form>
```

Never put switches inside a form that also has a Save button: users can't
tell which settings are already live.

### The row is the target (≥ 44 px)

```css
.row {
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-4);
  min-height: 44px; padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-inner); cursor: pointer;          /* the whole row toggles */
}
.row:hover { background: var(--surface-2); }
.row:has(:focus-visible) { outline: 2px solid var(--primary); outline-offset: 2px; }
.row small { display: block; color: var(--muted); font-size: var(--text-sm); }
.row input { margin: 0; }                                      /* drop the browser's 3-5 px default margins */
.row input[type="checkbox"]:not([role="switch"]), .row input[type="radio"] { width: 18px; height: 18px; accent-color: var(--primary); }
/* text inputs and selects are targets too */
input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), select, textarea { min-height: 44px; }

.switch { appearance: none; width: 40px; height: 24px; border-radius: 999px; background: var(--border);
          position: relative; transition: background-color 200ms; flex: none; margin: 0; }
.switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%;
                 background: #fff; transition: translate 200ms; }
.switch:checked { background: var(--primary); }
.switch:checked::after { translate: 16px; }
```

### Radios up to five, dropdown above

```html
<fieldset class="choice">
  <legend>Digest frequency</legend>
  <label class="row"><span>Daily</span><input type="radio" name="freq" value="daily"></label>
  <label class="row"><span>Weekly</span><input type="radio" name="freq" value="weekly" checked></label>
  <label class="row"><span>Monthly</span><input type="radio" name="freq" value="monthly"></label>
</fieldset>

<!-- 9 options: a select -->
<label>Digest frequency
  <select><option>Off</option><option>Daily</option><option>Every 2 days</option><option>Twice a week</option>
          <option selected>Weekly</option><option>Every 2 weeks</option><option>Monthly</option>
          <option>Quarterly</option><option>Weekdays only</option></select>
</label>
```

### Segmented control (2-4 options, always visible)

```html
<div class="segmented" role="radiogroup" aria-label="Range">
  <label><input type="radio" name="range" value="day"><span>Daily</span></label>
  <label><input type="radio" name="range" value="week" checked><span>Weekly</span></label>
  <label><input type="radio" name="range" value="month"><span>Monthly</span></label>
</div>
```

```css
.segmented { display: inline-flex; padding: 4px; gap: 4px; border-radius: var(--radius-inner); background: var(--surface-2); }
.segmented input { position: absolute; opacity: 0; pointer-events: none; }
.segmented span { display: block; min-height: 36px; padding: 0.5rem var(--space-4); border-radius: 6px;
                  color: var(--muted); cursor: pointer; }
.segmented input:checked + span { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.segmented input:focus-visible + span { outline: 2px solid var(--primary); outline-offset: 1px; }
```

Built from radio inputs, so arrow keys and screen readers work for free.

### Three states, not two

```html
<fieldset class="tri">
  <label class="row"><span><strong>Notify me about</strong></span><input type="checkbox" class="parent"></label>
  <label class="row"><span>Mentions</span><input type="checkbox" class="child" checked></label>
  <label class="row"><span>Replies</span><input type="checkbox" class="child"></label>
  <label class="row"><span>Reactions</span><input type="checkbox" class="child"></label>
</fieldset>
```

```js
function triState(group) {
  const parent = group.querySelector('.parent');
  const children = [...group.querySelectorAll('.child')];
  const sync = () => {
    const on = children.filter((c) => c.checked).length;
    parent.checked = on === children.length;                   // checked
    parent.indeterminate = on > 0 && on < children.length;     // mixed: JS only, no HTML attribute
  };
  parent.addEventListener('change', () => { children.forEach((c) => (c.checked = parent.checked)); sync(); });
  children.forEach((c) => c.addEventListener('change', sync));
  sync();
}
```

---

## Success states

### Say what happened + next action + open loop

```html
<section class="done" role="status" aria-labelledby="done-title">
  <div class="done-head">
    <svg class="done-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>
    <div>
      <h2 id="done-title">Invoice sent to Northwind Labs</h2>                    <!-- what + who -->
      <p class="done-meta">€2,400.00 · INV-2051 · ap@northwind.example · just now</p>   <!-- details + when -->
    </div>
  </div>
  <div class="done-actions">
    <a class="btn btn-primary" href="/invoices/2051">View invoice</a>       <!-- one primary next step -->
    <button class="btn btn-secondary">Send another</button>
    <a class="btn btn-text" href="/invoices">← Back to invoices</a>        <!-- one way back -->
  </div>
  <div class="loop">                                                       <!-- one open loop -->
    <ol class="loop-steps" aria-label="Invoice status">
      <li class="is-done">Sent</li><li>Opened</li><li>Paid</li>
    </ol>
    <label class="row loop-notify"><span>Notify me when paid</span><input type="checkbox" role="switch" class="switch"></label>
  </div>
</section>
```

```css
.done { display: grid; gap: var(--space-6); padding: var(--space-6); border-radius: var(--radius-outer);
        background: var(--surface); box-shadow: var(--shadow-sm); }
.done-head { display: flex; gap: var(--space-4); align-items: flex-start; }
.done-icon { flex: none; width: 32px; height: 32px; padding: 8px; border-radius: 50%; box-sizing: border-box;
             background: color-mix(in srgb, var(--success) 15%, transparent); fill: none; stroke: var(--success);
             stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.done h2 { margin: 0; font-size: var(--text-lg); }
.done-meta { margin: var(--space-1) 0 0; color: var(--muted); font-size: var(--text-sm); }
.done-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
.done-actions .btn-text { margin-left: auto; }
.loop { display: grid; gap: var(--space-2); padding-top: var(--space-4); border-top: 1px solid var(--border); }
.loop-steps { display: flex; gap: var(--space-4); list-style: none; padding: 0; margin: 0; color: var(--muted); font-size: var(--text-sm); }
.loop-steps li::before { content: '○ '; }
.loop-steps li.is-done { color: var(--text); }
.loop-steps li.is-done::before { content: '✓ '; color: var(--success); }
```

### Dismissal follows stakes: toast with Undo for reversible changes

```html
<div class="toast-region" role="status" aria-live="polite"></div>
```

```css
.toast-region { position: fixed; left: 50%; bottom: var(--space-6); translate: -50% 0; display: grid; gap: var(--space-2); }
.toast { display: flex; align-items: center; gap: var(--space-4); padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
         border-radius: var(--radius-inner); background: var(--surface-2); color: var(--text); box-shadow: var(--shadow-lg); }
.toast .btn { min-height: 2rem; padding: var(--space-1) var(--space-2); }
```

```js
// Reversible change: apply it, show a toast with Undo, dismiss after `ms`.
function toastWithUndo(region, message, undo, { ms = 5000 } = {}) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span></span><button class="btn btn-text">Undo</button>`;
  t.firstElementChild.textContent = message;               // e.g. "Notification settings saved"
  region.append(t);
  const close = () => { clearTimeout(timer); t.remove(); };
  const timer = setTimeout(close, ms);
  t.querySelector('button').addEventListener('click', async () => { close(); await undo(); });
  t.addEventListener('pointerenter', () => clearTimeout(timer));   // don't vanish while being read
  return close;
}

// Stakes decide the pattern.
function confirmSuccess(kind, ctx) {
  if (kind === 'money' || kind === 'contract') return location.assign(ctx.receiptUrl);   // full receipt page
  return toastWithUndo(ctx.region, ctx.message, ctx.undo);                                // reversible: toast
}
```

The receipt page for money shows: what was paid, to whom, amount, method
(Visa •• 4242), date, a reference number, "Download PDF", and "Receipt
emailed to …". It stays until the user leaves; it never auto-dismisses.

### Celebrate the rare win

```js
// Confetti only for milestones, and each milestone only once per user.
const MILESTONES = { firstInvoicePaid: 'First invoice paid' };
async function maybeCelebrate(key, { alreadyCelebrated, markCelebrated, celebrate }) {
  if (!(key in MILESTONES)) return false;                 // routine success: stay quiet
  if (await alreadyCelebrated(key)) return false;         // store this on the server, not only in localStorage
  await markCelebrated(key);
  celebrate(MILESTONES[key]);                             // e.g. premium-motion rule 48 confetti, once
  return true;
}
```

---

## React

```jsx
// Button: action label, loading keeps width, disabled says why
export function ActionButton({ children, onAction, missing, variant = 'primary' }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const [width, setWidth] = useState();
  const click = async () => {
    if (missing || busy) return;
    setWidth(ref.current.offsetWidth); setBusy(true);
    try { await onAction(); } finally { setBusy(false); setWidth(undefined); }
  };
  return (
    <>
      <button ref={ref} className={`btn btn-${variant}`} onClick={click} style={{ width }}
              aria-busy={busy} aria-disabled={!!missing} aria-describedby={missing ? 'btn-why' : undefined}>
        {children}
      </button>
      {missing && <p id="btn-why" className="btn-hint">{missing}</p>}
    </>
  );
}

// Badge
const TONES = { paid: ['success', 'Paid'], pending: ['warning', 'Pending'], failed: ['danger', 'Failed'], draft: ['neutral', 'Draft'] };
export const Badge = ({ status }) => {
  const [tone, label] = TONES[status] ?? ['neutral', status];
  return <span className="badge" data-status={tone}><StatusIcon tone={tone} />{label}</span>;
};

// Tri-state parent checkbox
export function ParentCheckbox({ checkedCount, total, onChange }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.indeterminate = checkedCount > 0 && checkedCount < total; }, [checkedCount, total]);
  return <input ref={ref} type="checkbox" checked={checkedCount === total} onChange={(e) => onChange(e.target.checked)} />;
}
```

(`import { useState, useRef, useEffect } from 'react'`; `StatusIcon` renders
the check / clock / x SVGs from the HTML above.)

## SwiftUI

```swift
// Buttons: .frame(minHeight: 44) on the label, one .borderedProminent per view, others .bordered / .borderless
Button("Create workspace") { Task { busy = true; await create(); busy = false } }
    .buttonStyle(.borderedProminent)
    .overlay { if busy { ProgressView() } }            // same width: the label stays, just hidden
    .foregroundStyle(busy ? .clear : .white)
    .disabled(name.isEmpty || busy)
if name.isEmpty { Text("Name your workspace first").font(.footnote).foregroundStyle(.secondary) }

// Status badge
Label(status.label, systemImage: status.icon)        // "checkmark", "clock", "xmark"
    .font(.system(size: 12, weight: .semibold))
    .padding(.horizontal, 8).frame(height: 22)
    .foregroundStyle(status.color)
    .background(status.color.opacity(0.12), in: Capsule())

// Selection: Toggle = acts now; in a Form with a Save button use checkboxes (macOS) or a selection list;
// Picker(.inline) for <= 5, Picker(.menu) for > 5, Picker(.segmented) for 2-4.
// The row is the target: Toggle and Picker rows in a List/Form are already full-row targets.
```

## Jetpack Compose

```kotlin
// Button: 48 dp min touch target is applied by Material automatically (minimumInteractiveComponentSize)
Button(onClick = { scope.launch { busy = true; create(); busy = false } }, enabled = name.isNotBlank() && !busy) {
    Box(contentAlignment = Alignment.Center) {
        Text("Create workspace", Modifier.alpha(if (busy) 0f else 1f))       // keeps the width
        if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
    }
}
if (name.isBlank()) Text("Name your workspace first", style = MaterialTheme.typography.bodySmall)

// Status badge
Row(Modifier.height(22.dp).background(tone.copy(alpha = 0.12f), CircleShape).padding(horizontal = 8.dp),
    verticalAlignment = Alignment.CenterVertically) {
    Icon(icon, null, Modifier.size(12.dp), tint = tone); Spacer(Modifier.width(4.dp))
    Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = tone)
}

// The row is the target
Row(Modifier.fillMaxWidth().heightIn(min = 48.dp)
    .toggleable(value = checked, role = Role.Checkbox, onValueChange = { checked = it })
    .padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
    Text("Email digest", Modifier.weight(1f)); Checkbox(checked, onCheckedChange = null)
}
// Tri-state: TriStateCheckbox(state = ToggleableState.Indeterminate, onClick = ...)
// Segmented: SingleChoiceSegmentedButtonRow { SegmentedButton(...) } for 2-4 options
```

### Success states (native)

```swift
// SwiftUI: specific title + next action + way back
VStack(alignment: .leading, spacing: 16) {
    Label("Invoice sent to Northwind Labs", systemImage: "checkmark.circle.fill").font(.title3)
    Text("€2,400.00 · INV-2051 · just now").foregroundStyle(.secondary)
    HStack { Button("View invoice") { open() }.buttonStyle(.borderedProminent); Button("Send another") { new() } }
    Toggle("Notify me when paid", isOn: $notify)
}
```

```kotlin
// Compose: reversible change -> Snackbar with Undo
scope.launch {
    val r = snackbarHostState.showSnackbar("Notification settings saved", actionLabel = "Undo", duration = SnackbarDuration.Short)
    if (r == SnackbarResult.ActionPerformed) undo()
}
```
