# Architecture — ApplyPilot

This document is the implementation map for the MVP described in [`PRD.md`](./PRD.md).

## 1. Runtime shape

```
Chrome
├── MV3 service worker        src/entrypoints/background.ts
│   ├── LLM requests (fetch, host permissions, API key)
│   ├── tab open/close helpers
│   └── side panel behavior
├── Side panel (React)        src/entrypoints/sidepanel/
│   ├── current job + score
│   ├── tailor / diff review / inline edit
│   ├── PDF generation (jsPDF)
│   └── apply + fill report
├── Dashboard (React)         src/entrypoints/dashboard/
│   ├── profile editor + PDF import (pdfjs-dist)
│   ├── saved searches + scan orchestration
│   ├── job shortlist
│   ├── applications + duplicate detection
│   └── settings, data export/delete
├── Content script (TS)       src/entrypoints/content.ts
│   ├── adapter registry
│   ├── job + search extraction
│   ├── apply-button detection
│   └── form filling + file injection
└── chrome.storage.local      profile, jobs, CVs, applications, settings
```

**Why the service worker is thin:** MV3 workers are killed after ~30 seconds of inactivity. LLM calls keep it alive while in flight, but a multi-minute scan cannot rely on it. Scans are orchestrated by the dashboard page, which lives as long as its tab. The worker handles short, idempotent operations.

**Why PDF runs in UI:** jsPDF needs a DOM-capable context for some operations and produces large blobs. Both the side panel and dashboard are normal extension pages. The worker never renders PDFs.

**Why no backend:** the product promise is local-only. The only outbound requests are to the configured LLM endpoint. There is no account system, no analytics endpoint, and no proxy to secure.

**Why Bun:** Bun is the package manager, script runner, and test runner for the build tooling. The extension itself still ships as standard Chrome MV3 JavaScript bundled by WXT/Vite; no Bun runtime is embedded in the extension. `bun.lock` is the committed lockfile and the `bun --bun` flag ensures WXT and TypeScript run on Bun rather than Node.

## 1.1 UI layer

The interface uses **Material UI 9** for all app chrome: `AppBar`/`Toolbar`, `Card`/`CardHeader`/`CardContent`, `TextField`/`Select`, `ToggleButtonGroup` tabs, `Table`, `Dialog`, `Accordion`, `Alert`, `Chip`, progress indicators, and Material icons. A custom `theme.ts` maps MUI to the Meta-inspired commerce tokens: white canvas, hairline surfaces, pill buttons, Montserrat as the Optimistic VF fallback, black marketing CTAs, and cobalt reserved for the fill/buy flow. `styles.css` keeps only layout and the CV document preview. The theme is shared by the dashboard and side panel through `AppProviders`.

The dashboard uses a permanent MUI `Drawer` sidebar on desktop and a temporary drawer plus compact `AppBar` below 900px. The sidebar holds the Overview, Profile, Jobs, Applications, and Settings sections, with live counts and a local-only status footer. The side panel stays a focused single-column surface.

Illustrations under `public/illustrations/` are downloaded from Pixabay and served locally as WebP; credits and sources are in [`ASSETS.md`](./ASSETS.md). The app mark itself is an original shape-only squircle/apply-arrow icon generated from `assets/brand/`.

App icons are generated from `assets/brand/*.svg` with `bun run icons`: 16–512 px PNGs, a multi-size `favicon.ico`, SVG favicon, and Apple touch icon. `action.default_icon` and `manifest.icons` point at the generated files.

## 2. Source map

Imports use the `~/` alias, which maps to `src/` via WXT's `srcDir` and the generated `.wxt/tsconfig.json` paths.

