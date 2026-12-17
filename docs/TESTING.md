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
| S1 | Dashboard loads | Profile and Settings tabs render without console errors; responsive layouts at 320, 375, 768, and 1440 widths without horizontal overflow; no Jobs/Applications/Overview |
| S2 | Setup order check | Model provider/API key step appears first, then Profile (dashboard and side panel) |
| S3 | Add provider + key, save, test | Success shows model and latency |
| S3b | Autofill profile from links | Button opens dialog for URLs; background tabs open pasted links; model fills editable profile draft; failures (e.g. LinkedIn login wall) surface as warnings |
| S3c | Dialogs, auto-save, and theme consistency | Edit details and Add/Edit role, education, project, certification, and language open focused dialogs with inline validation; skills/tech use MUI multi-select inputs; bullets preserve spaces and newlines; Add language sits beside Add certification; deletes confirm via the shared dialog; profile changes auto-save with no bottom Save button; model settings open in a transition dialog with Test connection and Save actions; form inputs share consistent sizing and concise hints (max two lines); CV and cover letter keep explicit Save buttons |
| S3d | Confirmation dialogs | Profile item deletion, delete all data, import data overwrite, and regenerate documents all use the shared confirmation dialog |
| S2b | Fill profile fields | Changes save automatically; reload persists |
| S4 | Open a job detail page + side panel | Job title, company, location/salary, language, and extracted description appear |
| S5 | Generate CV/Resume | Corresponding button shows loading spinner/text (no duplicate top loader); CV card appears with headline, summary, skills, bullets, gaps; no auto-apply action |
| S6 | Generate cover letter | Generates independently; corresponding button shows loading spinner/text; card appears with greeting, paragraphs, closing, word count |
| S6b | ATS Check | Above the CV card, click **Run ATS check**; auto-fills missing keywords into Skills, persists them, shows readiness/job-match scores ≥ 90 with no missing keywords, parsed ATS fields, requirement coverage/evidence, and top fixes; editing the CV marks the result stale and **Run again** refreshes it |
| S6c | Alerts | All alert messages are short and use the circular X icon button to dismiss (no text Dismiss button) |
| S7 | Edit and regenerate either | Edits save; regenerate replaces only that document |
| S8 | Download PDFs | CV and cover letter PDFs download with expected filenames and selectable text |
| S9 | Copy cover letter | "Cover letter copied to clipboard." |
| S10 | Reload side panel on same job | Saved CV and cover letter restore from local storage |
| S11 | Export/import | JSON excludes API key; profile, settings, and saved documents restore |
| S12 | Manual-only check | Side panel contains no Apply/Fill button; content script has no apply/fill handlers |
| S13 | History | Dashboard History page shows one collapsible job item per job from `ap.history` with collapsible **Cover letter**, **CV / Resume**, and **Job capture** sub-items; generated documents are previewable/openable/downloadable; search filters by job title/company; show-more pagination and clear-history confirmation work; export/import includes history |

## 3. JobStreet verification (2026-12-15)

### Split-view drawer verification (2026-12-16)

- Search page: `https://id.jobstreet.com/id/software-engineer-jobs`, clicked a job card.
- URL switched to `?jobId=96460481&type=standard` and the job detail rendered in the split-view drawer.
- `GET_JOB` returned title, company, location, salary, work type, description, and canonical URL `https://id.jobstreet.com/id/job/96460481`.
- Selecting a second drawer job returned the new job with its own canonical URL.

### Detail page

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

## 3b. Profile autofill from links verification (2026-12-16)

Tested in Chrome for Testing 159 with OpenCode Go (`deepseek-v4.1-flash`):

- Setup screen showed **1. Model provider & API key** before **2. Profile**.
- After configuring the key, pasted profile links:
  - `https://www.linkedin.com/in/ridho-t-a1866719a/`
  - `https://ridhotamma.com/`
  - `https://www.cake.me/resumes/ridho-tamma?locale=id`
- Personal website and Cake.me loaded in background tabs; LinkedIn redirected to a sign-in page and was reported as a warning without blocking the other links.
- Model structured the draft profile:
  - 6 experience entries
  - 1 education entry
  - 8 projects
  - 44 skills
  - 2 languages
  - contact, headline, summary, and portfolio link populated
- Draft auto-saves and persists after reload.

## 3c. Glints and Kalibrr live verification (2026-12-16)

- Glints: `https://glints.com/id/opportunities/jobs/senior-full-stack-developer/7b0e7701-d5b2-4218-879d-9220a78aafdd`
  - Extracted `Senior Full Stack Developer`, `PT Uniccm Consulting Indonesia`, `Jakarta Selatan, DKI Jakarta, ID`, salary, and full description.
  - Scoped extraction to the main content container and relied on JobPosting JSON-LD for accurate location.
- Kalibrr: `https://www.kalibrr.com/c/m2-0-communications-inc/jobs/276875/pr-account-manager-3`
  - Extracted `PR Account Manager`, `M2.0 Communications Inc.`, `Quezon City, Philippines`, and full description.
  - Added support for the Angular `kb-job-page` DOM (`h1`, inline company heading, `/job-board/l/` location links, `/job-board/t/` work type links).

