# Architecture

ApplyPilot is a local-first Manifest V3 Chrome extension. It has two surfaces:

- **Side panel** — reads the active job detail page, generates a tailored CV/resume and cover letter separately, lets the user edit/preview/download/copy them.
- **Dashboard** — manages the master profile and model settings.

There is no auto-apply pipeline, no form filler, no page Apply click, no file upload injection, no job search scanner, and no application tracker.

## Runtime map

```
Job detail tab
  └─ content script (job boards)
       └─ adapter.getJob(document, url) → JobContext
            ▲
            │ chrome.tabs.sendMessage({ type: 'GET_JOB' })
            │
      side panel
        ├─ useActiveJob → extract job + load saved documents for job id; polls while open to pick up same-URL split-view drawers
        ├─ Generate CV/Resume → background LLM_GENERATE_CV
        ├─ Generate cover letter → background LLM_GENERATE_COVER_LETTER
        ├─ edit/preview (React state + storage)
        ├─ ATS Check → generated CV PDF text + @veriworkly/ats-engine (local)
        ├─ history events → ap.history (job captured, CV/cover letter generated)
        └─ download PDF / copy text

Background service worker
  ├─ LLM_TEST
  ├─ LLM_GENERATE_CV
  └─ LLM_GENERATE_COVER_LETTER

Dashboard
  ├─ ProfileSection (auto-saving profile + PDF import + link autofill)
  ├─ HistorySection (captured jobs + generated documents from ap.history)
  └─ SettingsSection (provider/key/language + data export/import)
```

Setup order is model provider/API key first, then profile. The background worker handles model calls and connection tests for the side panel and settings. Profile imports run in the dashboard extension page: link imports request host permission for the pasted origins, open each URL in a background tab, extract visible page text with `chrome.scripting`, close the tab, and send the text to the configured model for structuring. Profile details and item edits open in dialogs and auto-save to local storage.

## UI

- Material UI 9 for app chrome: AppBar, Card, TextField, Select, ToggleButtonGroup, Dialog, Accordion, Alert, Chip, LinearProgress.
- Shared theme in `src/ui/theme.ts`; all UI uses Material UI components directly with `sx` and theme overrides (no custom CSS file or HTML wrapper components).
- All illustrations use local SVG files in `public/illustrations/` sharing one flat cobalt-tinted/ink outline style derived from the app tokens and a consistent `120 × 96` render size for loading, empty, and setup states. Details are in [`ASSETS.md`](./ASSETS.md).
- Alerts use minimal Material icons (`InfoOutlined`, `WarningAmberOutlined`, `ErrorOutlineOutlined`, `CheckCircleOutlineOutlined`) with a space-between layout and right-aligned action.
- Form fields integrate validation through MUI `error`/`helperText` states, inline error messages on blur, and full-form validation on save.
- Buttons keep functional Material icons (download, preview, copy, delete).
- Dialogs use Material UI `Dialog` directly: profile details, profile items (role, education, project, certification, language), model configuration, import confirmation, delete confirmations, regenerate confirmation, and profile-link autofill all have enter/exit transitions and inline validation. Skills and tech use Material UI `Autocomplete` multi-select inputs. Profile changes auto-save; settings edits save from the model dialog; CV and cover-letter edits persist through explicit Save buttons. Loading and splash states show a Material UI spinner with simple text.

## Messaging

`src/lib/messaging.ts` registers a `chrome.runtime.onMessage` handler and wraps responses as `{ ok: true, data } | { ok: false, error, code? }`.

Content requests (`src/lib/messages.ts`):

| Type | Direction | Purpose |
| --- | --- | --- |
| `PING` | UI → content | Check adapter presence |
| `GET_JOB` | UI → content | Extract current job detail context |

Runtime requests (UI → background):

| Type | Purpose |
| --- | --- |
| `GET_KEY_STATUS` | Local API key presence |
| `LLM_TEST` | Test configured model provider |
| `LLM_GENERATE_CV` | Generate tailored CV/resume only |
| `LLM_GENERATE_COVER_LETTER` | Generate tailored cover letter only |

## Storage

`src/lib/storage.ts` uses `chrome.storage.local` for profile, settings, documents, diagnostics, and the API key.

| Key | Value |
| --- | --- |
| `ap.profile` | Master `Profile` |
| `ap.settings` | `Settings` (`llm`, `languageMode`) |
| `ap.documents` | `SavedDocuments[]` capped at 200, keyed by `jobId` with latest generated/edited CV and cover letter |
| `ap.history` | `HistoryEvent[]` capped at 500; captured jobs (`job_captured`, deduped per job) and generated documents (`cv_generated`, `cover_letter_generated`) with job snapshot, language, model, and timestamp |
| `ap.diagnostics` | Small capped diagnostic log for background errors |
| `ap.llmKey` | API key stored locally; never exported |

Export includes profile, settings, saved documents, and history; it never includes the API key. History writes use a dedicated serialized queue so concurrent CV/cover-letter generation cannot drop events.

## History