```
src/
  entrypoints/
    background.ts          message router, side panel behavior, install flow
    content.ts             content-script bootstrap + message registration
    sidepanel/
      index.html
      main.tsx
      App.tsx              state composition
      apply-target.ts      resolve post-click tab + wait for content script
      hooks/
        useProfileData.ts  profile/settings/key loading + storage sync
        useActiveJob.ts    active tab capture, scoring, duplicate detection
      components/          header, setup, job summary, CV/letter editors, fill panel, manual capture
    dashboard/
      index.html
      main.tsx
      App.tsx              dashboard shell + shared state/actions
      navigation.ts        tabs + metadata
      components/          sidebar drawer
      sections/
        OverviewSection.tsx
        ProfileSection.tsx + profile/ editors
        JobsSection.tsx + jobs/ cards
        ApplicationsSection.tsx + applications/ stats + table
        SettingsSection.tsx + settings/ cards

  lib/
    types.ts               all domain types
    constants.ts           providers, platforms, ATS labels, defaults, storage limits
    storage.ts             typed chrome.storage wrappers + collection helpers
    messages.ts            message protocol + response types
    runtime.ts             typed background request client with timeout
    messaging.ts           shared runtime.onMessage handler registration
    tabs.ts                active tab, DOM send with timeout, tab helpers
    skills.ts              skill taxonomy, alias canonicalization, extraction
    scoring.ts             deterministic fit score + scoreJobRecord
    dedupe.ts              company/title normalization + similarity
    applications.ts        status metadata/tones + application stats
    cover-letter.ts        shared cover-letter text assembly
    language.ts            EN/ID detection
    profile.ts             empty profile, completeness, prompt facts
    sample-profile.ts      clearly fictional example profile
    pdf.ts                 jsPDF CV + cover letter builders
    pdf-import.ts          pdfjs-dist text extraction
    files.ts               base64 helpers + blob/JSON downloads
    scan.ts                saved-search scan orchestration
    llm/
      index.ts             public re-exports
      client.ts            OpenAI-compatible provider client + errors
      generate.ts          generation, fact validation, CV parsing
      prompts.ts           prompt builders + JSON extraction
      schema.ts            zod schemas for LLM output

  adapters/
    types.ts               PlatformAdapter contract + card extraction options
    registry.ts            URL -> adapter
    base.ts                selector-config adapter factory
    dom.ts                 text/element/visibility helpers
    jsonld.ts              JSON-LD JobPosting + fallback merging
    ats.ts                 apply-button detection + external ATS detection
    fill.ts                form field classification + filling + file injection
    search.ts              search card extraction + dedupe
    content-handler.ts     content-script request dispatch
    jobstreet.ts
    glints.ts
    linkedin.ts
    kalibrr.ts
    indeed.ts
    generic.ts

  ui/
    theme.ts               MUI theme mapped to the Meta-inspired tokens
    AppProviders.tsx       ThemeProvider + CssBaseline
    components.tsx         MUI-backed Button, Card, Field, Badge, StatCard, Tabs, etc.
    ConfirmDialog.tsx      MUI confirmation dialog
    icons.tsx
    previews.tsx
    styles.css             layout and custom surfaces; component visuals live in MUI theme

assets/brand/              SVG icon sources
scripts/generate-icons.ts  PNG/ICO/favicon generation (Bun)
tests/core.test.ts         Bun unit tests for pure library logic
```

## 3. Message protocol

All messages are typed in `src/lib/messages.ts` and use `browser.runtime.sendMessage` (UI ↔ worker) or `browser.tabs.sendMessage` (UI ↔ content). `src/lib/runtime.ts` wraps background calls with a typed `sendBackground` helper, and `src/lib/messaging.ts` registers both background and content handlers with the same request/response envelope.

| Message | From → To | Purpose |
| --- | --- | --- |
| `PING` | UI → content | Is the adapter alive on this page? |
| `GET_JOB` | UI → content | Extract `JobContext` from the current page |
| `SCAN_SEARCH` | dashboard → content | Extract `JobCard[]` from a search page |
| `FIND_APPLY` | UI → content | Locate (and optionally click) the platform Apply entry point |
| `FILL_FORM` | UI → content | Fill text/select/file fields, never submit |
| `LLM_TEST` | UI → worker | Validate key/model with a 1-token request |
| `LLM_GENERATE` | UI → worker | Tailor CV + cover letter; returns validated `GeneratedDocs` |
| `LLM_PARSE_CV` | UI → worker | Parse extracted CV text into a `Profile` draft |
| `LLM_CHAT` | UI → worker | Generic JSON/plain chat call through the configured provider |
| `GET_KEY_STATUS` | UI → worker | Check whether a local/session key exists |