## 3d. JobStreet and Indeed split-view verification (2026-12-16)

- JobStreet logged-in homepage drawer (Browser MCP):
  - URL stayed `https://id.jobstreet.com/?icmpid=js_global_landing_page` while the visible drawer showed `Web Developer`, `Armada Indonesia Mandiri (Baramulti Marine Group)`, `Jakarta Pusat, Jakarta Raya`, `Full time`, and a 1,562-character description.
  - Apply link resolved to canonical `https://id.jobstreet.com/id/job/96281918`.
- JobStreet extension flow (unpacked build):
  - On `https://id.jobstreet.com/id/software-engineer-jobs`, the side panel first showed the stale "Could not read this job page" state, then updated automatically when the drawer opened.
  - `GET_JOB` returned `Software Engineer`, `GriyaNet Indonesia`, `Kabupaten Malang, Jawa Timur`, salary, description, and canonical `https://id.jobstreet.com/id/job/96460481`.
- Indeed split-view (Browser MCP + unpacked build):
  - Logged-in homepage `https://id.indeed.com/?r=us` drawer: `Front End Developer (BSD Tangerang- JOIN ASAP)`, `PT Platinumetrix Global Inovasi`, salary `Rp. 6.000.000 - Rp. 11.000.000 a month`, employment type `Contract`, location `Jakarta`, 970-character description, canonical `https://id.indeed.com/viewjob?jk=42da94eec7d80f7d`.
  - Search split view `https://id.indeed.com/jobs?q=front+end+developer&l=Jakarta`: side panel loaded the first selected job, then switched to the second selected job (`Front End Developer (Next.js) – Banking`, `PT INTIKOM BERLIAN MUSTIKA`, `Jakarta`, `Rp. 10.000.000 - Rp. 12.000.000 a month`, `Contract`, 1,770-character description, canonical `https://id.indeed.com/viewjob?jk=0e75c6bbdfd9949a`).
- Same-URL polling regression (mocked Indeed split-view drawer): with the job tab URL unchanged, the stale "Could not read this job page" state cleared as soon as a drawer appeared, and switching to a second job updated the side panel again.

## 3e. ATS Check verification (2026-12-17)

- Unpacked extension, mocked JobStreet detail page + saved CV fixture:
  - ATS Check card rendered above the CV editor; **Run ATS check** read the generated PDF text locally and auto-filled 3 missing keywords (`Communication`, `Teamwork`, `CI/CD`) into Skills.
  - Result after auto-fill: readiness `100/100`, job match `100/100`, verdict `Strong`, `29/29` checks passed, `277` words, `3` roles / `13` skills, requirement coverage `6 met`, **no missing keywords**, no error alerts.
  - Expanding requirement coverage showed evidence lines; editing the CV summary displayed the stale-result warning (`CV changed. Run again.`), and **Run again** refreshed the result with the edited summary.
  - Clicking **Download CV PDF** showed the short notice `CV PDF downloaded.`; the dismiss action rendered as a single `Dismiss` icon button with no text Dismiss button and removed the alert on click.
- Live JobStreet Petrolink Senior Web Developer page (`https://id.jobstreet.com/id/job/96212302`) with the same fixture CV:
  - ATS Check auto-filled 15 missing keywords into Skills and persisted the CV.
  - Result after auto-fill: readiness `98/100`, job match `100/100`, verdict `Strong`, requirement coverage `11 met`, **no missing keywords**, `3` roles / `25` skills, no error alerts.
- Unit tests cover posting construction, boilerplate filtering, requirement evidence/statuses, Indonesian policy selection, keyword auto-fill formatting/deduplication and ≥ 90 score after alignment, empty input handling, and input-change signatures.

## 3f. History verification (2026-12-17)

- Dashboard History page with seeded `ap.history` + `ap.documents`:
  - Sidebar shows **History**; page renders `Activity history`, `Grouped by job · stored locally`, one collapsible job item per job, and a `Search job or company` input.
  - Expanding a job reveals collapsible **Cover letter**, **CV / Resume**, and **Job capture** sub-items. Expanding CV / cover letter shows the saved document preview plus **Open PDF** and download buttons; expanding **Job capture** shows captured metadata, saved description, and **Open job posting**.
  - Search matches job title/company terms and shows `No matching jobs.` when nothing matches.
  - Mobile `375px` viewport has `0px` horizontal overflow.
  - Clear history confirmation empties `ap.history`, shows `No history yet`, and displays `History cleared.`.
- Unpacked extension end-to-end recording with mocked JobStreet page and mocked LLM responses:
  - Capturing the job wrote one deduplicated `job_captured` event (`Senior Backend Engineer`, `PT Example Indonesia`, `jobstreet`, canonical URL).
  - Generating CV added `cv_generated` with `language: en` and `model: gpt-4.1-mini`.
  - Generating cover letter added `cover_letter_generated` with the same job snapshot/language/model.
  - Dashboard History page displayed all three events; `ap.documents` still contained both generated documents.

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
