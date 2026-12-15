# ApplyPilot

**A local-first Chrome extension that tailors your CV to a job description, writes the cover letter, fills the application, and stops before Submit.**

ApplyPilot is built for the "10–20 applications a day" problem without becoming a spam bot. It reads the job page, scores the fit against a structured master profile, rewrites only the facts you already have, renders ATS-friendly PDFs, and fills the platform's form. You review and submit.

> **Status:** MVP (v0.1.0). Builds, loads unpacked, and was runtime-verified end to end in Chrome for Testing with Command Code: profile, PDF import, live Kalibrr scans, tailoring in English and Bahasa Indonesia, ATS PDFs, form fill with attachments, and export/import. Glints shows a Cloudflare challenge in the automation profile; LinkedIn needs a logged-in pass. See [docs/TESTING.md](docs/TESTING.md).

---

## Why this exists

Generic auto-appliers fail because they send the same CV everywhere. AI resume builders fail because they invent things you cannot defend in an interview. ApplyPilot takes a narrower, more useful position:

- **Tailored, not fabricated.** The profile is the only source of truth. The model may reorder and rephrase; it may not add employers, dates, degrees, certifications, skills, or metrics. Unknown requirements become `gaps`.
- **Human-approved.** There is no Submit handler in the extension. It fills, attaches, and stops.
- **Local-only.** No backend, no account, no telemetry. Your profile is sent only to the LLM endpoint you configure.
- **Honest hand-off.** When an employer uses Workday/Greenhouse/Lever, ApplyPilot stops, saves your documents, and gives you the link. It does not guess.
- **Cheap to run.** Deterministic local scoring means scanning 100 jobs costs zero tokens. Only tailored applications call the model.

## Features (v0.1)

- Structured master profile with experience, education, skills, projects, certifications, languages, and application defaults.
- Responsive MUI dashboard with a left sidebar, an Overview home, shortlist/application summaries, and a mobile drawer.
- Shape-only ApplyPilot mark (squircle + apply arrow) with matching favicons; small transparent Pixabay illustrations in empty states, served locally.
- PDF import: extract text in the browser (`pdfjs-dist`), structure it with your model, review every field before saving.
- Fit score with matched/missing skills and reasons, all computed locally.
- Saved searches for JobStreet, Glints, LinkedIn, Kalibrr, and Indeed; scan in background tabs; build a scored shortlist.
- Tailored CV + cover letter in English or Bahasa Indonesia (auto-detected from the JD).
- No-fabrication validation: existing experience IDs only, bullets cannot outnumber the source, skills must already be in the profile, invented four-digit years are rejected.
- Diff review: see the original bullets next to every rewrite.
- ATS-friendly single-column PDFs via jsPDF, with a matching cover letter.
- Form filling: identity fields, links, summary, screening defaults, and CV/cover-letter file uploads. Never submits.
- External ATS detection and hand-off.
- Application history, notes, status pipeline, duplicate warning, daily cap.
- BYO key: OpenAI, OpenRouter, Google Gemini, Command Code (OpenAI-compatible), or a custom OpenAI-compatible endpoint.
- Export/import all data as JSON. Delete everything with one confirm.

## Quick start

