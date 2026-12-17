# ApplyPilot

**A local-first Chrome extension that reads a job detail page and generates a tailored CV/resume and cover letter — then leaves applying and uploading completely to you.**

ApplyPilot extracts the job title, company, location, salary, and full description from the page you are viewing. You can generate a tailored CV/resume and a tailored cover letter separately, review and edit them, download the PDFs or copy the cover letter text, and upload or paste them on the application page yourself. There is no auto-fill and no auto-submit.

## Why this exists

Generic auto-appliers send the same CV everywhere and automate form submission. ApplyPilot takes a narrower position:

- **Tailored, not fabricated.** Your profile is the only source of truth. The model may reorder and rephrase; it may not add employers, dates, degrees, certifications, skills, or metrics. Unknown requirements become `gaps`.
- **Manual apply by design.** ApplyPilot never clicks Apply, fills forms, uploads files, or submits anything. You stay in control of the application page.
- **Local-only.** No backend, no account, no telemetry. Your profile and the current job description are sent only to the LLM endpoint you configure.
- **Consent for profile links.** Importing profile links requests host permission for those sites, opens each page in a background tab, and sends extracted text to your configured model for structuring.
- **Separate document generation.** Generate a CV/resume or a cover letter independently, then regenerate or edit either one.

## Features (v0.2)

- Structured master profile with experience, education, skills, projects, certifications, and languages.
- Setup order: add your model provider/API key first, then complete your profile.
- AI profile building: import a CV PDF, or open the **Autofill from links** dialog and paste profile links (LinkedIn, personal website, portfolio, Cake.me). The extension reads the pages and your model structures experience, projects, skills, education, and contact details for review.
- Consistent form editing: profile details and items open in focused **Add/Edit dialogs** with inline validation and **auto-save** on add, edit, or delete. Skills and tech use Material UI multi-select tag inputs. Settings, CV, and cover-letter edits save through explicit **Save** actions. Destructive actions and imports use a shared confirmation dialog.
- PDF import: extract text locally with `pdfjs-dist`, structure it with your model, and review every field — profile changes save automatically.
- Job detail capture on JobStreet, Glints, LinkedIn, Kalibrr, Indeed, plus manual capture fallback for other pages.
- Two clear actions in the side panel: **Generate CV/Resume** and **Generate cover letter**.
- Tailored documents in English or Bahasa Indonesia (auto-detected from the JD or chosen in Settings).
- Fact validation: existing experience IDs only, bullets cannot outnumber the source, skills must exist in the profile, and invented four-digit years are rejected.
- Live editing and preview for both documents.
- Local **ATS Check**: reads the generated CV PDF like an ATS parser and compares it with the current job description using `@veriworkly/ats-engine`, auto-fills missing keywords into Skills to clear keyword gaps, and shows readiness/job-match scores, requirement evidence, and prioritized fixes entirely on-device. Alert messages stay concise with one-click X dismiss buttons.
- ATS-friendly single-column PDFs via jsPDF for CV and cover letter.
- Copy cover letter text to clipboard for pasting directly into an application form.
- Generated documents are saved locally per job URL and restored when you reopen the panel on that job.
- Local **History** dashboard page: groups activity by job with collapsible **Cover letter**, **CV / Resume**, and **Job capture** sub-items; documents can be previewed/opened/downloaded directly, jobs are searchable by title or company, and history can be cleared with confirmation.
- BYO key: OpenAI, OpenRouter, Google Gemini, Command Code, OpenCode Go, or a custom OpenAI-compatible endpoint.
- Export/import all local data as JSON (including history). API keys are never included.
- Consistent cobalt-tinted/ink outline illustrations for empty, loading, and setup states; minimal Material icons for alerts.

## Quick start

