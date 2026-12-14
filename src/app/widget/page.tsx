import type { Metadata } from 'next';
import Script from 'next/script';
import CopyButton from './CopyButton';

export const metadata: Metadata = {
  title: 'Embeddable G.S.R. 761(E) IST Clock Widget — SOVEREIGN-CHRONOS',
  description:
    'One-line, zero-dependency embeddable live IST clock for Indian government portals, fintech sites and news pages. Synced to verified UTC(NPLI) via /api/audit/gsr-761, rendering DD-MM-YYYY-HH:MM:SS IST per Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)), with a live millisecond drift indicator.',
  alternates: { canonical: 'https://sovereign-chronos.vercel.app/widget' },
  openGraph: {
    title: 'G.S.R. 761(E) IST Clock Widget — one-line embed',
    description: 'Live IST badge synced to CSIR-NPL UTC(NPLI). Copy-paste snippets for HTML, React/Next.js and WordPress.',
    url: 'https://sovereign-chronos.vercel.app/widget',
    type: 'website',
  },
};

const ORIGIN = 'https://sovereign-chronos.vercel.app';
const HTML_SNIPPET = `<!-- Recommended: declarative placeholder(s) + one script load. Each badge is independent. -->
<div data-sc-widget data-theme="light"></div>
<div data-sc-widget data-theme="dark"></div>
<script src="${ORIGIN}/widget.js" defer></script>

<!-- Legacy one-liner (still supported): badge renders right after the script tag. -->
<script src="${ORIGIN}/widget.js" data-theme="light"></script>`;
const REACT_SNIPPET = `// app/components/IstClock.tsx  ('use client' required)
'use client';
import Script from 'next/script';
// Declarative placeholder: widget.js scans [data-sc-widget] on load.
// One badge per placeholder — use data-theme="light" | "dark" | "auto".
export default function IstClock({ theme = 'light' }: { theme?: 'light' | 'dark' | 'auto' }) {
  return (
    <>
      <div data-sc-widget data-theme={theme} />
      <Script src="https://sovereign-chronos.vercel.app/widget.js" strategy="afterInteractive" />
    </>
  );
}

// Multiple independent badges (e.g. light + dark side by side):
// export default function HeaderClocks() {
//   return (<><IstClock theme="light" /><IstClock theme="dark" /></>);
// }

// Programmatic alternative — mount() inside useEffect:
// useEffect(() => {
//   window.SovereignChronosWidget?.mount('#header-clock', { theme: 'dark' });
//   return () => window.SovereignChronosWidget?.unmount('#header-clock');
// }, []);
// Declare: interface Window { SovereignChronosWidget?: { mount(el: string | Element, o?: { theme?: string }): unknown; unmount(el: string | Element): boolean } }

// app/layout.tsx
// import IstClock from './components/IstClock';
// <body><header><IstClock /></header>{children}</body>`;
const WORDPRESS_SNIPPET = `<!-- WordPress: Appearance > Widgets > Custom HTML block (or a code-snippets plugin) -->
<script src="${ORIGIN}/widget.js" data-theme="light"></script>

<!-- Alternative (functions.php / Code Snippets plugin): enqueue as a real script -->
<!php
add_action('wp_enqueue_scripts', function () {
    wp_enqueue_script(
        'sovereign-chronos-widget',
        '${ORIGIN}/widget.js',
        [],
        '1.0.0',
        ['in_footer' => true, 'data-theme' => 'light']
    );
});
?>`;

function Snippet({ id, title, blurb, code, label }: { id: string; title: string; blurb: string; code: string; label: string }) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={id} className="font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-slate-600">{blurb}</p>
        </div>
        <CopyButton text={code} label={label} />
      </div>
      <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs leading-5 text-slate-100"><code>{code}</code></pre>
    </section>
  );
}

