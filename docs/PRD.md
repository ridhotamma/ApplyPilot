# Product Requirements — ApplyPilot v0.2

## Summary

ApplyPilot is a local-first Chrome extension that reads the job detail page the user is viewing and generates a tailored CV/resume and cover letter from a structured master profile. The user downloads or copies the generated documents and applies manually on the job page.

## Problem

Tailoring a CV and cover letter for every job is repetitive, and generic auto-appliers send low-quality applications while automating actions users should control. ApplyPilot speeds up document tailoring without touching application forms or submitting anything.

## Core flow

1. User opens a job detail page.
2. User opens the ApplyPilot side panel.
3. Extension extracts the job title, company, location, salary, posting date, and full job description.
4. User clicks **Generate CV/Resume**.
5. User clicks **Generate cover letter**.
6. AI generates each document separately from profile facts and the job description.
7. User reviews/edits either document, previews it, downloads the PDF, or copies the cover letter text.
8. User uploads/pastes the documents on the job application page manually and submits.

## Scope

### In scope

- Setup order: AI model provider/API key first, then profile.
- Structured master profile with experience, education, skills, projects, certifications, languages, and links; profile details and items edit in dialogs and auto-save.
- AI profile autofill from CV PDFs and profile links (LinkedIn, personal website, portfolio, Cake.me) into an editable, auto-saving draft.
- CV PDF import into the profile (local PDF text extraction + model structuring).
- Model provider settings (OpenAI, OpenRouter, Gemini, Command Code, OpenCode Go, custom OpenAI-compatible) with local-only API key storage on the device.
- Output language setting: auto from JD, English, or Bahasa Indonesia.
- Job detail extraction on JobStreet, Glints, LinkedIn, Kalibrr, Indeed, plus manual capture fallback.
- Separate CV/resume generation and cover letter generation.
- Fact validation: no invented employers, dates, degrees, certifications, skills, metrics, or years; missing requirements become gaps.
- Editable CV and cover letter previews.
- Downloadable ATS-friendly PDFs and clipboard copy for the cover letter.
- Per-job local document persistence.
- Local export/import of profile, settings, and saved documents.
- Consistent cobalt-tinted/ink outline illustrations for empty, loading, and setup states; minimal Material icons for alerts.

### Out of scope / removed

- Auto-apply or Apply button clicking.
- Form detection or form filling.
- Automatic file upload or attachment injection.
- External ATS handoff or application pipeline tracking.
- Job search scanning, saved searches, shortlists, fit scoring, daily caps, duplicate warnings.
- Auto-submit (never).

## Requirements

- **R1 Facts only:** profile is the sole source of truth; validation rejects unknown experience IDs, new years, and extra bullets; unknown skills are removed with a warning.
- **R2 Separate generation:** CV and cover letter have separate prompts, schemas, validation, buttons, and saved state.
- **R3 Manual handoff:** generated outputs can be downloaded as PDFs or copied as text; extension never writes into the job page form.
- **R4 Local first:** only calls configured LLM endpoint; API key never exported.
- **R5 Language:** documents generated in English or Indonesian according to setting/JD.
- **R6 Recovery:** model outputs get one repair attempt on schema or validation failure.
- **R7 Persistence:** returning to the same job URL restores its saved CV/cover letter drafts.

## Non-goals

- Being a spray-and-pray application bot.
- Bypassing platform controls or CAPTCHAs.
- Guaranteeing ATS parsing or interview outcomes.

## Disclaimer

Platform terms of service apply. Users are responsible for reviewing generated content and their manual submissions.
