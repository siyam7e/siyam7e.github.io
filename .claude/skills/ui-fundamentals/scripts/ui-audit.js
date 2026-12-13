/*
 * ui-audit.js - checks a rendered page against the ui-fundamentals rules.
 *
 * Use it in one of two ways:
 *   1. Browser: paste the whole file into the DevTools console. It prints a
 *      report and returns the result object.
 *   2. Playwright (Node):
 *        const src = fs.readFileSync('.claude/skills/ui-fundamentals/scripts/ui-audit.js', 'utf8');
 *        const report = await page.evaluate(src);
 *        console.log(JSON.stringify(report, null, 2));
 *
 * It only reads the page; it changes nothing. Findings are hints to review,
 * not proof of a bug (for example, a 2 px gap inside an icon is fine).
 */
(() => {
  const SCALE_STEP = 4;                       // spacing must be a multiple of 4 (8 preferred)
  const MIN_TARGET = 44;                      // px
  const VAGUE = /^(submit|ok|okay|yes|no|go|click here|here|continue|send|done)$/i;
  const MAX_ACCENT = 3;

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const text = (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 30);
    return `${el.tagName.toLowerCase()}${id}${cls}${text ? ` "${text}"` : ''}`;
  };
  const all = [...document.body.querySelectorAll('*')].filter(visible);

  // 1. Spacing: values off the 4-scale, and how many distinct values are used.
  const spacingProps = ['marginTop', 'marginBottom', 'marginLeft', 'marginRight',
    'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'rowGap', 'columnGap'];
  const used = new Map();
  const offScale = [];
  for (const el of all) {
    const cs = getComputedStyle(el);
    for (const p of spacingProps) {
      const v = parseFloat(cs[p]);
      if (!v || Number.isNaN(v) || v < 4) continue;           // ignore 0, auto, hairlines
      if (p.startsWith('margin') && el.matches('input[type="checkbox"], input[type="radio"]') && v <= 5) continue; // browser default
      if (p.startsWith('margin') && Math.abs(v - Math.round(v)) > 0.01) continue;   // fractional margins are almost always `auto` (centering, push-apart)
      const px = Math.round(v * 100) / 100;
      used.set(px, (used.get(px) || 0) + 1);
      if (px % SCALE_STEP !== 0 && offScale.length < 40) offScale.push(`${describe(el)} ${p}: ${px}px`);
    }
  }
  const spacing = {
    distinctValues: [...used.keys()].sort((a, b) => a - b),
    offScaleCount: [...used.entries()].filter(([v]) => v % SCALE_STEP !== 0).reduce((n, [, c]) => n + c, 0),
    offScaleExamples: offScale,
  };

  // 2. Tap targets smaller than 44 x 44 (a wrapping <label> or row counts as the target).
  const interactive = all.filter((el) => el.matches('a[href], button, [role="button"], [role="switch"], input:not([type="hidden"]), select, summary, [tabindex]:not([tabindex="-1"])'));
  const smallTargets = [];
  for (const el of interactive) {
    const target = el.closest('label') || el;
    const r = target.getBoundingClientRect();
    const before = getComputedStyle(el, '::before');
    const extended = before.content !== 'none' && before.position === 'absolute' && parseFloat(before.height) >= MIN_TARGET;
    const inlineLink = el.matches('a') && getComputedStyle(el).display === 'inline';   // links in running text are exempt
    if (!extended && !inlineLink && (r.width < MIN_TARGET - 0.5 || r.height < MIN_TARGET - 0.5)) {
      smallTargets.push(`${describe(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
  }

  // 3. Focus outlines removed in CSS without a :focus-visible replacement.
  const focusRemoved = [];
  let hasFocusVisible = false;
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules && !rule.selectorText) { walk(rule.cssRules); continue; }
      if (!rule.selectorText) continue;
      if (rule.selectorText.includes(':focus-visible')) hasFocusVisible = true;
      const o = rule.style && (rule.style.outline || rule.style.outlineStyle);
      if (rule.selectorText.includes(':focus') && !rule.selectorText.includes(':focus-visible') && /^(none|0(px)?)\b/.test(o || '')) {
        focusRemoved.push(rule.selectorText);
      }
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* cross-origin sheet */ } }

  // 4. Font sizes set in px in the author's CSS (they ignore the user's font setting).
  const pxFonts = [];
  const walkFonts = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules && !rule.selectorText) { walkFonts(rule.cssRules); continue; }
      const fs = rule.style && rule.style.fontSize;
      if (fs && /px$/.test(fs)) pxFonts.push(`${rule.selectorText} { font-size: ${fs} }`);
      if (rule.selectorText === 'html' && fs && !/^(100%|1rem|medium)$/.test(fs)) pxFonts.unshift(`html font-size is ${fs}: use 100%`);
    }
  };
  for (const sheet of document.styleSheets) { try { walkFonts(sheet.cssRules); } catch { /* cross-origin */ } }

  // 5. Vague button labels.
  const vagueLabels = all
    .filter((el) => el.matches('button, [role="button"], input[type="submit"], input[type="button"]'))
    .filter((el) => VAGUE.test((el.innerText || el.value || el.getAttribute('aria-label') || '').trim()))
    .map(describe);

  // 6. Primary buttons per view (filled with the accent) and accent-colored elements.
  const rootCs = getComputedStyle(document.documentElement);
  const toRgb = (c) => { const d = document.createElement('span'); d.style.color = c; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; };
  const primaryVar = rootCs.getPropertyValue('--primary').trim();
  const accent = primaryVar ? toRgb(primaryVar) : null;
  const accentElements = accent ? all.filter((el) => {
    const cs = getComputedStyle(el);
    const own = cs.backgroundColor === accent || (cs.color === accent && el.children.length === 0 && el.innerText?.trim());
    const parentSame = el.parentElement && getComputedStyle(el.parentElement).backgroundColor === accent;
    return own && !parentSame;
  }).map(describe) : [];
  const filledButtons = accent ? all.filter((el) => el.matches('button, [role="button"], a') && getComputedStyle(el).backgroundColor === accent).map(describe) : [];

  // 7. Status badges: small, icon + text, not a solid fill.
  const badgeIssues = [];
  for (const el of all.filter((e) => /\b(badge|chip|pill|status|tag)\b/i.test(typeof e.className === 'string' ? e.className : ''))) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const bg = cs.backgroundColor.match(/[\d.]+/g)?.map(Number) || [];
    const alpha = bg.length === 4 ? bg[3] : (cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? 0 : 1);
    if (r.height > 26) badgeIssues.push(`${describe(el)} is ${Math.round(r.height)} px tall (aim for 22)`);
    if (alpha > 0.35) badgeIssues.push(`${describe(el)} has a solid fill (tint it at ~12%)`);
    if (!el.querySelector('svg, img, [class*="icon"]')) badgeIssues.push(`${describe(el)} has no icon (color alone)`);
  }

  // 8. Switches inside a form that also has a submit/save button.
  const mixedForms = [...document.querySelectorAll('form')].filter((f) =>
    f.querySelector('[role="switch"]') && f.querySelector('button[type="submit"], button:not([type]), input[type="submit"]')).map(describe);

  const report = {
    spacing,
    smallTargets,
    focusOutlineRemoved: focusRemoved,
    hasFocusVisibleStyles: hasFocusVisible,
    pxFontSizes: pxFonts.slice(0, 30),
    vagueButtonLabels: vagueLabels,
    accent: accent ? { value: primaryVar, elements: accentElements.length, list: accentElements.slice(0, 20), overLimit: accentElements.length > MAX_ACCENT } : 'no --primary variable found',
    primaryButtons: filledButtons,
    badgeIssues,
    switchesInSaveForms: mixedForms,
  };

  const lines = [
    `Spacing: ${spacing.distinctValues.length} distinct values [${spacing.distinctValues.join(', ')}], ${spacing.offScaleCount} off the ${SCALE_STEP}px scale`,
    `Tap targets under ${MIN_TARGET}px: ${smallTargets.length}`,
    `Focus outline removed: ${focusRemoved.length} rule(s); :focus-visible styles present: ${hasFocusVisible}`,
    `px font sizes: ${pxFonts.length}`,
    `Vague button labels: ${vagueLabels.length}`,
    typeof report.accent === 'object' ? `Accent elements: ${report.accent.elements} (max ${MAX_ACCENT}); filled primary buttons: ${filledButtons.length}` : 'Accent: no --primary token',
    `Badge issues: ${badgeIssues.length}`,
    `Forms mixing switches with a Save button: ${mixedForms.length}`,
  ];
  if (typeof console !== 'undefined') { console.log('[ui-audit]\n' + lines.join('\n')); }
  report.summary = lines;
  return report;
})();