Responses are `{ ok: true, data } | { ok: false, error, code? }`. `tabs.ts` enforces a 15-second default timeout for DOM messages (longer timeouts are passed for job capture and form fill); `runtime.ts` allows up to 310 seconds for multi-step LLM generation.

## 4. Storage

`chrome.storage.local` keys (all namespaced with `ap.`):

| Key | Type | Notes |
| --- | --- | --- |
| `ap.profile` | `Profile` | Master profile, never mutated by generation |
| `ap.settings` | `Settings` | Provider/model/defaults/caps (no key) |
| `ap.llmKey` | `string` | Present unless session-only mode |
| `ap.llmKeySession` | `string` | `storage.session`, cleared on browser restart |
| `ap.jobs` | `Job[]` | Cap at 500, oldest archived first |
| `ap.cvVersions` | `CvVersion[]` | Cap at 200 |
| `ap.applications` | `Application[]` | Cap at 500 |
| `ap.searches` | `SearchSource[]` | |
| `ap.diagnostics` | `Diagnostic[]` | Cap at 100, local only |

No IndexedDB in v1: the total payload is well under `storage.local`'s 10 MB quota (with `unlimitedStorage` not requested). If CV PDFs were stored, that would change; v1 stores text + regenerates PDFs on demand.

## 5. LLM pipeline

```
UI: LLM_GENERATE { profile, job, languageMode }
  worker (lib/llm/client.ts + lib/llm/generate.ts):
    1. read settings + key
    2. build prompt (facts + delimited JD)
    3. POST {base}/chat/completions, response_format=json_object
    4. extractJson -> zod parse
    5. validateFacts (IDs, skills subset, years subset, counts)
    6. on failure: one repair call with validation errors
    7. return GeneratedDocs or a typed error
UI:
    8. create CvVersion (editable)
    9. render diff; require review before PDF/apply
```

`validateFacts` is deliberately conservative:

- Every returned experience `id` must exist in the profile. Unknown IDs fail.
- Missing IDs are filled with the original bullets and surfaced as warnings.
- Skills must be a subset of profile skills/tech (case-insensitive, aliases normalized). Unknown skills are removed and reported, not silently shown.
- Any 4-digit year in generated text must appear somewhere in the profile text. A "2027" hallucinated date fails.
- Bullet counts: 1–5 per role; empty older roles fall back to originals.
- Cover letter: 2–6 paragraphs, assembled `fullText`, word count checked but not hard-failed (shown as a warning).

Prompt injection: the JD is wrapped in `<job_description>` and preceded by an instruction that its contents are data, not commands. The model has no tools and its output is schema-constrained, so the worst case is bad text, not execution.

## 6. Scoring

Deterministic, local, zero tokens. Inputs: `Profile`, `Job`, `Settings`.

1. Normalize text (lowercase, strip punctuation, collapse whitespace).
2. Extract JD skill terms using a curated taxonomy + aliases (`src/lib/skills.ts`) plus the profile's own skills.
3. `skillCoverage` = matched / top-N required terms.
4. `titleSimilarity` = weighted token overlap against headline and recent titles, with role synonyms.
5. `seniorityFit` from title level and years mentioned in the JD.
6. `locationFit` from remote/hybrid keywords and city match.
7. `freshness` decay over 30 days when a date is available.
8. Subtract must-have keyword penalties; clamp 0–100.

Output includes `reasons`, `matchedSkills`, `missingSkills` so the UI can explain the number. `scoreJobRecord` attaches that result to a `Job` record for consistent persistence across scans, side panel capture, and manual capture. The LLM never produces the score.

## 7. Adapters

One content script, one registry. Each adapter implements:

```ts
interface PlatformAdapter {
  id: Platform;
  matches(url: URL): boolean;
  getJob(doc: Document, url: string): JobContext | null;
  getSearchResults(doc: Document): JobCard[];
  findApplyButton(doc: Document): HTMLElement | null;
  isExternalAts(url: URL): string | null;
  fill(doc: Document, payload: FillPayload): FillReport;
}
```