Requires [Bun](https://bun.sh) 1.2+ (the build tooling, scripts, and tests all run on Bun).

```bash
bun install
bun run build
```

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. The dashboard opens automatically on install. If not, click the ApplyPilot toolbar icon → **Dashboard**.
5. Fill the profile, or load the clearly-fictional example profile to try the flow.
6. Add a model provider and API key in **Settings**, then click **Test connection**.
7. Open a job page on a supported site and click the ApplyPilot toolbar icon to open the side panel.

For development with hot reload:

```bash
bun run dev
```

## How a run works

```
Job page → side panel extracts title/company/JD
         → local fit score
         → LLM tailor (facts only, validated)
         → diff review + inline edits
         → jsPDF CV + cover letter
         → click Apply → fill form → attach files
         → STOP. You review and click Submit.
         → log application, dedupe on the next job
```

A typical tailored application is ~4k–8k input tokens plus ~1.5k output tokens. Scanning is free.

## Stack

| Piece | Choice |
| --- | --- |
| Extension | Manifest V3, Chrome 116+ |
| Framework | WXT 0.21 + React 19 + TypeScript 5.9 |
| Tooling | Bun 1.4 (package manager, script runner, tests; extension still ships as Chrome MV3) |
| Imports | `~/` path alias mapped to `src/` |
| Storage | `chrome.storage.local` + `chrome.storage.session` for the optional session-only key |
| LLM | OpenAI-compatible `chat/completions`, JSON mode with schema validation and one repair retry |
| Validation | Zod |
| PDF | jsPDF (CV and cover letter) |
| PDF import | pdfjs-dist (text-based PDFs only) |
| Scoring | Deterministic keyword taxonomy + title/seniority/location/freshness |
| UI | Material UI 9 for all app chrome: AppBar, Card, TextField, Select, ToggleButtonGroup, Table, Dialog, Accordion, Alert, Chip, and progress. Themed to the Meta commerce tokens: white canvas, Montserrat as the Optimistic VF fallback, pill controls, black marketing CTAs, cobalt reserved for the fill flow. Dashboard shell uses a responsive MUI Drawer sidebar with an Overview home |
| Styling | MUI theme + a small layout stylesheet; no ad-hoc UI primitives |
| Icons | Material UI icons in the app; an original squircle apply-arrow mark for the toolbar and favicons, with generated PNGs (16–512), multi-size favicon.ico, SVG favicon, and Apple touch icon |

No server. No database. No analytics.

## Project structure

```
docs/
  PRD.md                 product requirements and decisions
  ARCHITECTURE.md        runtime design, data model, failure handling
  TESTING.md             live selector findings + manual QA plan
src/
  entrypoints/
    background.ts        thin MV3 worker: LLM calls, install flow, side panel behavior
    content.ts           content-script bootstrap + message registration
    sidepanel/           current job, score, tailoring, diff, PDF, apply
    dashboard/           profile, saved searches, shortlist, history, settings
  adapters/              one registry, five platforms, generic fallback
  lib/                   types, storage, scoring, LLM client/pipeline, PDF, scan, dedupe
  ui/                    theme, MUI-backed primitives, previews, layout styles
assets/brand/            SVG icon sources (squircle mark)
scripts/generate-icons.ts  PNG/ICO/favicon generation (Bun)
tests/                   Bun unit tests for pure scoring, validation, and dedupe logic
public/icon/             generated extension icons
public/favicon.*         browser favicons
```

All internal imports use the `~/` alias (for example `~/lib/storage` or `~/ui/components`), configured through WXT's `srcDir` and TypeScript paths.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Supported platforms

| Platform | Capture | Score/scan | Fill | Notes |
| --- | --- | --- | --- | --- |
| JobStreet | Verified live | Verified live | Best effort; document step needs your confirmation | `jobAdDetails`, `job-detail-title`, `job-detail-apply` confirmed |
| Glints | Verified live (logged out) | Verified live | Requires login | Styled-components class prefixes; apply button is `LAMAR` |
| LinkedIn | Selector set included | Not calibrated | Easy Apply only | This Chrome profile hit the authwall. High ban risk; keep volume low |
| Kalibrr | Best effort | Best effort | Best effort | `kalibrr.com/id/jobs` returned "page not available" during calibration |
| Indeed | Verified live | Verified live | Best effort | Search cards use `/rc/clk?jk=`; normalized to `/viewjob?jk=` |
| Generic | JSON-LD + heuristics | No auto-injection | — | Manual capture for unsupported sites |

Selectors change. The adapter health panel/PRD calls this out; patch the selector lists in `src/adapters/*.ts` when a site ships a redesign.

## Privacy and safety

- API key is stored locally, or in session storage if you choose session-only mode. Export never includes it.
- No telemetry. No remote logging. No server to leak your data.
- Job descriptions are untrusted input. They are delimited, treated as data, and never executed. The model has no tools.
- Generated output is schema-validated and fact-checked against the profile. Unknown skills are removed, unknown experience IDs are rejected, and new four-digit years fail the run.
- The extension never clicks a Submit button, never solves CAPTCHAs, never rotates proxies, and never evades platform controls.
- Application automation may violate a platform's terms of service. You are responsible for your accounts. The product is designed for personal, human-supervised use.

## Scripts

```bash
bun run dev       # WXT dev server with hot reload
bun run build     # production build → .output/chrome-mv3
bun run compile   # wxt prepare + tsc --noEmit
bun run icons     # regenerate app icons and favicons from assets/brand/*.svg
bun run test      # Bun unit tests
bun run zip       # packaged extension for distribution
```

## Known limitations

- **Selectors are the maintenance surface.** JobStreet and Indeed were verified live; Glints detail/search verified logged out; LinkedIn/Kalibrr need a logged-in pass. A redesign can break capture or fill without breaking the build.
- **JobStreet's document step is semi-manual.** The hidden upload inputs accept the generated PDFs, but you must confirm the new CV is selected, choose the cover-letter option, and advance the step.
- **LinkedIn is deliberately conservative.** No auto-advance through Easy Apply steps; you click Continue/Next, then "Fill again". High automation volume can get an account restricted.
- **External ATS is a hand-off.** Workday/Greenhouse/Lever are detected, not filled.
- **PDF import needs selectable text.** Scanned image PDFs must be pasted manually.
- **No DOCX export yet.** The PDF template is ATS-friendly.
- **No auto-submit, ever.** This is a product principle, not a missing feature.

## Chrome MCP

The Chrome MCP bridge is a **development and calibration tool**, not part of the shipped runtime. During this build it was used to:

- open real JobStreet, Glints, Kalibrr, and Indeed pages in the user's logged-in Chrome,
- inspect actual DOM selectors (`jobAdDetails`, `normalSearch` cards, Indeed `/rc/clk` links, Glints styled-component prefixes),
- patch adapters and re-run the build.

The extension itself only talks to the five job sites through content scripts and to your configured LLM endpoint. It never requires MCP.

## Docs

- [PRD](docs/PRD.md) — problem, goals, scope, flows, requirements, architecture, risks.
- [Architecture](docs/ARCHITECTURE.md) — runtime map, message protocol, storage, LLM pipeline, adapters, failure handling.
- [Testing](docs/TESTING.md) — live selector findings, smoke tests, safety tests, platform QA checklist.
- [Assets](docs/ASSETS.md) — icon sources, illustration credits, and fonts.

## Disclaimer

This is a personal-use tool, not a recruiting service. It does not guarantee interviews, ATS parsing, or platform compatibility. Review every generated claim, every form field, and every uploaded file before submitting. Platform terms of service still apply.
