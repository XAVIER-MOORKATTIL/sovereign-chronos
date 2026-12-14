/**
 * SOVEREIGN-CHRONOS — G.S.R. 761(E) live IST badge (zero-dependency).
 *
 * One-line embed (Indian government portals, fintech sites, news pages):
 *   <script src="https://sovereign-chronos.vercel.app/widget.js" data-theme="light"></script>
 *
 * Optional attributes on the <script> tag:
 *   data-theme="light" | "dark" | "auto"   (default "auto")
 *   data-target="#header-clock"            (render into this element instead)
 *   data-endpoint="https://…/api/audit/gsr-761"
 *   data-refresh="60"                      (re-sync interval, seconds, 15–300)
 *
 * Sync: NTP-style midpoint against GET /api/audit/gsr-761 (`utcIso`), so the
 * badge shows verified UTC(NPLI) IST (UTC + 05:30:00) even when the visitor's
 * device clock has drifted. The drift (device − verified) is shown in ms.
 * Falls back to the device clock (marked "unsynced") if the API is unreachable.
 * Display format is strictly DD-MM-YYYY-HH:MM:SS IST per G.S.R. 761(E).
 */
(function () {
  'use strict';
  var script = document.currentScript;
  if (script && script.getAttribute('data-sc-mounted')) return;
  if (script) script.setAttribute('data-sc-mounted', '1');

  var ABOUT_URL = 'https://sovereign-chronos.vercel.app/about';
  var DEFAULT_ORIGIN = 'https://sovereign-chronos.vercel.app';
  var IST_OFFSET_MS = 19800000; // +05:30:00 exactly
  function attr(name, fallback) {
    var v = script && script.getAttribute ? script.getAttribute('data-' + name) : null;
    return v && v.trim() ? v.trim() : fallback;
  }
  var theme = attr('theme', 'auto').toLowerCase();
  if (theme !== 'light' && theme !== 'dark' && theme !== 'auto') theme = 'auto';

  var origin = DEFAULT_ORIGIN;
  try {
    if (script && script.src) origin = new URL(script.src).origin;
  } catch (e) { /* keep default */ }
  var endpoint = attr('endpoint', origin + '/api/audit/gsr-761');
  var refreshSec = parseInt(attr('refresh', '60'), 10);
  if (!isFinite(refreshSec)) refreshSec = 60;
  refreshSec = Math.min(300, Math.max(15, refreshSec));

  var pad = function (n, w) { return String(n).padStart(w || 2, '0'); };
  function formatIST(ms) {
    var d = new Date(ms + IST_OFFSET_MS);
    return (
      pad(d.getUTCDate()) + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCFullYear(), 4) +
      '-' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds())
    );
  }
  function isoIST(ms) {
    var d = new Date(ms + IST_OFFSET_MS);
    return (
      pad(d.getUTCFullYear(), 4) + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
      'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + '+05:30'
    );
  }
  function parseServerMs(json) {
    var ms = Date.parse(json.utcIso || json.generatedAtUtc || '');
    if (isFinite(ms)) return ms;
    // Fallback: parse gazetted DD-MM-YYYY-HH:MM:SS in ist.dateTime (IST → UTC epoch).
    var m = /^(\d{2})-(\d{2})-(\d{4})-(\d{2}):(\d{2}):(\d{2})$/.exec((json.ist && json.ist.dateTime) || '');
    if (!m) return NaN;
    return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]) - IST_OFFSET_MS;
  }
  function fmtDrift(ms) {
    var r = Math.round(ms);
    return (r > 0 ? '+' : '') + r + ' ms';
  }

  var THEMES = {
    light: { bg: '#ffffff', border: '#cbd5e1', title: '#0f172a', clock: '#0f172a', sub: '#475569', accent: '#047857', warn: '#b45309', dot: '#16a34a', chip: '#f1f5f9', chipText: '#334155', link: '#0369a1' },
    dark: { bg: '#0f172a', border: '#334155', title: '#e2e8f0', clock: '#f8fafc', sub: '#94a3b8', accent: '#34d399', warn: '#fbbf24', dot: '#34d399', chip: '#1e293b', chipText: '#e2e8f0', link: '#7dd3fc' }
  };
  function resolveTheme() {
    if (theme === 'light' || theme === 'dark') return theme;
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }

  function buildBadge() {
    var t = THEMES[resolveTheme()];
    var root = document.createElement('div');
    root.setAttribute('role', 'timer');
    root.setAttribute('aria-label', 'Indian Standard Time, traceable to CSIR-NPL UTC(NPLI), per G.S.R. 761(E)');
    root.style.cssText = [
      'display:inline-flex', 'align-items:center', 'gap:10px', 'box-sizing:border-box',
      'background:' + t.bg, 'border:1px solid ' + t.border, 'border-radius:10px',
      'padding:8px 12px', 'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
      'line-height:1.25', 'max-width:100%'
    ].join(';');

    var dot = document.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'width:8px;height:8px;border-radius:9999px;flex:0 0 auto;background:' + t.dot;

    var main = document.createElement('span');
    main.style.cssText = 'display:flex;flex-direction:column;gap:1px;min-width:0';

    var title = document.createElement('span');
    title.textContent = 'IST \u00B7 UTC(NPLI) +05:30 \u00B7 G.S.R. 761(E)';
    title.style.cssText = 'font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:' + t.sub + ';white-space:nowrap';

    var clock = document.createElement('span');
    clock.setAttribute('aria-live', 'off');
    clock.style.cssText = 'font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;color:' + t.clock + ';white-space:nowrap';
    clock.textContent = formatIST(Date.now()) + ' IST';

    var meta = document.createElement('span');
    meta.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap';

    var chip = document.createElement('span');
    chip.setAttribute('data-sc-drift', '');
    chip.style.cssText = 'font-size:10px;font-variant-numeric:tabular-nums;background:' + t.chip + ';color:' + t.chipText + ';border-radius:9999px;padding:1px 7px;white-space:nowrap';
    chip.textContent = 'syncing\u2026';

    var link = document.createElement('a');
    link.href = ABOUT_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = 'Verified against CSIR-NPL UTC(NPLI) \u00B7 Legal Metrology (IST) Rules, 2026 \u00B7 sovereign-chronos.vercel.app/about';
    link.setAttribute('aria-label', 'About this clock: G.S.R. 761(E) IST traceability (opens in a new tab)');
    link.textContent = 'About';
    link.style.cssText = 'font-size:10px;color:' + t.link + ';text-decoration:underline;text-underline-offset:2px;white-space:nowrap';

    meta.appendChild(chip); meta.appendChild(link);
    main.appendChild(title); main.appendChild(clock); main.appendChild(meta);
    root.appendChild(dot); root.appendChild(main);
    return { root: root, clock: clock, chip: chip, dot: dot, theme: t };
  }

  function mount() {
    var targetSel = attr('target', '');
    var target = targetSel ? document.querySelector(targetSel) : null;
    var ui = buildBadge();
    if (target) target.appendChild(ui.root);
    else if (script && script.parentNode) script.parentNode.insertBefore(ui.root, script.nextSibling);
    else document.body.appendChild(ui.root);
    return ui;
  }

  var offsetMs = 0; // verified = device + offsetMs
  var driftMs = null; // device - verified, shown in the chip
  var synced = false;
  var ui = null, tickTimer = null, syncTimer = null, lastText = '';

  function render() {
    if (!ui) return;
    var verified = Date.now() + offsetMs;
    var text = formatIST(verified) + ' IST';
    if (text !== lastText) {
      lastText = text;
      ui.clock.textContent = text;
      ui.root.setAttribute('datetime', isoIST(verified));
    }
    if (driftMs === null) {
      ui.chip.textContent = 'syncing\u2026';
      ui.chip.style.color = ui.theme.chipText;
    } else if (!synced) {
      ui.chip.textContent = 'unsynced (device clock)';
      ui.chip.style.color = ui.theme.warn;
    } else {
      ui.chip.textContent = 'drift ' + fmtDrift(driftMs);
      ui.chip.style.color = Math.abs(driftMs) > 1000 ? ui.theme.warn : ui.theme.accent;
    }
    ui.dot.style.background = synced ? ui.theme.dot : ui.theme.warn;
  }

  function sync() {
    var t0 = Date.now();
    var url = endpoint + (endpoint.indexOf('?') === -1 ? '?' : '&') + '_=' + t0;
    fetch(url, { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (json) {
        var t1 = Date.now();
        var serverMs = parseServerMs(json);
        if (!isFinite(serverMs)) throw new Error('no server time');
        // NTP-style midpoint: subtract half the round trip.
        var verifiedAtReceipt = serverMs + (t1 - t0) / 2;
        offsetMs = verifiedAtReceipt - t1;
        driftMs = -offsetMs;
        synced = true;
        render();
      })
      .catch(function () {
        if (!synced) { offsetMs = 0; driftMs = null; }
        synced = false;
        render();
      });
  }

  function start() {
    if (ui) return;
    ui = mount();
    render();
    sync();
    // Align the 1s tick to the next verified second boundary.
    var delay = 1000 - ((Date.now() + offsetMs) % 1000);
    tickTimer = setInterval(render, 1000);
    if (delay > 0 && delay < 1000) setTimeout(render, delay);
    syncTimer = setInterval(sync, refreshSec * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { sync(); render(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  window.SovereignChronosWidget = {
    refresh: function () { sync(); },
    destroy: function () {
      if (tickTimer) clearInterval(tickTimer);
      if (syncTimer) clearInterval(syncTimer);
      if (ui && ui.root.parentNode) ui.root.parentNode.removeChild(ui.root);
      ui = null;
    }
  };
})();