Requires [Bun](https://bun.sh) 1.2+.

```bash
bun install
bun run build
```

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. The dashboard opens automatically on install. If not, click the ApplyPilot toolbar icon → **Dashboard**.
5. Add a model provider and API key in **Settings** first, then click **Test connection**.
6. Complete your profile: paste profile links (LinkedIn, personal site, portfolio, Cake.me) and click **Autofill from links**, import a text-based PDF CV, or fill it manually. Review every field; profile changes save automatically.
7. Open a job detail page on a supported board and click the ApplyPilot toolbar icon to open the side panel.

For development with hot reload:

```bash
bun run dev
```

## How a run works

```
Job detail page
  → open ApplyPilot side panel
  → extract title, company, location, salary, full job description
  → click "Generate CV/Resume"
  → click "Generate cover letter"
  → review + edit either document
  → download CV PDF / download cover letter PDF / copy cover letter text
  → upload or paste manually on the job application page
  → submit yourself
```

There is intentionally no Apply click, form filler, file upload injection, job search scanner, shortlist, or application tracker.

## Stack

| Piece | Choice |
| --- | --- |
| Extension | Manifest V3, Chrome 116+ |
| Framework | WXT 0.21 + React 19 + TypeScript 5.9 |
| Tooling | Bun 1.4 (package manager, scripts, tests) |
| UI | Material UI 9 with Montserrat and a shared theme |
| Storage | `chrome.storage.local` for profile, settings, documents, and the local API key (never exported) |
| LLM | OpenAI-compatible `chat/completions`, JSON mode with schema validation and one repair retry |
| Validation | Zod |
| PDF | jsPDF (CV and cover letter) |
| PDF import | pdfjs-dist (text-based PDFs only) |
| Icons / illustrations | Material UI action icons; bundled cobalt-tinted/ink outline illustrations for states |

No server. No database. No analytics.

## Project structure

```
docs/
  PRD.md                 product requirements and scope
  ARCHITECTURE.md        runtime design, storage, LLM pipeline, adapters
  TESTING.md             smoke tests, live verification, selector calibration
  ASSETS.md              illustration credits and brand assets
src/
  entrypoints/
    background.ts        MV3 worker: LLM calls, install flow, side panel behavior
    content.ts           content-script bootstrap + message registration
    sidepanel/           extract current job, generate CV/cover letter, edit/download
    dashboard/           profile and settings
  adapters/              detail-page extraction per board + generic fallback
  lib/                   types, storage, LLM client/prompts/validation, PDF, language, utils
  ui/                    theme, MUI-backed components, previews, styles
assets/brand/            SVG icon sources
scripts/generate-icons.ts  PNG/ICO/favicon generation
tests/                   Bun unit tests for validation, skills, language, URLs
public/icon/             generated extension icons
public/illustrations/    Consistent cobalt-tinted/ink outline SVG illustrations
```

## Supported platforms

| Platform | Detail capture | Notes |
| --- | --- | --- |
| JobStreet | Verified live | Full detail pages and logged-in split-view drawers (including same-URL homepage drawer); visible-drawer scoping and canonical `/job/<id>` URLs |
| Glints | Verified live | Main content scoping + JobPosting JSON-LD fields |
| LinkedIn | Selector set included | May require login; high automation restrictions on their side do not affect us because we only read the page |
| Kalibrr | Verified live | Angular `kb-job-page` selectors + description heading fallback |
| Indeed | Verified live | Legacy detail pages and new split-view DOM (`vj-job-title`, company metadata, `structured-job-summary`, `simple-job-description-html`); canonical `/viewjob?jk=<id>` URLs |
| Generic | JSON-LD + heuristics | Up to you to capture manually if extraction misses |

Selectors change. Patch the selector lists in `src/adapters/*.ts` when a site ships a redesign.

## Privacy and safety

- API key is stored locally in `chrome.storage.local` on this device. Export never includes it.
- No telemetry. No remote logging. No server to leak your data.
- Job descriptions are treated as untrusted input and never executed. The model has no tools.
- No form filling, no Apply clicking, no file uploads, no CAPTCHA solving, no submit handler.
- Your CV and job descriptions are sent to the model provider only when you generate documents.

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

- **Selectors are the maintenance surface.** A site redesign can break job detail extraction without breaking the build.
- **ATS Check is a local proxy, not a hiring prediction.** It estimates PDF parseability and job-description coverage; no score guarantees shortlisting or ranking.
- **Manual upload is intentional.** You must download/copy the generated documents and upload/paste them on the application page yourself.
- **PDF import needs selectable text.** Scanned image PDFs must be pasted manually.
- **No DOCX export yet.** The PDF template is ATS-friendly.
- **No auto-apply, ever.** This is a product principle.

## Docs

- [PRD](docs/PRD.md) — problem, scope, manual flow, requirements.
- [Architecture](docs/ARCHITECTURE.md) — runtime map, message protocol, storage, LLM pipeline, adapters.
- [Testing](docs/TESTING.md) — smoke tests and live verification.
- [Assets](docs/ASSETS.md) — icon sources, illustration credits, fonts.

## Disclaimer

This is a personal-use tool, not a recruiting service. It does not guarantee interviews, ATS parsing, or platform compatibility. Review every generated claim and every downloaded file before uploading or submitting. Platform terms of service still apply.
