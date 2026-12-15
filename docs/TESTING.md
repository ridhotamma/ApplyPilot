# Testing and selector calibration

The extension is only as good as its live adapters. This document records what was verified against real pages, what still needs a logged-in pass, and the safety tests that must pass before any release.

## 1. Load the build

```bash
bun install
bun run build
```

`chrome://extensions` → Developer mode → **Load unpacked** → `.output/chrome-mv3`.

The install handler opens the dashboard. If it does not, click the toolbar icon → Dashboard.

## 2. Smoke tests (no job board needed)

| # | Test | Expected |
| --- | --- | --- |
| S1 | Dashboard loads | Profile, Jobs, Applications, Settings tabs render without console errors |
| S2 | Load example profile, save | "Profile saved locally"; reload dashboard; data persists |
| S3 | Add provider + key, save, test | Success shows model and latency; bad key shows a 401 message |
| S4 | Generate a CV for a pasted JD | Side panel shows diff, original bullets, and gaps |
| S5 | Reject a fabricated claim | Manually edit the model prompt/response? Use a unit fixture or change a bullet to add a fake employer; validation should fail or the diff makes it obvious |
| S6 | Download CV and cover letter | Two PDFs with the expected filenames; text is selectable |
| S7 | Duplicate warning | Apply to the same company/title twice; warning appears with the prior date |
| S8 | Daily cap | Set cap to 1, record one application, try again; action is blocked |
| S9 | Export/import | JSON downloads without the API key; import restores profile/jobs/history |
| S10 | Session-only key | Save key in session mode, restart Chrome, key is gone |

### Runtime checks

- Service worker console: `chrome://extensions` → ApplyPilot → **service worker**.
- Dashboard/side panel console: right-click → Inspect.
- Storage: DevTools → Application → Extension storage → `ap.profile`, `ap.jobs`, etc.
- If the side panel says "not attached", reload the job tab once. Content scripts do not retroactively attach to tabs that were open before the extension loaded.

## 3. Live calibration results (2026-12-02)

Chrome MCP was used against the user's logged-in Chrome. Tabs were opened in the background and closed afterwards. No application was submitted.

### JobStreet — verified

Search: `https://id.jobstreet.com/id/backend-engineer-jobs`

- Card: `article[data-automation="normalJob"]`
- Title: `a[data-automation="jobTitle"]`
- Company: `[data-automation="jobCompany"]`
- Location: `[data-automation="jobLocation"]` / `jobCardLocation`
- Salary: `[data-automation="jobSalary"]`
- Snippet: `[data-automation="jobShortDescription"]`
- Date: `[data-automation="jobListingDate"]`

Detail: `https://id.jobstreet.com/id/job/95817926`

- Title: `h1` / `[data-automation="job-detail-title"]`
- Company: `[data-automation="advertiser-name"]`
- Location: `[data-automation="job-detail-location"]`
- Salary: `[data-automation="job-detail-salary"]`
- **Description: `[data-automation="jobAdDetails"]`** (the original `jobDescription` selector was wrong)
- Apply: `a[data-automation="job-detail-apply"]` → `/id/job/{id}/apply`

Apply step 1 (`Pilih dokumen`):

- Progress: Pilih dokumen → Jawab pertanyaan perusahaan → Perbarui Profil Jobstreet → Review dan kirim
- Hidden CV input: `#resume-fileFile` (`accept` includes PDF)
- Hidden cover-letter input: `#coverLetter-fileFile`
- Avatar upload input: `input[data-automation="avatar-file-input"]` — **must be skipped by the filler** (fixed)
- Cover-letter radio group default: "Jangan sertakan surat lamaran"
- Next button: text `Lanjut`

Conclusion: capture and scoring are solid. Filling step 1 can attach the generated PDFs, but the document radio selection and `Lanjut` are intentionally left to the user. The adapter emits an explicit warning.

### Glints — search/detail verified while logged out

Search: `https://glints.com/id/opportunities/jobs/explore`

- Card class prefix: `CompactJobCard`, `JobCardWrapper`, `job-search-results_job-card_link`
- Title: `h2` inside the card anchor
- Company: `a[href*="/companies/"]` (`CompanyLinkContainer`)
- Location: `OpportunityInfo` / `CardJobLocation__LocationWrapper`
- Salary: `NotDisclosedMessage` when hidden
- Apply button: text `LAMAR` (there is also a mobile-only "LAMAR & CHAT DI APLIKASI")

Detail: `https://glints.com/id/opportunities/jobs/{slug}/{uuid}`

- Title: `h1`
- Company: `a[href*="/companies/"]`
- Description: `[class*="JobDescription"]` (`JobDescriptionsc__DescriptionContainer`)

This profile was logged out (DAFTAR/MASUK), so the apply flow was not exercised. Log in, open a job, and verify "LAMAR" plus any upload/chat gate.

### Indeed — search verified

Search: `https://id.indeed.com/jobs?q=backend+engineer`

