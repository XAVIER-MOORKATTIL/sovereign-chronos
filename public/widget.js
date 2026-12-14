/**
 * SOVEREIGN-CHRONOS G.S.R. 761(E) live IST badge (zero-dependency).
 * 1) Placeholder: <div data-sc-widget data-theme="light"></div> (+ load script once)
 * 2) Legacy: <script src=".../widget.js" data-theme="light"></script>
 * 3) Programmatic: SovereignChronosWidget.mount(elOrSelector,{theme:'dark'})
 * Each badge is independent; data-sc-mounted marks its own container only.
 * Sync: NTP-style midpoint vs GET /api/audit/gsr-761. Format DD-MM-YYYY-HH:MM:SS IST.
 */
(function () {
  'use strict';
  var bootScript = document.currentScript;
  var ABOUT_URL = 'https://sovereign-chronos.vercel.app/about';
  var DEFAULT_ORIGIN = 'https://sovereign-chronos.vercel.app';
  var IST_OFFSET_MS = 19800000;
  var instances = [];
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }
  function formatIST(ms) {
    var d = new Date(ms + IST_OFFSET_MS);
    return pad(d.getUTCDate()) + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCFullYear(), 4) +
      '-' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
  }
  function isoIST(ms) {
    var d = new Date(ms + IST_OFFSET_MS);
    return pad(d.getUTCFullYear(), 4) + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
      'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + '+05:30';
  }
  function parseServerMs(json) {
    var ms = Date.parse(json.utcIso || json.generatedAtUtc || '');
    if (isFinite(ms)) return ms;
    var p = /^(\d{2})-(\d{2})-(\d{4})-(\d{2}):(\d{2}):(\d{2})$/.exec((json.ist && json.ist.dateTime) || '');
    if (!p) return NaN;
    return Date.UTC(+p[3], +p[2] - 1, +p[1], +p[4], +p[5], +p[6]) - IST_OFFSET_MS;
  }
  function fmtDrift(ms) { var r = Math.round(ms); return (r > 0 ? '+' : '') + r + ' ms'; }
  function normalizeTheme(v) {
    v = String(v == null ? 'auto' : v).toLowerCase();
    return (v === 'light' || v === 'dark' || v === 'auto') ? v : 'auto';
  }
  function resolveTheme(name) {
    if (name === 'light' || name === 'dark') return name;
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }
  function getOrigin(script) {
    try { if (script && script.src) return new URL(script.src).origin; } catch (e) {}
    return DEFAULT_ORIGIN;
  }
  function clampRefresh(v) {
    var n = parseInt(v, 10);
    if (!isFinite(n)) n = 60;
    return Math.min(300, Math.max(15, n));
  }
  var THEMES = {
    light: { bg: '#ffffff', border: '#cbd5e1', clock: '#0f172a', sub: '#475569', accent: '#047857', warn: '#b45309', dot: '#16a34a', chip: '#f1f5f9', chipText: '#334155', link: '#0369a1' },
    dark: { bg: '#0f172a', border: '#334155', clock: '#f8fafc', sub: '#94a3b8', accent: '#34d399', warn: '#fbbf24', dot: '#34d399', chip: '#1e293b', chipText: '#e2e8f0', link: '#7dd3fc' }
  };
  function buildBadge(themeName) {
    var t = THEMES[resolveTheme(themeName)];
    var root = document.createElement('div');
    root.setAttribute('role', 'timer');
    root.setAttribute('aria-label', 'Indian Standard Time, traceable to CSIR-NPL UTC(NPLI), per G.S.R. 761(E)');
    root.style.cssText = 'display:inline-flex;align-items:center;gap:10px;box-sizing:border-box;background:' + t.bg +
      ';border:1px solid ' + t.border + ';border-radius:10px;padding:8px 12px;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.25;max-width:100%';
    var dot = document.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'width:8px;height:8px;border-radius:9999px;flex:0 0 auto;background:' + t.warn;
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
    link.href = ABOUT_URL; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.title = 'Verified against CSIR-NPL UTC(NPLI) \u00B7 Legal Metrology (IST) Rules, 2026 \u00B7 sovereign-chronos.vercel.app/about';
    link.setAttribute('aria-label', 'About this clock: G.S.R. 761(E) IST traceability (opens in a new tab)');
    link.textContent = 'About';
    link.style.cssText = 'font-size:10px;color:' + t.link + ';text-decoration:underline;text-underline-offset:2px;white-space:nowrap';
    meta.appendChild(chip); meta.appendChild(link);
    main.appendChild(title); main.appendChild(clock); main.appendChild(meta);
    root.appendChild(dot); root.appendChild(main);
    return { root: root, clock: clock, chip: chip, dot: dot, theme: t };
  }
  function createInstance(container, opts, insertAfter) {
    if (!container) return null;
    if (container.getAttribute && container.getAttribute('data-sc-mounted')) return null;
    var themeName = normalizeTheme(opts.theme);
    var origin = opts.origin || getOrigin(bootScript);
    var endpoint = opts.endpoint || (origin + '/api/audit/gsr-761');
    var refreshSec = clampRefresh(opts.refresh);
    var ui = buildBadge(themeName);
    if (insertAfter && insertAfter.parentNode) insertAfter.parentNode.insertBefore(ui.root, insertAfter.nextSibling);
    else container.appendChild(ui.root);
    if (container.setAttribute) container.setAttribute('data-sc-mounted', '1');
    var st = { offsetMs: 0, driftMs: null, synced: false, lastText: '', destroyed: false };
    var tickTimer = null, syncTimer = null;
    function render() {
      if (st.destroyed || !ui.root.parentNode) return;
      var verified = Date.now() + st.offsetMs;
      var text = formatIST(verified) + ' IST';
      if (text !== st.lastText) {
        st.lastText = text;
        ui.clock.textContent = text;
        ui.root.setAttribute('datetime', isoIST(verified));
      }
      if (st.driftMs === null) { ui.chip.textContent = 'syncing\u2026'; ui.chip.style.color = ui.theme.chipText; }
      else if (!st.synced) { ui.chip.textContent = 'unsynced (device clock)'; ui.chip.style.color = ui.theme.warn; }
      else {
        ui.chip.textContent = 'drift ' + fmtDrift(st.driftMs);
        ui.chip.style.color = Math.abs(st.driftMs) > 1000 ? ui.theme.warn : ui.theme.accent;
      }
      ui.dot.style.background = st.synced ? ui.theme.dot : ui.theme.warn;
    }
    function sync() {
      if (st.destroyed) return;
      var t0 = Date.now();
      var url = endpoint + (endpoint.indexOf('?') === -1 ? '?' : '&') + '_=' + t0;
      fetch(url, { cache: 'no-store', credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (json) {
          if (st.destroyed) return;
          var t1 = Date.now();
          var serverMs = parseServerMs(json);
          if (!isFinite(serverMs)) throw new Error('no server time');
          st.offsetMs = (serverMs + (t1 - t0) / 2) - t1;
          st.driftMs = -st.offsetMs;
          st.synced = true;
          render();
        })
        .catch(function () {
          if (st.destroyed) return;
          if (!st.synced) { st.offsetMs = 0; st.driftMs = null; }
          st.synced = false;
          render();
        });
    }
    function onVis() { if (!document.hidden) { sync(); render(); } }
    var inst = {
      container: container, root: ui.root, theme: themeName,
      refresh: sync,
      destroy: function () {
        st.destroyed = true;
        if (tickTimer) clearInterval(tickTimer);
        if (syncTimer) clearInterval(syncTimer);
        document.removeEventListener('visibilitychange', onVis);
        if (ui.root.parentNode) ui.root.parentNode.removeChild(ui.root);
        if (container.removeAttribute) container.removeAttribute('data-sc-mounted');
        var i = instances.indexOf(inst);
        if (i >= 0) instances.splice(i, 1);
      }
    };
    instances.push(inst);
    render(); sync();
    tickTimer = setInterval(render, 1000);
    syncTimer = setInterval(sync, refreshSec * 1000);
    document.addEventListener('visibilitychange', onVis);
    return inst;
  }
  function optsFromElement(el) {
    var o = { origin: getOrigin(bootScript) };
    if (el && el.getAttribute) {
      o.theme = normalizeTheme(el.getAttribute('data-theme') || 'auto');
      o.endpoint = el.getAttribute('data-endpoint') || undefined;
      o.refresh = el.getAttribute('data-refresh') || undefined;
    }
    return o;
  }
  function mount(elOrSelector, options) {
    var el = null;
    if (typeof elOrSelector === 'string') el = document.querySelector(elOrSelector);
    else if (elOrSelector && elOrSelector.nodeType === 1) el = elOrSelector;
    if (!el) return null;
    var o = optsFromElement(el);
    options = options || {};
    if (options.theme != null) o.theme = normalizeTheme(options.theme);
    if (options.endpoint) o.endpoint = options.endpoint;
    if (options.refresh != null) o.refresh = options.refresh;
    if (options.origin) o.origin = options.origin;
    return createInstance(el, o, null);
  }
  function mountAll() {
    var list = document.querySelectorAll('[data-sc-widget]');
    var made = [];
    for (var i = 0; i < list.length; i++) {
      var inst = createInstance(list[i], optsFromElement(list[i]), null);
      if (inst) made.push(inst);
    }
    return made;
  }
  function unmount(elOrSelector) {
    var el = typeof elOrSelector === 'string' ? document.querySelector(elOrSelector) : elOrSelector;
    for (var i = instances.length - 1; i >= 0; i--) {
      if (instances[i].container === el) { instances[i].destroy(); return true; }
    }
    return false;
  }
  window.SovereignChronosWidget = {
    mount: mount, mountAll: mountAll, unmount: unmount,
    refresh: function () { instances.slice().forEach(function (i) { i.refresh(); }); },
    destroy: function () { instances.slice().forEach(function (i) { i.destroy(); }); },
    instances: instances
  };
  function boot() {
    var placeholders = document.querySelectorAll('[data-sc-widget]');
    if (placeholders.length) { mountAll(); return; }
    if (bootScript && bootScript.getAttribute && bootScript.getAttribute('data-sc-mounted')) return;
    var targetSel = bootScript ? bootScript.getAttribute('data-target') : null;
    if (targetSel) {
      var t = document.querySelector(targetSel);
      if (t && !t.getAttribute('data-sc-mounted')) createInstance(t, optsFromElement(bootScript), null);
    } else if (bootScript && bootScript.parentNode) {
      bootScript.setAttribute('data-sc-mounted', '');
      createInstance(bootScript, optsFromElement(bootScript), bootScript);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