- `src/lib/storage.ts` exposes `getHistory`, `saveHistory`, `clearHistory`, `recordJobCaptured`, and `recordDocumentGenerated`. Job captures are deduplicated by `jobId`; generation events append newest-first and are capped by `STORAGE_LIMITS.history`.
- The side panel records a job capture when a new active job is detected (including manual capture) and records generation events after CV/cover-letter generation succeeds.
- `src/entrypoints/dashboard/sections/HistorySection.tsx` renders the dashboard **History** page with one collapsible job item per `jobId` and collapsible sub-items for **Cover letter**, **CV / Resume**, and **Job capture**. CV and cover-letter sub-items render the saved document preview (`CvPreview` / `LetterPreview`) with **Open PDF** and download actions using the shared `pdf.ts` builders; the job capture sub-item shows the captured metadata, saved job description when present, and an external job link. A search input filters jobs by title or company (all query words must match). Also includes 25-job pagination, empty/no-match states, and clear-history confirmation. Dashboard App loads `ap.documents` alongside `ap.history` and subscribes to both storage keys so previews update live.
- History is included in JSON export/import and removed by delete-all-data.

## LLM pipeline

- `src/lib/llm/client.ts` — OpenAI-compatible `chat/completions`, Bearer key, optional `response_format: json_object`, 90s default timeout (longer for generation), error mapping for auth/rate limits/credit/config issues. OpenCode endpoints receive `x-opencode-session`.
- `src/lib/llm/prompts.ts` — separate prompts for CV generation, cover letter generation, profile parsing (CV or links), and repair messages. Job descriptions and page text are delimited as untrusted data.
- `src/lib/llm/schema.ts` — Zod schemas for parsed profiles, generated CVs, and generated cover letters.
- `src/lib/profile-links.ts` — URL parsing, origin permission patterns, background-tab page extraction, and per-link error handling (sign-in walls, empty pages). Imported profile data is merged into the current draft so existing fields are preserved, and the profile auto-saves as changes are reviewed.
- `src/lib/llm/generate.ts`:
  - `validateCv` checks language, existing experience IDs, bullet counts, allowed skills, and invented four-digit years.
  - `validateCoverLetter` checks language, paragraph count, word-count target warnings, and invented years.
  - Both flows make one repair attempt if schema validation or fact-check validation fails.
  - Output language is resolved from the JD unless Settings forces `en`/`id`.

## ATS Check

The ATS Check card appears in the side panel once a CV exists, ahead of the CV editor:

- `src/lib/ats-pdf.ts` builds the exact CV PDF that would be downloaded, extracts its selectable text through the shared `pdf-import.ts` PDF.js helper, evaluates it, and runs the auto-fill loop. It adds cleaned missing requirement/keyword terms into `cv.skills`, saves the aligned CV, and re-evaluates until keyword gaps are cleared (100 job match in tested real/mock runs, above the 90 target).
- `src/lib/ats.ts` wraps `@veriworkly/ats-engine` (MIT, deterministic, offline) with the current job's title/description. It filters boilerplate requirement lines, builds a requirements-focused scoring posting from the engine's extracted requirements, maps the report into a compact UI model (scores, verdict, requirement status/evidence, missing keywords, parsing warnings, prioritized fixes), and formats/merges auto-fill keywords with sensible casing and deduplication.
- Indonesian CVs use a derived policy without the engine's English-only writing/action-verb rules. No CV, job description, or report data leaves the device.
- `src/entrypoints/sidepanel/components/AtsCheckCard.tsx` renders the result with Material UI, auto-fills and persists missing keywords, marks results stale when CV/profile/job inputs change, and allows a local re-run. Scores are an estimate of parseability and requirement coverage, not a shortlisting guarantee.
- `src/ui/AlertCloseButton.tsx` provides the shared MUI X-icon dismiss action used by alerts across the side panel and dashboard; alert copy is intentionally short.

## Adapters

`src/adapters/` exposes only job detail extraction:

- `types.ts` — `PlatformAdapter { id, matches, getJob }`.
- `base.ts` — `createAdapter(selector config)` for board-specific detail extraction, including fallback hooks for salary, employment type, location, and description.
- `dom.ts` / `jsonld.ts` — shared DOM text helpers and JSON-LD `JobPosting` merging.
- `generic.ts` — fallback heuristics + JSON-LD for manual capture / unsupported pages.
- `jobstreet.ts`, `glints.ts`, `linkedin.ts`, `kalibrr.ts`, `indeed.ts` — detail selectors and URL normalization. JobStreet supports both canonical detail pages and split-view drawers (including the logged-in homepage drawer whose URL stays on the landing page), scoping extraction to the visible drawer and resolving the canonical `/job/<id>` URL. Indeed supports legacy detail pages plus the React Native web split-view DOM (`vj-job-title`, `company-info-metadata`, `structured-job-summary`, `simple-job-description-html`), resolving the canonical `/viewjob?jk=<id>` URL from the visible job region.
- `content-handler.ts` — handles `PING` and `GET_JOB` only.

Extraction priority: platform selectors → JSON-LD `JobPosting` → Open Graph/meta → visible heading + largest text block.

## PDF

`src/lib/pdf.ts` renders:
- `buildCvPdf(profile, cv, job)` — single-column ATS-friendly CV PDF.
- `buildCoverLetterPdf(profile, letter, job, headline?)` — matching cover letter PDF.

Both return a Blob/base64 and filename. `downloadPdf` downloads; `openPdf` opens a blob preview.

## Failure handling

- Missing key/profile → setup banner and disabled generation actions.
- LLM errors → alert message in side panel; no retry loop on auth/rate/config errors.
- Model returns invalid JSON or fact-check errors → one repair retry, then a clear error alert.
- No content script / unsupported page → empty state with manual capture fallback.
- Missing generated docs for a job → generate actions remain available; saved docs reload when returning to the same job URL.
- No submit, no apply click, no form filling, no remote code execution.
