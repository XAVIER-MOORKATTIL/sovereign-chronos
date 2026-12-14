# Project SOVEREIGN-CHRONOS

> Indian Standard Time (`UTC(NPLI)`) traceability, ISRO NavIC L1/L5/S-band
> group-delay modeling, and Legal Metrology (Indian Standard Time) Rules, 2026
> (`G.S.R. 761(E)`) compliance reference platform — created by **Xavier Moorkattil**.

Project SOVEREIGN-CHRONOS is a public reference platform for checking Indian
Standard Time (IST) timestamps against their gazetted formats and their
traceability to India's national time scale, and for modeling NavIC ionospheric
group delay on the relevant carrier frequencies. It runs on Vercel's Mumbai
(`bom1`) edge region.

## Author & Canonical Links

| Resource | URL |
| --- | --- |
| Live Platform | https://sovereign-chronos.vercel.app/ |
| Author & Technical Specification | https://sovereign-chronos.vercel.app/about |
| Author Portfolio | https://xavier-moorkattil.github.io/ |
| GitHub Profile | https://github.com/XAVIER-MOORKATTIL |
| Companion npm CLI/SDK | https://www.npmjs.com/package/bharat-ist-audit |

- **Author:** Xavier Moorkattil
- **Live Platform:** https://sovereign-chronos.vercel.app/
- **Author & Technical Specification:** https://sovereign-chronos.vercel.app/about
- **Author Portfolio:** https://xavier-moorkattil.github.io/
- **GitHub Profile:** https://github.com/XAVIER-MOORKATTIL
- **Companion npm CLI/SDK:** https://www.npmjs.com/package/bharat-ist-audit

## Regulatory & Technical Scope

### Legal instrument

- **Rules:** Legal Metrology (Indian Standard Time) Rules, 2026
- **Notification:** `G.S.R. 761(E)`, notified 27 August 2026 under Section 52
  of the Legal Metrology Act, 2009
- **Mandatory enforcement:** February 2027 (23 February 2027, 00:00:00 IST, as
  modeled by the platform), under the "One Nation One Time" policy

### IST formats and `UTC(NPLI)` traceability

IST is defined as `IST = UTC(NPLI) + 05:30:00` (offset `19,800` seconds),
traceable to CSIR-NPL `UTC(NPLI)` (reference: `time.nplindia.in`). The
gazetted IST string formats covered by this platform are:

| Format | Meaning |
| --- | --- |
| `HH:MM:SS` | Time of day in IST |
| `DD-MM-YYYY-HH:MM:SS` | Full date-time in IST |

A compliant timestamp must both match one of these formats (and be a valid
calendar value) and be reconcilable against the `UTC(NPLI)` traceability
chain: `UTC` → `UTC(NPLI)` → `IST = UTC(NPLI) + 05:30:00` → SOVEREIGN-CHRONOS
(`bom1`).

### NavIC multi-frequency group-delay modeling

ISRO NavIC signals are modeled on Vercel's Mumbai (`bom1`) edge
(19.0760° N, 72.8777° E) under the Equatorial Ionisation Anomaly (EIA),
using a diurnal vertical-TEC model (peak near 13:00 IST) mapped to slant TEC
through a single-shell (350 km) factor. Group delay per band follows the
first-order ionospheric dispersion relation `Δτ = 40.3 · slantTEC / (c · f²)`:

| Band | Carrier |
| --- | --- |
| NavIC L1 | 1575.42 MHz (1.57542 GHz) |
| NavIC L5 | 1176.45 MHz (1.17645 GHz) |
| NavIC S-band | 2492.028 MHz (2.492028 GHz) |

The model reports per-satellite L1/L5/S group delays and the dual-frequency
L1/L5 ionosphere-free combination, which cancels the `1/f²` EIA delay
(`γ = (f_L1/f_L5)² ≈ 1.793`), with S-band providing additional redundancy.

## Public Endpoints & Machine-Readable Discovery

Base URL: `https://sovereign-chronos.vercel.app`

| Endpoint | Method(s) | Description |
| --- | --- | --- |
| `/` | `GET` | Live platform interface |
| `/about` | `GET` | Author profile and technical specification |
| `/api/audit/gsr-761` | `GET`, `POST` | `G.S.R. 761(E)` audit: `GET` returns live IST in both gazetted formats with a SHA-256 receipt; `POST` validates `{ timestamp, source }` |
| `/api/bharat/ist-compliance` | `GET` | Signed IST/`UTC(NPLI)` telemetry: Legal Metrology 2026 status, NavIC L1/L5/S delays, and GAGAN SBAS delays |
| `/.well-known/chronos-coherence` | `GET` | Master discovery manifest (authority, time scales, EIA dispersion, telemetry links) |
| `/.well-known/roughtime` | `GET` | Roughtime-style discovery manifest with live signed midpoint |
| `/.well-known/ntrip` | `GET` | Ntrip/RTCM 3.x caster advertisement and stream endpoints |
| `/llms.txt` | `GET` | Machine-readable platform summary for AI crawlers |
| `/sitemap.xml` | `GET` | XML sitemap of public pages and discovery endpoints |

For `POST /api/audit/gsr-761`, `source` must be one of `utc-npli`,
`navic-l1`, `navic-l5`, `navic-s`, `gagan`, or `sovereign-chronos`; the
response includes the detected `format`, canonical date-time, UTC equivalent,
and a SHA-256 receipt.

```bash
# Live IST in gazetted formats + SHA-256 receipt
curl -fsS https://sovereign-chronos.vercel.app/api/audit/gsr-761

# Validate a timestamp against G.S.R. 761(E)
curl -fsS -X POST https://sovereign-chronos.vercel.app/api/audit/gsr-761 \
  -H 'Content-Type: application/json' \
  -d '{"timestamp":"27-08-2026-12:00:00","source":"utc-npli"}'

# IST traceability + NavIC L1/L5/S group-delay telemetry (Ed25519-signed)
curl -fsS https://sovereign-chronos.vercel.app/api/bharat/ist-compliance

# Machine-readable discovery
curl -fsS https://sovereign-chronos.vercel.app/.well-known/chronos-coherence
curl -fsS https://sovereign-chronos.vercel.app/.well-known/roughtime
curl -fsS https://sovereign-chronos.vercel.app/.well-known/ntrip
curl -fsS https://sovereign-chronos.vercel.app/llms.txt
curl -fsS https://sovereign-chronos.vercel.app/sitemap.xml
```

## Citation

If you reference Project SOVEREIGN-CHRONOS or its Bharat IST (`G.S.R. 761(E)`)
audit endpoints, please cite it using the metadata in
[`CITATION.cff`](CITATION.cff), or with the BibTeX entry below:

```bibtex
@software{moorkattil2026sovereignchronos,
  author       = {Moorkattil, Xavier},
  title        = {Project SOVEREIGN-CHRONOS: Indian Standard Time (UTC(NPLI)) Traceability, ISRO NavIC L1/L5/S-band Group-Delay Modeling, and Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)) Compliance Reference Platform},
  year         = {2026},
  url          = {https://sovereign-chronos.vercel.app/},
  repository   = {https://github.com/XAVIER-MOORKATTIL/sovereign-chronos},
  note         = {Author and technical specification: https://sovereign-chronos.vercel.app/about}
}
```
