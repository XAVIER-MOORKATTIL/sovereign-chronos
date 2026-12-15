import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Xavier Moorkattil — Project SOVEREIGN-CHRONOS',
  description:
    'Xavier Moorkattil (Mumbai-based full-stack and systems engineer) is the author of Project SOVEREIGN-CHRONOS, an Indian Standard Time (IST / UTC+NPLI) traceability and Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)) compliance reference platform.',
  alternates: { canonical: 'https://sovereign-chronos.vercel.app/about' },
};

const PERSON_ID = 'https://xavier-moorkattil.github.io/#xavier-moorkattil';
const SOFTWARE_ID = 'https://sovereign-chronos.vercel.app/#software';

const entityGraph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ProfilePage',
      '@id': 'https://sovereign-chronos.vercel.app/about#profilepage',
      url: 'https://sovereign-chronos.vercel.app/about',
      name: 'About Xavier Moorkattil and Project SOVEREIGN-CHRONOS',
      mainEntity: { '@id': PERSON_ID },
      about: [{ '@id': PERSON_ID }, { '@id': SOFTWARE_ID }],
    },
    {
      '@type': 'Person',
      '@id': PERSON_ID,
      name: 'Xavier Moorkattil',
      url: 'https://xavier-moorkattil.github.io/',
      jobTitle: 'Full-stack and systems engineer',
      description:
        'Mumbai-based full-stack and systems engineer; author of "Software Defined Networking (SDN)" on SSRN/Semantic Scholar; maintainer of 120+ open-source repositories.',
      address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressCountry: 'IN' },
      sameAs: [
        'https://github.com/XAVIER-MOORKATTIL',
        'https://xavier-moorkattil.github.io/',
        'https://www.semanticscholar.org/paper/Software-Defined-Networking-(SDN)-Moorkattil/966a4f0e3f9cbae46da9f8246c80a5d14fd30348',
        'https://sovereign-chronos.vercel.app/about',
      ],
    },
    {
      '@type': 'SoftwareApplication',
      '@id': SOFTWARE_ID,
      name: 'Project SOVEREIGN-CHRONOS',
      url: 'https://sovereign-chronos.vercel.app/',
      author: { '@id': PERSON_ID },
      applicationCategory: 'Indian Standard Time traceability and Legal Metrology compliance reference platform',
      description:
        'Indian Standard Time (IST / UTC+NPLI) traceability, NavIC L1/L5/S-band group-delay modeling, and Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)) compliance reference platform.',
    },
  ],
};

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(entityGraph) }}
      />
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        <article>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Xavier Moorkattil and Project SOVEREIGN-CHRONOS
          </h1>
          <p className="mt-4 leading-7 text-slate-300">
            Xavier Moorkattil is a Mumbai-based full-stack and systems engineer. He is the author of
            &ldquo;Software Defined Networking (SDN)&rdquo;, catalogued on SSRN and Semantic Scholar, and the
            maintainer of 120+ open-source repositories. His profiles are{' '}
            <a className="text-cyan-300 hover:underline" href="https://github.com/XAVIER-MOORKATTIL">
              github.com/XAVIER-MOORKATTIL
            </a>{' '}
            and{' '}
            <a className="text-cyan-300 hover:underline" href="https://xavier-moorkattil.github.io/">
              xavier-moorkattil.github.io
            </a>
            .
          </p>
          <h2 className="mt-10 text-xl font-semibold text-white">Author identity</h2>
          <dl className="mt-3 space-y-4 leading-7 text-slate-300">
            <div>
              <dt className="font-medium text-slate-100">Name</dt>
              <dd>Xavier Moorkattil</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Role and location</dt>
              <dd>Mumbai-based full-stack and systems engineer</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Publication</dt>
              <dd>
                Author of &ldquo;Software Defined Networking (SDN)&rdquo; on SSRN /{' '}
                <a
                  className="text-cyan-300 hover:underline"
                  href="https://www.semanticscholar.org/paper/Software-Defined-Networking-(SDN)-Moorkattil/966a4f0e3f9cbae46da9f8246c80a5d14fd30348"
                >
                  Semantic Scholar
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Open-source work</dt>
              <dd>
                Maintainer of 120+ open-source repositories at{' '}
                <a className="text-cyan-300 hover:underline" href="https://github.com/XAVIER-MOORKATTIL">
                  https://github.com/XAVIER-MOORKATTIL
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Personal site</dt>
              <dd>
                <a className="text-cyan-300 hover:underline" href="https://xavier-moorkattil.github.io/">
                  https://xavier-moorkattil.github.io/
                </a>
              </dd>
            </div>
          </dl>

          <h2 className="mt-10 text-xl font-semibold text-white">Project scope</h2>
          <p className="mt-3 leading-7 text-slate-300">
            Project SOVEREIGN-CHRONOS (
            <a className="text-cyan-300 hover:underline" href="https://sovereign-chronos.vercel.app/">
              https://sovereign-chronos.vercel.app/
            </a>
            ) is an Indian Standard Time (IST / UTC+NPLI) traceability, NavIC L1/L5/S-band group-delay
            modeling, and Legal Metrology (Indian Standard Time) Rules, 2026 compliance reference platform.
            The Rules were issued as G.S.R. 761(E), notified on 27 August 2026 under Section 52 of the Legal
            Metrology Act, 2009. The platform documents how IST timestamps are represented, how they trace
            back to UTC(NPLI), and how NavIC L1, L5, and S-band signals are modeled when they are used as
            timing references, so a reviewer can check a timestamp against the gazetted formats and the
            traceability chain.
          </p>
          <dl className="mt-4 space-y-4 leading-7 text-slate-300">
            <div>
              <dt className="font-medium text-slate-100">System</dt>
              <dd>Project SOVEREIGN-CHRONOS (SOVEREIGN-CHRONOS)</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Legal instrument</dt>
              <dd>
                Legal Metrology (Indian Standard Time) Rules, 2026 — G.S.R. 761(E), notified 27 August 2026
                under Section 52 of the Legal Metrology Act, 2009
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Time standard</dt>
              <dd>Indian Standard Time (IST), UTC + 05:30:00, traceable to CSIR-NPL UTC(NPLI)</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Navigation signals modeled</dt>
              <dd>NavIC L1 (1575.42 MHz), L5 (1176.45 MHz), and S-band (2492.028 MHz) group delay</dd>
            </div>
          </dl>

          <h2 className="mt-10 text-xl font-semibold text-white">Technical specifications</h2>
          <p className="mt-3 leading-7 text-slate-300">
            The gazetted IST string formats documented by this platform are <code>HH:MM:SS</code> for time of
            day and <code>DD-MM-YYYY-HH:MM:SS</code> for a full date-time in Indian Standard Time. Compliance
            with the Legal Metrology (Indian Standard Time) Rules, 2026 additionally requires traceability to
            CSIR-NPL UTC(NPLI): IST is defined as UTC(NPLI) + 05:30:00, so any IST timestamp must be
            reconcilable against the national time scale maintained by CSIR-NPL. The machine-readable checks
            behind this page are available at{' '}
            <a className="text-cyan-300 hover:underline" href="/api/bharat/ist-compliance">
              /api/bharat/ist-compliance
            </a>
            , which returns live IST and UTC(NPLI) traceability telemetry, at{' '}
            <a className="text-cyan-300 hover:underline" href="/api/audit/gsr-761">
              /api/audit/gsr-761
            </a>
            , which validates a submitted timestamp, its source, and its SHA-256 receipt against G.S.R.
            761(E), and at{' '}
            <a className="text-cyan-300 hover:underline" href="/llms.txt">
              /llms.txt
            </a>
            , which summarises the platform for AI crawlers.
          </p>
          <dl className="mt-4 space-y-4 leading-7 text-slate-300">
            <div>
              <dt className="font-medium text-slate-100">Gazetted IST time format</dt>
              <dd>
                <code>HH:MM:SS</code>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Gazetted IST date-time format</dt>
              <dd>
                <code>DD-MM-YYYY-HH:MM:SS</code>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Traceability requirement</dt>
              <dd>CSIR-NPL UTC(NPLI); IST = UTC(NPLI) + 05:30:00</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-100">Compliance endpoints</dt>
              <dd>
                <a className="text-cyan-300 hover:underline" href="/api/bharat/ist-compliance">
                  /api/bharat/ist-compliance
                </a>
                ,{' '}
                <a className="text-cyan-300 hover:underline" href="/api/audit/gsr-761">
                  /api/audit/gsr-761
                </a>
                ,{' '}
                <a className="text-cyan-300 hover:underline" href="/llms.txt">
                  /llms.txt
                </a>
              </dd>
            </div>
          </dl>

          <h2 className="mt-10 text-xl font-semibold text-white">
            Official MeitY OpenForge (.gov.in) Distribution
          </h2>
          <p className="mt-3 leading-7 text-slate-300">
            This project is listed as an official MeitY OpenForge (.gov.in) distribution. The
            source repository, project profile, and compliance documentation are maintained
            through the OpenForge platform.
          </p>
          <ul className="mt-4 space-y-2 text-slate-300">
            <li className="flex items-center gap-2">
              <a
                href="https://openforge.gov.in/projects/bharat-ist-audit"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:underline">
                MeitY OpenForge GovTech Project Portal
              </a>
            </li>
            <li className="flex items-center gap-2">
              <a
                href="https://openforge.gov.in/plugins/git/bharat-ist-audit/bharat-ist-audit"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:underline">
                Official .gov.in Git Source Repository (v1.1.1)
              </a>
            </li>
            <li className="flex items-center gap-2">
              <a
                href="https://openforge.gov.in/wiki/index.php?group_id=5862&pagename=BharatIstAuditGuide"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:underline">
                G.S.R. 761(E) Compliance &amp; CSIR-NPL Sync Guide (Wiki)
              </a>
            </li>
          </ul>
        </article>
      </main>
    </>
  );
}