export default function WidgetPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <a className="font-bold tracking-tight" href="/">SOVEREIGN-CHRONOS</a>
          <nav aria-label="Primary" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a className="text-sky-700 hover:underline" href="/">Mission Control</a>
            <a aria-current="page" className="font-semibold text-slate-900 underline underline-offset-2" href="/widget">Widget</a>
            <a className="text-sky-700 hover:underline" href="/readiness-index">Readiness Index</a>
            <a className="text-sky-700 hover:underline" href="/about">About</a>
          </nav>
          <a className="ml-auto text-sm text-sky-700 hover:underline" href="/api/audit/gsr-761" target="_blank" rel="noopener noreferrer">/api/audit/gsr-761 ↗</a>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl font-bold tracking-tight">G.S.R. 761(E) IST Clock Widget</h1>{'\n'}
        <p className="mt-3 max-w-3xl leading-7 text-slate-700">
          One line embeds a live Indian Standard Time badge on any Indian government portal, fintech site, or news
          page. The widget syncs against <code>/api/audit/gsr-761</code> using an NTP-style midpoint, so it shows
          verified <strong>UTC(NPLI) + 05:30:00</strong> IST rather than the visitor&apos;s potentially drifted device
          clock — and it displays that drift in milliseconds. Zero dependencies, no build step, no cookies.
        </p>{'\n'}
        <section aria-labelledby="live-demo" className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
          <h2 id="live-demo" className="text-lg font-semibold">Live demo</h2>
          <p className="mt-1 text-sm text-slate-600">Both badges below are the real widget, synced to the live audit endpoint.</p>
          <div className="mt-4 flex flex-wrap items-start gap-4">
            <figure className="space-y-2">
              <figcaption className="text-xs font-medium uppercase tracking-wide text-slate-500">Light theme</figcaption>
              <div className="inline-block rounded-lg border border-slate-200 bg-white p-3">
                <div data-sc-widget data-theme="light" />
              </div>
            </figure>
            <figure className="space-y-2">
              <figcaption className="text-xs font-medium uppercase tracking-wide text-slate-500">Dark theme</figcaption>
              <div className="inline-block rounded-lg border border-slate-800 bg-slate-900 p-3">
                <div data-sc-widget data-theme="dark" />
              </div>
            </figure>
          </div>
          <Script src="/widget.js" strategy="afterInteractive" />
          <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3"><dt className="font-medium">Gazetted format</dt><dd className="mt-1"><code>DD-MM-YYYY-HH:MM:SS IST</code></dd></div>
            <div className="rounded-lg bg-slate-50 p-3"><dt className="font-medium">Traceability</dt><dd className="mt-1">CSIR-NPL UTC(NPLI), IST = UTC(NPLI) + 05:30:00</dd></div>
            <div className="rounded-lg bg-slate-50 p-3"><dt className="font-medium">Legal basis</dt><dd className="mt-1">Legal Metrology (IST) Rules, 2026 — G.S.R. 761(E)</dd></div>
          </dl>
        </section>
        <h2 className="mt-10 text-xl font-semibold">Embed snippets</h2>
        <div className="mt-3 space-y-4">
          <Snippet id="snippet-html" title="HTML — any page" blurb="Add a data-sc-widget placeholder per badge, then load widget.js once. Legacy script-tag-only embed still works." code={HTML_SNIPPET} label="HTML" />
          <Snippet id="snippet-react" title="React / Next.js" blurb="Use next/script in a client component and render it in your header or footer." code={REACT_SNIPPET} label="React" />
          <Snippet id="snippet-wordpress" title="WordPress" blurb="Add a Custom HTML block, or enqueue it properly from functions.php / a snippets plugin." code={WORDPRESS_SNIPPET} label="WordPress" />
        </div>
        <section aria-labelledby="widget-options" className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
          <h2 id="widget-options" className="text-lg font-semibold">Options &amp; behaviour</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2 pr-4 font-medium">Attribute</th><th className="py-2 pr-4 font-medium">Values</th><th className="py-2 font-medium">Effect</th></tr></thead>
              <tbody className="[&>tr]:border-b [&>tr]:border-slate-100">
                <tr><td className="py-2 pr-4"><code>data-sc-widget</code> + <code>data-theme</code></td><td className="py-2 pr-4"><code>light</code> · <code>dark</code> · <code>auto</code></td><td className="py-2">Declarative placeholder (any element). One independent badge per placeholder; <code>auto</code> follows <code>prefers-color-scheme</code>. Programmatic: <code>SovereignChronosWidget.mount(el, {"{ theme }"})</code>.</td></tr>
                <tr><td className="py-2 pr-4"><code>data-theme</code> (legacy)</td><td className="py-2 pr-4"><code>light</code> · <code>dark</code> · <code>auto</code></td><td className="py-2">On the <code>&lt;script&gt;</code> tag when no placeholders exist; badge renders after it.</td></tr>
                <tr><td className="py-2 pr-4"><code>data-target</code></td><td className="py-2 pr-4">CSS selector</td><td className="py-2">Render into a specific container instead of after the script tag.</td></tr>
                <tr><td className="py-2 pr-4"><code>data-refresh</code></td><td className="py-2 pr-4">15–300 seconds</td><td className="py-2">Re-sync interval against the audit endpoint (default 60).</td></tr>
                <tr><td className="py-2 pr-4"><code>data-endpoint</code></td><td className="py-2 pr-4">URL</td><td className="py-2">Override the sync endpoint (defaults to <code>/api/audit/gsr-761</code> on the widget origin).</td></tr>
              </tbody>
            </table>
          </div>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">
            <li>Sync: <code>GET /api/audit/gsr-761</code> returns <code>utcIso</code>; the widget applies an NTP-style midpoint correction and re-syncs on the interval above and whenever the tab becomes visible again.</li>
            <li>Drift chip shows <em>device − verified</em> in milliseconds; if the API is unreachable it honestly reports <em>unsynced (device clock)</em>.</li>
            <li>Fallback: if <code>utcIso</code> is ever absent, the widget parses the gazetted <code>ist.dateTime</code> (<code>DD-MM-YYYY-HH:MM:SS</code>) instead.</li>
            <li>Accessibility: <code>role=&quot;timer&quot;</code>, screen-reader label, periodic updates are not announced live, and the About link carries a descriptive tooltip and label.</li>
          </ul>
          <p className="mt-4 text-sm text-slate-600">
            Author: Xavier Moorkattil · Traceability: CSIR-NPL UTC(NPLI) ·{' '}
            <a className="text-sky-700 hover:underline" href="/about">About &amp; technical specification</a> ·{' '}
            <a className="text-sky-700 hover:underline" href="/readiness-index">G.S.R. 761(E) Readiness Index</a>
          </p>
        </section>
      </main>
    </div>
  );
}