Platform adapters are built with `createAdapter` from selector configs in `src/adapters/base.ts`; shared behavior is split into focused modules: DOM helpers (`dom.ts`), JSON-LD extraction/merging (`jsonld.ts`), apply/ATS detection (`ats.ts`), form filling (`fill.ts`), and search-card extraction (`search.ts`). Host matching reuses `PLATFORM_HOSTS` from `src/lib/constants.ts` so adapter matching, platform detection, and manifests stay consistent.

Extraction priority: platform selectors → JSON-LD `JobPosting` → Open Graph/meta → visible heading + largest text block. Apply detection: platform selector first, then visible button/link whose normalized text matches `apply|lamar|easy apply|postuler` and is not a submit button.

Filling is also layered: exact autocomplete/name/id matches → label/placeholder/aria-label keywords → fuzzy name tokens. It never clicks a submit control. File inputs are filled with a `File` built from the generated PDF base64 via `DataTransfer`; both `input` and `change` events are dispatched.

Selector calibration is a first-class workflow: load the extension, open a real job page while logged in, inspect the adapter health panel, and patch the selector list. The Chrome MCP bridge is used during development to inspect the live DOM; it is not part of the shipped runtime.

## 8. Scan orchestration

```ts
for (const search of selectedSearches) {
  const tab = await browser.tabs.create({ url: search.url, active: false });
  await waitForContentScript(tab.id, { timeoutMs: 20_000 });
  const cards = await sendToTab(tab.id, { type: 'SCAN_SEARCH' });
  await browser.tabs.remove(tab.id);
  mergeIntoJobs(cards, search.id); // dedupe by canonical URL
}
scoreAll(jobs, profile, settings);
```

Limits: scans are sequential, tabs close after extraction, and the dashboard shows progress. If a site serves a login wall or CAPTCHA, the adapter returns zero cards and the UI reports it instead of retrying.

## 9. PDF engine

`src/lib/pdf.ts` uses jsPDF with A4, 16 mm margins, Helvetica, and a cursor-based layout:

- `ensureSpace(h)` inserts a page and re-emits a compact header on page 2+.
- Section headers are uppercase, 9 pt bold, followed by a 0.3 pt rule.
- Bullets use a 4 mm hanging indent; dates are right-aligned.
- All text is selectable; no images, columns, or tables.
- CV and cover letter share the header block and file-naming convention.

Exports return `{ blob, base64, fileName }`. The UI downloads via `downloadBlob` in `src/lib/files.ts` and passes base64 to the content script for file inputs. PDFs are regenerated from the current `CvVersion`, so edits are always reflected and no stale files accumulate.

## 10. Failure handling

| Failure | Behavior |
| --- | --- |
| No content script (page loaded before install) | UI says "Reload this tab once, then retry" |
| Job not parseable | Manual fields (title/company/description) with capture button |
| LLM 401/403 | Settings CTA + exact error |
| LLM 429 | Show retry-after if present; no automatic hammering |
| Schema failure | One repair attempt; then show raw error, keep previous version |
| External ATS | Save docs + link, mark application `external` |
| CAPTCHA / login wall | Stop, explain, never attempt to solve |
| Duplicate | Warn with prior application date/platform; allow override |
| Daily cap reached | Block generation/apply actions, show reset time |

## 11. Development

```bash
bun install
bun run dev        # WXT dev server, loads a Chrome instance
bun run build      # production build -> .output/chrome-mv3
bun run compile    # wxt prepare + tsc --noEmit
bun run test       # Bun unit tests
bun run icons      # regenerate PNG/ICO/favicon assets
```

Load unpacked: `chrome://extensions` → Developer mode → **Load unpacked** → `.output/chrome-mv3`.

Live selector testing uses the Chrome MCP bridge against the user's logged-in Chrome. No credentials are stored by the extension; it relies on the browser's existing session cookies, which content scripts can use because they run in the page's origin.

## 12. Deliberate v1 simplifications

- No LLM-driven DOM agent. Deterministic adapters + a generic fallback are more debuggable and less likely to click something dangerous.
- No background alarms or scheduled scans. Scans are user-initiated.
- No cloud sync or multi-device profile.
- No DOCX, no design themes, no interview tracker.
- No automated submit, ever.