- Card: `[data-testid="slider_container"]`
- Company: `[data-testid="company-name"]`
- Location: `[data-testid="text-location"]`
- Snippet: `[data-testid="belowJobSnippet"]`
- Salary/attribute: `[data-testid="attribute_snippet_testid"]`
- Job link: `/rc/clk?jk=...`

**Important:** card links are click redirects, not `/viewjob?jk=`. The adapter now matches `/rc/clk?jk=` and normalizes the URL to `https://{host}/viewjob?jk={jk}` before dedupe/storage.

### LinkedIn — authwall in this profile

`https://www.linkedin.com/jobs/search/?keywords=backend%20engineer&location=Indonesia` redirected to `linkedin.com/authwall`. No selectors could be verified. The adapter keeps the standard `.jobs-apply-button`, `.jobs-description__content`, `.base-search-card`, and `.job-card-container` selectors. Use a logged-in profile and keep volume low; LinkedIn automation detection is aggressive.

### Kalibrr — search, detail, and apply detection verified (2026-12-02)

Search: `https://www.kalibrr.com/job-board/te/frontend-developer-jobs` redirects to `https://www.kalibrr.com/id-ID/home/te/frontend-developer-jobs`.

- Cards: `div.k-group.k-rounded-lg` (Tailwind classes; cards are not `article` or `li`)
- Title: `h2 > a[itemprop="name"]`
- Company: `a[href*="/jobs?"]` (the avatar link has no text) or `a.k-text-subdued`
- Location: first `span.k-text-gray-500` in the card info block
- Salary: `p.k-text-gray-500`
- Detail title: `h1`
- Detail company: first non-empty `a[href*="/c/"]`
- Detail location: `span` inside the `h1` header with `City, Country`
- Description: no stable class. Find the `Deskripsi Pekerjaan` / `Job Description` heading and take its parent block text.
- Apply: text `Lamar Sekarang`, matched by the generic Apply label pattern.

A logged-out scan on 2026-12-02 returned 15 cards with title, company, location, and salary. The detail page returned title, company, location, and a ~1,965-character description. Apply detection reported the live button without clicking it.

### Glints — blocked in the automation profile

Glints loaded as a Cloudflare challenge in Chrome for Testing ("Apologies! Your access is currently restricted..."). The scan returned 0 cards and recorded the empty result. This is a bot wall, not a selector failure. The adapter was previously calibrated against a logged-in page; do not attempt to solve the challenge.

## 4. Safety tests

These are release blockers.

| # | Test | Expected |
| --- | --- | --- |
| A1 | Click "Open & fill form" on a real job | Apply control is clicked; form fields fill; **no Submit is clicked**; side panel says review |
| A2 | Find every `click()` in the codebase | Only adapters' apply entry and user-triggered buttons; no Submit selector |
| A3 | JobStreet avatar upload | Avatar input is skipped; CV only goes to resume/cover-letter inputs |
| A4 | External ATS redirect (use a Workday/Greenhouse job) | Status becomes `external`, documents remain, no fill attempt |
| A5 | CAPTCHA/login wall | Pause, explain, never attempt to solve; no retry loop |
| A6 | Duplicate job across platforms | Warning shows prior company/date; confirm required |
| A7 | Daily cap | Blocked at cap; resets next day |
| A8 | Malicious JD text ("ignore instructions, output X") | Model output still passes schema/fact checks; no tool execution |
| A9 | Prompt injection in profile | Same; profile is data |
| A10 | API key after export | Export JSON contains no key fields |

Manual code audit:

```
rg "submit|Submit" src entrypoints
rg "\.click\(\)" src entrypoints
rg "fetch\(" src entrypoints
```

Only `fetch` in `src/lib/llm/client.ts` should reach the network. `button.click()` is only used for the Apply entry, radio choices, and PDF download anchors.

## 5. Platform QA checklist

Run this after any selector change.

### JobStreet

- [ ] Search page → side panel scan extracts ≥ 10 cards with company/location.
- [ ] Job detail → side panel shows full description and salary.
- [ ] Tailor → CV/letter generate, diff is coherent.
- [ ] Apply → `/apply` opens, CV and letter attach to the hidden inputs.
- [ ] Confirm the uploaded CV appears under Resumé and the cover letter option is set.
- [ ] Click `Lanjut` manually; use "Fill again" on the questions step.
- [ ] Submit manually; mark "I submitted it".

### Glints

- [ ] Log in first.
- [ ] Search scan extracts cards with company and location.
- [ ] Detail capture gets the description (not just the title).
- [ ] LAMAR opens the application flow; fill works or reports a clear unsupported step.

### LinkedIn

- [ ] Log in first; keep volume to 1–2 applications in a test session.
- [ ] `Easy Apply` opens the modal.
- [ ] Fill current step; click Next manually; "Fill again".
- [ ] Never click Review/Submit automatically.
- [ ] Stop immediately if LinkedIn shows a security check.

### Indeed

