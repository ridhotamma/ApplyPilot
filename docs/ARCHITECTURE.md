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
        ├─ useActiveJob → extract job + load saved documents for job id
        ├─ Generate CV/Resume → background LLM_GENERATE_CV
        ├─ Generate cover letter → background LLM_GENERATE_COVER_LETTER
        ├─ edit/preview (React state + storage)
        └─ download PDF / copy text

Background service worker
  ├─ LLM_TEST
  ├─ LLM_GENERATE_CV
  ├─ LLM_GENERATE_COVER_LETTER
  └─ LLM_PARSE_CV

Dashboard
  ├─ ProfileSection (profile + PDF import)
  └─ SettingsSection (provider/key/language + data export/import)
```

The background worker handles short extension requests: model calls, test connection, and CV PDF parsing. LLM calls keep the worker alive while in flight.

## UI

- Material UI 9 for app chrome: AppBar, Card, TextField, Select, ToggleButtonGroup, Dialog, Accordion, Alert, Chip, LinearProgress.
- Shared theme in `src/ui/theme.ts`; layout helpers and document preview styles in `src/ui/styles.css`.
- All state visuals use local SVG illustrations in `public/illustrations/` sharing one flat light-blue/black outline style and a consistent `120 × 96` render size: loading, empty states, setup panels, and alert icons. Details are in [`ASSETS.md`](./ASSETS.md).
- Buttons keep functional Material icons (download, preview, copy, delete).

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
| `GET_KEY_STATUS` | Local/session API key presence |
| `LLM_TEST` | Test configured model provider |
| `LLM_PARSE_CV` | Parse CV text into profile fields (PDF import) |
| `LLM_GENERATE_CV` | Generate tailored CV/resume only |
| `LLM_GENERATE_COVER_LETTER` | Generate tailored cover letter only |

## Storage

`src/lib/storage.ts` uses `chrome.storage.local` and optional `chrome.storage.session` for a session-only API key.

| Key | Value |
| --- | --- |
| `ap.profile` | Master `Profile` |
| `ap.settings` | `Settings` (`llm`, `languageMode`) |
| `ap.documents` | `SavedDocuments[]` capped at 200, keyed by `jobId` with latest generated/edited CV and cover letter |
| `ap.diagnostics` | Small capped diagnostic log for background errors |
| `ap.llmKey` / `ap.llmKeySession` | API key in local or session storage |

Export includes profile, settings, and saved documents; it never includes the API key.

## LLM pipeline

- `src/lib/llm/client.ts` — OpenAI-compatible `chat/completions`, Bearer key, optional `response_format: json_object`, 90s default timeout (longer for generation), error mapping for auth/rate limits/credit/config issues. OpenCode endpoints receive `x-opencode-session`.
- `src/lib/llm/prompts.ts` — separate prompts for CV generation, cover letter generation, CV parsing, and repair messages. Job descriptions are delimited as untrusted data.
- `src/lib/llm/schema.ts` — Zod schemas for parsed CVs, generated CVs, and generated cover letters.
- `src/lib/llm/generate.ts`:
  - `validateCv` checks language, existing experience IDs, bullet counts, allowed skills, and invented four-digit years.
  - `validateCoverLetter` checks language, paragraph count, word-count target warnings, and invented years.
  - Both flows make one repair attempt if schema validation or fact-check validation fails.
  - Output language is resolved from the JD unless Settings forces `en`/`id`.

## Adapters

`src/adapters/` exposes only job detail extraction:

- `types.ts` — `PlatformAdapter { id, matches, getJob }`.
- `base.ts` — `createAdapter(selector config)` for board-specific detail extraction.
- `dom.ts` / `jsonld.ts` — shared DOM text helpers and JSON-LD `JobPosting` merging.
- `generic.ts` — fallback heuristics + JSON-LD for manual capture / unsupported pages.
- `jobstreet.ts`, `glints.ts`, `linkedin.ts`, `kalibrr.ts`, `indeed.ts` — detail selectors and URL normalization.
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
