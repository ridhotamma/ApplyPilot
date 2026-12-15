# Testing and selector calibration

ApplyPilot only reads job detail pages and generates documents locally in the extension. It never fills forms, clicks Apply, uploads files, or submits.

## 1. Build and load

```bash
bun install
bun run test
bun run compile
bun run build
```

`chrome://extensions` → Developer mode → **Load unpacked** → `.output/chrome-mv3`.

The install handler opens the dashboard.

## 2. Smoke tests

| # | Test | Expected |
| --- | --- | --- |
| S1 | Dashboard loads | Profile and Settings tabs render without console errors; no Jobs/Applications/Overview |
| S2 | Fill profile fields, save | "Profile saved locally"; reload persists |
| S3 | Add provider + key, save, test | Success shows model and latency |
| S4 | Open a job detail page + side panel | Job title, company, location/salary, language, and extracted description appear |
| S5 | Generate CV/Resume | Button shows loading state; CV card appears with headline, summary, skills, bullets, gaps; no auto-apply action |
| S6 | Generate cover letter | Generates independently; card appears with greeting, paragraphs, closing, word count |
| S7 | Edit and regenerate either | Edits save; regenerate replaces only that document |
| S8 | Download PDFs | CV and cover letter PDFs download with expected filenames and selectable text |
| S9 | Copy cover letter | "Cover letter copied to clipboard." |
| S10 | Reload side panel on same job | Saved CV and cover letter restore from local storage |
| S11 | Export/import | JSON excludes API key; profile, settings, and saved documents restore |
| S12 | Manual-only check | Side panel contains no Apply/Fill button; content script has no apply/fill handlers |

## 3. JobStreet verification (2026-12-15)

Tested in Chrome for Testing 159 with the unpacked build.

- Search page was not used by the extension; directly opened a JobStreet detail page:
  `https://id.jobstreet.com/id/job/96123224`
- Extracted:
  - Title: `Lead Software Engineer, Backend - Business Platform`
  - Company: `PT Solusi Transportasi Indonesia`
  - Location: `Jakarta Raya`
  - Description: 4,894 characters from `[data-automation="jobAdDetails"]`
  - Language detected: `en`
- Side panel showed only manual-flow controls:
  - `Generate CV/Resume`
  - `Generate cover letter`
  - Manual upload note; no fill/submit controls
- With OpenCode Go (`deepseek-v4.1-flash`):
  - CV/resume generated in ~24s; no validation warnings
  - Cover letter generated independently in ~47s; 237 words
  - Both PDFs downloaded (~6 KB and ~5 KB) and persisted after reloading the side panel
- Apply flow was intentionally not automated. The test stopped at generated documents ready for manual upload.

## 4. Selector calibration

1. Open a job detail page in Chrome.
2. Inspect stable attributes:
   ```js
   [...document.querySelectorAll('[data-automation], [data-testid]')]
     .map(el => [el.getAttribute('data-automation'), el.getAttribute('data-testid'), el.innerText?.slice(0, 60)])
   ```
3. Patch `src/adapters/*.ts` detail selectors only.
4. Run `bun run test && bun run compile && bun run build`.
5. Reload the unpacked extension and the job tab.
6. Re-run smoke tests S4–S7.

## 5. Runtime checks

- Service worker console: `chrome://extensions` → ApplyPilot → service worker.
- Side panel/dashboard console: right-click → Inspect.
- Storage: DevTools → Application → Extension storage → `ap.profile`, `ap.settings`, `ap.documents`.
- If the side panel says it is not attached, reload the job tab once.

## 6. Safety principles

- No Submit, Apply, or form-fill code paths.
- No file upload injection into job pages.
- No CAPTCHA handling.
- Job descriptions are untrusted input; prompts delimit them as data.
- Validation prevents fabricated experience IDs, extra bullets, invented skills, and unknown years.