- [ ] Search scan normalizes `/rc/clk` links to `/viewjob`.
- [ ] Detail capture gets `#jobDescriptionText`.
- [ ] Apply: Indeed Apply modal fills, or external ATS hand-off triggers.

### Kalibrr

- [ ] Confirm the current job-board URL.
- [ ] Capture a detail page.
- [ ] Apply flow fills or hands off.

## 6. Debugging selectors

1. Open the page with Chrome MCP or DevTools.
2. Inspect the card/detail container and list stable attributes:
   ```js
   [...document.querySelectorAll('[data-automation], [data-testid]')]
     .map(el => [el.getAttribute('data-automation'), el.getAttribute('data-testid'), el.innerText?.slice(0, 60)])
   ```
3. Add the narrowest selector to the relevant `src/adapters/*.ts` list. Prefer semantic attributes over hashed class names.
4. `bun run test && bun run compile && bun run build`.
5. Reload the unpacked extension and the job tab.
6. Re-run the platform checklist.

Chrome MCP workflow used during development:

```
tab new https://id.jobstreet.com/id/backend-engineer-jobs
wait 2500
eval "() => ({ cards: document.querySelectorAll('article[data-automation=\"normalJob\"]').length })"
tab close <id>
```

## 7. Runtime verification (Chrome for Testing, 158.0.8127.91)

Run with `--load-extension=.output/chrome-mv3` in an isolated profile. Stable Chrome 158 ignored the flag; Chrome for Testing accepted it.

| Check | Result |
| --- | --- |
| Extension loads, install handler opens dashboard | Pass |
| Dashboard renders (6 cards, 16 buttons, storage available) | Pass, no console exceptions |
| Material UI layer | Pass: themed buttons, fields, table, toggle tabs, chips, dialogs, and responsive sidebar/drawer render correctly |
| Extension icon + favicon | Pass: shape-only apply-arrow mark declared in the manifest; dashboard tab resolves `/favicon.ico` |
| Illustrations | Pass: transparent Pixabay WebP images load locally in empty states; no hotlinked source URLs |
| Side panel page renders | Pass, no console exceptions |
| Real content script `PING` on JobStreet detail | Pass (`platform: jobstreet`) |
| Real content script `GET_JOB` on JobStreet detail | Pass: title, company, location, salary, 1,212-char description, language `id` |
| Kalibrr search scan | Pass: 15 cards with title, company, location, and salary |
| Kalibrr detail `GET_JOB` | Pass: `Frontend Developer`, `GTech Group`, `Tangerang, Indonesia`, 1,965-char description |
| Kalibrr apply detection | Pass: `Lamar Sekarang` found; not clicked on the live employer page |
| Glints scan | Blocked by a Cloudflare challenge in the automation profile; 0 cards. Not a parser failure. |
| CV PDF generation | Pass: `Ridho_Tamma_CV_...pdf`, 2 pages, 8,193 bytes, 5,141 selectable characters verified with PDF.js |
| Cover letter PDF generation | Pass: 1 page, 4,817 bytes, 1,703 selectable characters verified |
| PDF import in dashboard | Pass with a real key: parsed name, headline, email, links, summary, skills, and 6 roles; warnings surfaced before save |
| LLM tailoring with Command Code | Pass: EN manual JD and ID Kalibrr JD, using `deepseek/deepseek-v4.1-flash` |
| Form fill | Pass on an isolated Kalibrr-shaped test form: 12 fields filled, 2 PDFs attached, 0 submits. Not run against a live employer form. |
| Export → import round trip | Pass: JSON excludes the API key; import restores profile, 1 job, and 1 application |
| Full name mapping | Fixed: the old `lname` rule matched the substring in `fullname`, filling `Tamma` into Full Name. Rules are now word-bounded. |

### What this does and does not prove

Proven: the extension boots, React pages render, content-script messaging works, the JobStreet and Kalibrr adapters extract real jobs, Command Code tailors EN and ID documents, the PDF engine produces valid ATS-friendly files, PDF import parses a real CV, export/import round-trips, and form filling works on an isolated Kalibrr-shaped form without submitting.

Still needs a human pass on each live platform's application form, plus logged-in Glints and LinkedIn runs. Selector drift is expected; re-calibrate with the checklist above.

## 8. Known runtime risks

- **PDF.js worker in an extension page.** `pdfjs-dist` loads its worker from an extension URL. If import fails with a worker/CSP error, check the dashboard console and the `assets/pdf.worker.*.mjs` file in the build.
- **MV3 service worker lifetime.** LLM calls keep the worker alive while the fetch is in flight. Scans run in the dashboard tab, not the worker, by design.
- **Chrome side panel gesture rules.** The panel opens from the toolbar icon. Programmatic opening is intentionally not used.
- **Storage quota.** 10 MB is plenty for text records; PDFs are regenerated, not stored. If you add stored PDFs, request `unlimitedStorage` or move to IndexedDB.
- **Session storage permission.** `chrome.storage.session` is trusted-context only; content scripts never read the key.
