import type {
  FillPayload,
  FillReport,
  JobCard,
  JobContext,
  PdfFile,
  Platform,
} from '../lib/types';
import { KNOWN_ATS, PLATFORM_HOSTS } from '../lib/constants';
import { detectLanguage } from '../lib/language';
import { canonicalUrl } from '../lib/util';

export interface PlatformAdapter {
  id: Platform;
  matches(url: URL): boolean;
  getJob(doc: Document, url: string): JobContext | null;
  getSearchResults(doc: Document): JobCard[];
  findApplyButton(doc: Document): HTMLElement | null;
  isExternalAts(url: URL): string | null;
  fill(doc: Document, payload: FillPayload): FillReport;
}

export function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

export function textOf(element: Element | null | undefined): string {
  if (!element) return '';
  return cleanText((element as HTMLElement).innerText ?? element.textContent);
}

export function blockTextOf(element: Element | null | undefined): string {
  if (!element) return '';
  return ((element as HTMLElement).innerText ?? element.textContent ?? '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function firstElement(
  doc: Document,
  selectors: string[],
): HTMLElement | null {
  for (const selector of selectors) {
    try {
      const element = doc.querySelector(selector);
      if (element instanceof HTMLElement) return element;
    } catch {
      // Ignore invalid selectors from a stale adapter.
    }
  }
  return null;
}

export function firstText(doc: Document, selectors: string[]): string {
  for (const selector of selectors) {
    try {
      for (const element of doc.querySelectorAll(selector)) {
        const text = textOf(element);
        if (text) return text;
      }
    } catch {
      // Ignore invalid selectors from a stale adapter.
    }
  }
  return '';
}

export function metaContent(doc: Document, key: string): string {
  const element =
    doc.querySelector(`meta[property="${key}"]`) ??
    doc.querySelector(`meta[name="${key}"]`);
  return cleanText(element?.getAttribute('content'));
}

export function absoluteUrl(href: string, base?: string): string {
  try {
    return new URL(href, base ?? (typeof location !== 'undefined' ? location.href : undefined)).toString();
  } catch {
    return href;
  }
}

export function stripHtml(html: string): string {
  if (!html) return '';
  if (!/[<>&]/.test(html)) return cleanText(html);
  try {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    parsed.querySelectorAll('script,style,noscript').forEach((node) => node.remove());
    parsed.querySelectorAll('br,p,li,div,h1,h2,h3,h4,h5,h6').forEach((node) => {
      node.append(' ');
    });
    return (parsed.body.textContent ?? '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } catch {
    return cleanText(html.replace(/<[^>]+>/g, ' '));
  }
}

function flattenJsonLd(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  const graph = record['@graph'];
  if (Array.isArray(graph)) {
    return [record, ...graph.flatMap(flattenJsonLd)];
  }
  return [record];
}

export function findJobPosting(doc: Document): Record<string, any> | null {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script.textContent ?? '');
      for (const node of flattenJsonLd(parsed)) {
        const type = node['@type'];
        const types = Array.isArray(type) ? type : [type];
        if (types.some((item) => String(item).toLowerCase() === 'jobposting')) {
          return node as Record<string, any>;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }
  return null;
}

function stringValue(value: unknown): string {
  if (typeof value === 'string') return cleanText(value);
  if (typeof value === 'number') return String(value);
  return '';
}

function organizationName(value: unknown): string {
  if (typeof value === 'string') return cleanText(value);
  if (value && typeof value === 'object') {
    return cleanText((value as Record<string, unknown>).name as string | undefined);
  }
  return '';
}

function locationToString(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return cleanText(value);
  if (Array.isArray(value)) {
    return value.map(locationToString).filter(Boolean).join(' · ');
  }
  if (typeof value === 'object') {
    const location = value as Record<string, any>;
    const address = location.address ?? location;
    if (typeof address === 'string') return cleanText(address);
    if (address && typeof address === 'object') {
      const parts = [
        address.addressLocality,
        address.addressRegion,
        address.addressCountry?.name ?? address.addressCountry,
      ]
        .map(stringValue)
        .filter(Boolean);
      if (parts.length > 0) return parts.join(', ');
    }
    return stringValue(location.name);
  }
  return '';
}

function salaryToString(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return cleanText(value);
  if (typeof value === 'number') return String(value);
  if (typeof value !== 'object') return '';
  const salary = value as Record<string, any>;
  const currency = stringValue(salary.currency);
  const inner = salary.value;
  if (typeof inner === 'number') return `${currency} ${inner}`.trim();
  if (inner && typeof inner === 'object') {
    const min = inner.minValue;
    const max = inner.maxValue;
    const single = inner.value;
    const unit = stringValue(inner.unitText);
    if (typeof min === 'number' && typeof max === 'number') {
      return `${currency} ${min}–${max} ${unit}`.trim();
    }
    if (typeof single === 'number') return `${currency} ${single} ${unit}`.trim();
    if (typeof min === 'number') return `${currency} ${min}+ ${unit}`.trim();
  }
  return '';
}

export function jsonLdJob(
  doc: Document,
  url: string,
  platform: Platform,
): JobContext | null {
  const posting = findJobPosting(doc);
  if (!posting) return null;

  const title = stringValue(posting.title);
  const company = organizationName(posting.hiringOrganization);
  const description = stripHtml(stringValue(posting.description));
  if (!title && !description) return null;

  const remote =
    String(posting.jobLocationType ?? '').toUpperCase() === 'TELECOMMUTE';
  const location = remote
    ? 'Remote'
    : locationToString(posting.jobLocation) ||
      locationToString(posting.applicantLocationRequirements);

  return {
    platform,
    url,
    title: title || 'Untitled role',
    company,
    location: location || undefined,
    salary: salaryToString(posting.baseSalary) || undefined,
    description,
    employmentType: stringValue(posting.employmentType) || undefined,
    postedAt: stringValue(posting.datePosted) || undefined,
    language: detectLanguage(description),
  };
}

export function largestTextBlock(doc: Document): string {
  const candidates = [
    ...doc.querySelectorAll('main, article, [role="main"], .job-description, #job-description'),
  ]
    .map((element) => ({
      element,
      length: (element as HTMLElement).innerText?.length ?? 0,
    }))
    .sort((a, b) => b.length - a.length);

  const best = candidates[0];
  if (best && best.length > 400) {
    return cleanText((best.element as HTMLElement).innerText).slice(0, 20_000);
  }
  if (doc.body?.innerText) {
    return cleanText(doc.body.innerText).slice(0, 20_000);
  }
  return '';
}

export function mergeJob(
  platform: Platform,
  url: string,
  primary: Partial<JobContext> | null,
  fallback: Partial<JobContext>,
): JobContext | null {
  const title = cleanText(primary?.title) || cleanText(fallback.title);
  const description =
    (primary?.description?.length ?? 0) >= (fallback.description?.length ?? 0)
      ? primary?.description ?? ''
      : fallback.description ?? '';
  if (!title) return null;

  return {
    platform,
    url,
    title,
    company: cleanText(primary?.company) || cleanText(fallback.company),
    location: cleanText(primary?.location) || cleanText(fallback.location) || undefined,
    salary: cleanText(primary?.salary) || cleanText(fallback.salary) || undefined,
    description: description || '',
    employmentType:
      cleanText(primary?.employmentType) || cleanText(fallback.employmentType) || undefined,
    postedAt: cleanText(primary?.postedAt) || cleanText(fallback.postedAt) || undefined,
    language: primary?.language ?? fallback.language ?? detectLanguage(description),
  };
}

export function isVisible(element: HTMLElement): boolean {
  if (!element.isConnected) return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

export function findApplyButton(doc: Document): HTMLElement | null {
  const pattern =
    /^(apply( now| for this job| to this job)?|easy apply|lamar( sekarang)?|apply job|lihat lowongan|apply on employer site)$/i;
  const candidates = [
    ...doc.querySelectorAll<HTMLElement>('a, button, [role="button"]'),
  ];

  for (const candidate of candidates) {
    if (!isVisible(candidate)) continue;
    if (
      candidate instanceof HTMLButtonElement &&
      (candidate.disabled || candidate.getAttribute('aria-disabled') === 'true')
    ) {
      continue;
    }
    const label = cleanText(candidate.innerText || candidate.getAttribute('aria-label'));
    if (label.length === 0 || label.length > 40) continue;
    if (pattern.test(label)) return candidate;
  }
  return null;
}

export function isApplyClickSafe(element: HTMLElement): {
  ok: boolean;
  reason?: string;
} {
  const anchor = element.closest('a') as HTMLAnchorElement | null;
  if (anchor?.href) {
    try {
      const external = externalAtsFor(new URL(anchor.href));
      if (external) {
        return { ok: true, reason: `Opens external site (${external})` };
      }
    } catch {
      // Invalid href; treat it as a normal click.
    }
    return { ok: true };
  }

  if (element instanceof HTMLButtonElement && element.type === 'submit') {
    const form = element.closest('form');
    if (form) {
      const fieldCount = form.querySelectorAll(
        'input:not([type="hidden"]), textarea, select',
      ).length;
      if (fieldCount > 3) {
        return {
          ok: false,
          reason:
            'That Apply control submits a form with several fields. Click it yourself, then use "Fill this form".',
        };
      }
    }
  }
  return { ok: true };
}

export function externalAtsFor(url: URL): string | null {
  for (const { host, label } of KNOWN_ATS) {
    if (host.test(url.hostname)) return label;
  }
  const isJobPlatform = Object.values(PLATFORM_HOSTS).some((pattern) =>
    pattern.test(url.hostname),
  );
  if (!isJobPlatform && /job|career|apply|vacanc|position|lowongan/i.test(url.pathname)) {
    return url.hostname.replace(/^www\./, '');
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Form filling                                                        */
/* ------------------------------------------------------------------ */

type FieldKey =
  | 'fullName'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'location'
  | 'linkedin'
  | 'github'
  | 'portfolio'
  | 'currentCompany'
  | 'currentTitle'
  | 'summary'
  | 'coverLetter'
  | 'salaryExpectation'
  | 'noticePeriod'
  | 'workAuthorization'
  | 'willingToRelocate'
  | 'earliestStart';

const FIELD_RULES: { key: FieldKey; regex: RegExp }[] = [
  { key: 'coverLetter', regex: /cover.?letter|motivation|surat lamaran|why (do )?you want|why are you interested|message to (the )?hiring/i },
  { key: 'summary', regex: /summary|professional profile|about you|tell us about yourself|ringkasan/i },
  { key: 'email', regex: /e.?mail|surel/i },
  { key: 'phone', regex: /phone|mobile|whatsapp|telephone|no.?hp|handphone|kontak/i },
  { key: 'linkedin', regex: /linkedin/i },
  { key: 'github', regex: /github/i },
  { key: 'portfolio', regex: /portfolio|personal (web)?site|website|karya|portofolio/i },
  { key: 'firstName', regex: /\bfirst.?name\b|\bgiven.?name\b|nama depan|\bfname\b/i },
  {
    key: 'lastName',
    regex: /\blast.?name\b|\bfamily.?name\b|\bsurname\b|nama belakang|\blname\b/i,
  },
  { key: 'currentCompany', regex: /(current|present).?(company|employer)|perusahaan (saat ini|sekarang)|organi[sz]ation|employer/i },
  { key: 'currentTitle', regex: /(current|present).?(job.?title|position|role)|jabatan (saat ini|sekarang)/i },
  { key: 'salaryExpectation', regex: /expected.?salary|salary expectation|gaji (yang )?di(harapkan|inginkan)|ekspektasi gaji|desired salary/i },
  { key: 'noticePeriod', regex: /notice period|available to start|availability|kapan (bisa|dapat) mulai|notice/i },
  { key: 'workAuthorization', regex: /authori[sz]ed to work|right to work|work permit|izin kerja|legal to work/i },
  { key: 'willingToRelocate', regex: /willing to relocate|relocat|bersedia (dipindahkan|relokasi)/i },
  { key: 'earliestStart', regex: /earliest start|start date|tanggal (mulai|bergabung)/i },
  { key: 'fullName', regex: /full.?name|nama lengkap|your name|\bname\b/i },
  { key: 'location', regex: /city|location|domicile|alamat|domisili|kota|current location/i },
];

function labelText(element: HTMLElement): string {
  const doc = element.ownerDocument;
  const parts: string[] = [];
  const id = element.id;
  if (id) {
    try {
      const label = doc.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (label) parts.push(textOf(label));
    } catch {
      // Ignore invalid ids.
    }
  }
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    for (const labelId of labelledBy.split(/\s+/)) {
      const label = doc.getElementById(labelId);
      if (label) parts.push(textOf(label));
    }
  }
  const wrapping = element.closest('label');
  if (wrapping) parts.push(textOf(wrapping));
  return parts.join(' ');
}

function fieldSignals(element: HTMLElement): string {
  const input = element as HTMLInputElement;
  return [
    input.name,
    input.id,
    input.getAttribute('placeholder'),
    input.getAttribute('aria-label'),
    input.getAttribute('autocomplete'),
    input.getAttribute('data-testid'),
    input.getAttribute('data-automation-id'),
    input.getAttribute('data-qa'),
    labelText(element),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function guessFieldKey(element: HTMLElement): FieldKey | null {
  const signals = fieldSignals(element);
  if (!signals) return null;

  for (const { key, regex } of FIELD_RULES) {
    if (!regex.test(signals)) continue;
    if (
      key === 'fullName' &&
      /(company|employer|perusahaan|organi[sz]ation|file|upload|search)/i.test(signals)
    ) {
      continue;
    }
    return key;
  }
  return null;
}

function valueFor(key: FieldKey, payload: FillPayload): string {
  const { profile, settings } = payload;
  const defaults = settings.defaults;

  switch (key) {
    case 'fullName':
      return profile.fullName;
    case 'firstName': {
      const parts = profile.fullName.trim().split(/\s+/);
      return parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0] ?? '';
    }
    case 'lastName': {
      const parts = profile.fullName.trim().split(/\s+/);
      return parts.length > 1 ? parts[parts.length - 1] ?? '' : '';
    }
    case 'email':
      return profile.email;
    case 'phone':
      return profile.phone;
    case 'location':
      return profile.location;
    case 'linkedin':
      return profile.links.linkedin ?? '';
    case 'github':
      return profile.links.github ?? '';
    case 'portfolio':
      return profile.links.portfolio ?? '';
    case 'currentCompany':
      return profile.experience[0]?.company ?? '';
    case 'currentTitle':
      return profile.experience[0]?.title ?? profile.headline;
    case 'summary':
      return profile.summary;
    case 'coverLetter':
      return payload.coverLetterText ?? '';
    case 'salaryExpectation':
      return defaults.salaryExpectation;
    case 'noticePeriod':
      return defaults.noticePeriod;
    case 'workAuthorization':
      return defaults.workAuthorization;
    case 'willingToRelocate':
      return defaults.willingToRelocate;
    case 'earliestStart':
      return defaults.earliestStart;
    default:
      return '';
  }
}

function setNativeValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
  descriptor?.set?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}

function fillTextControl(
  control: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): boolean {
  if (!value.trim()) return false;
  if (control.disabled || control.readOnly) return false;
  const type = control instanceof HTMLInputElement ? control.type : 'textarea';
  if (['hidden', 'password', 'submit', 'button', 'reset', 'search', 'file', 'checkbox', 'radio'].includes(type)) {
    return false;
  }
  if (!isVisible(control)) return false;

  const current = control.value.trim();
  if (current && current !== value.trim()) return false;

  setNativeValue(control, value.trim());
  return true;
}

function fillSelect(select: HTMLSelectElement, value: string): boolean {
  if (!value.trim() || select.disabled) return false;
  if (!isVisible(select)) return false;

  const normalized = value.trim().toLowerCase();
  const options = [...select.options];
  const match = options.find((option) => {
    const optionValue = option.value.trim().toLowerCase();
    const optionText = cleanText(option.text).toLowerCase();
    return optionValue === normalized || optionText === normalized;
  });
  const partial =
    match ??
    options.find((option) => {
      const optionText = cleanText(option.text).toLowerCase();
      if (!optionText) return false;
      return optionText.includes(normalized) || normalized.includes(optionText);
    });

  if (!partial) return false;
  if (select.value && select.value === partial.value) return true;

  select.value = partial.value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  select.dispatchEvent(new Event('blur', { bubbles: true }));
  return true;
}

function yesNo(value: string): boolean | null {
  const normalized = value.trim().toLowerCase();
  if (/^(yes|ya|true|authorized|authorised|willing|bersedia)/.test(normalized)) {
    return true;
  }
  if (/^(no|tidak|false|not)/.test(normalized)) return false;
  return null;
}

function fillRadioGroup(
  group: HTMLInputElement[],
  wanted: boolean | null,
): boolean {
  if (wanted === null) return false;
  for (const radio of group) {
    if (radio.disabled) continue;
    if (!isVisible(radio)) continue;
    const signal = `${radio.value} ${labelText(radio)}`.toLowerCase();
    const isYes = /^(yes|ya|true|1)$|authori[sz]ed|willing|bersedia/.test(signal);
    const isNo = /^(no|tidak|false|0)$|not authori[sz]ed|not willing|tidak bersedia/.test(signal);
    if ((wanted && isYes) || (!wanted && isNo)) {
      if (!radio.checked) {
        radio.click();
        radio.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return true;
    }
  }
  return false;
}

function classifyFileInput(input: HTMLInputElement): 'cv' | 'cover' | 'unknown' {
  const signal = `${fieldSignals(input)} ${input.accept}`.toLowerCase();
  if (/cover.?letter|motivation|surat|letter/.test(signal)) return 'cover';
  if (/cv|resume|curriculum|riwayat/.test(signal)) return 'cv';
  return 'unknown';
}

function isAvatarFileInput(input: HTMLInputElement): boolean {
  const signal = fieldSignals(input);
  if (/avatar|photo|profile.?picture|foto profil|foto/.test(signal)) return true;
  const accepted = input.accept
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (accepted.length === 0) return false;
  const onlyImages = accepted.every(
    (item) => item.startsWith('image/') || /\.(jpe?g|png|gif|webp)$/i.test(item),
  );
  return onlyImages && !/cv|resume|cover|letter|document/.test(signal);
}

function attachFile(
  input: HTMLInputElement,
  files: PdfFile[],
  report: FillReport,
): void {
  if (files.length === 0) return;
  if (!input.isConnected) return;
  if (input.files && input.files.length > 0) {
    report.skipped.push(`${input.name || input.id || 'file input'} already has a file`);
    return;
  }

  try {
    const dataTransfer = new DataTransfer();
    for (const file of files) {
      const binary = atob(file.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      dataTransfer.items.add(
        new File([bytes], file.fileName, { type: 'application/pdf' }),
      );
    }

    input.files = dataTransfer.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));

    const dropZone =
      input.closest('label, [class*="upload"], [data-testid*="upload"]') ??
      input.parentElement;
    if (dropZone) {
      try {
        dropZone.dispatchEvent(
          new DragEvent('drop', { bubbles: true, dataTransfer }),
        );
      } catch {
        // Some pages disallow synthetic DragEvents; the file input is still set.
      }
    }

    report.files.push(
      `${files.map((file) => file.fileName).join(', ')} → ${input.name || input.id || 'file input'}`,
    );
  } catch (error) {
    report.warnings.push(
      `Could not attach ${files.map((file) => file.fileName).join(', ')}: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    );
  }
}

export function fillForm(doc: Document, payload: FillPayload): FillReport {
  const report: FillReport = {
    filled: [],
    skipped: [],
    files: [],
    warnings: [],
  };

  const controls = [
    ...doc.querySelectorAll<HTMLElement>('input, textarea, select'),
  ];

  const radioGroups = new Map<string, HTMLInputElement[]>();

  for (const control of controls) {
    if (control instanceof HTMLInputElement && control.type === 'radio') {
      if (!control.name) continue;
      const group = radioGroups.get(control.name) ?? [];
      group.push(control);
      radioGroups.set(control.name, group);
      continue;
    }

    if (control instanceof HTMLInputElement && control.type === 'file') {
      if (isAvatarFileInput(control)) continue;
      const kind = classifyFileInput(control);
      const documents = payload.documents;
      if (!documents) continue;

      let files: PdfFile[] = [];
      if (kind === 'cv' && documents.cv) files = [documents.cv];
      else if (kind === 'cover' && documents.coverLetter) files = [documents.coverLetter];
      else if (kind === 'unknown') {
        files = [documents.cv, documents.coverLetter].filter(
          (file): file is PdfFile => Boolean(file),
        );
        if (files.length > 1 && !control.multiple) files = files.slice(0, 1);
      }
      if (files.length > 0) attachFile(control, files, report);
      continue;
    }

    const key = guessFieldKey(control);
    if (!key) continue;
    const value = valueFor(key, payload);
    if (!value.trim()) {
      if (isVisible(control as HTMLElement)) {
        report.skipped.push(`${key} (no default answer saved)`);
      }
      continue;
    }

    const label =
      cleanText(labelText(control)) ||
      control.getAttribute('name') ||
      control.id ||
      control.getAttribute('aria-label') ||
      key;

    let filled = false;
    if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
      filled = fillTextControl(control, value);
    } else if (control instanceof HTMLSelectElement) {
      filled = fillSelect(control, value);
    }

    if (filled) report.filled.push(label);
  }

  for (const [name, group] of radioGroups) {
    const question =
      cleanText(group[0]?.closest('fieldset')?.querySelector('legend')?.textContent) ||
      cleanText(group[0]?.closest('fieldset')?.textContent) ||
      name;
    if (!/authori[sz]ed|right to work|relocat|izin kerja|bersedia/i.test(question)) {
      continue;
    }
    const isRelocate = /relocat|bersedia|dipindahkan/i.test(question);
    const configured = isRelocate
      ? payload.settings.defaults.willingToRelocate
      : payload.settings.defaults.workAuthorization;
    if (!configured) {
      report.skipped.push(`${cleanText(question)} (no default answer saved)`);
      continue;
    }
    if (fillRadioGroup(group, yesNo(configured))) {
      report.filled.push(cleanText(question) || name);
    }
  }

  if (report.filled.length === 0 && report.files.length === 0) {
    report.warnings.push(
      'No fields matched. This form may use custom widgets, an iframe, or labels ApplyPilot does not recognize yet.',
    );
  }

  report.filled = [...new Set(report.filled)].slice(0, 40);
  report.skipped = [...new Set(report.skipped)].slice(0, 20);
  report.files = [...new Set(report.files)];
  report.warnings = [...new Set(report.warnings)];
  return report;
}

/* ------------------------------------------------------------------ */
/* Search cards                                                       */
/* ------------------------------------------------------------------ */

export interface CardExtractionOptions {
  hrefPattern: RegExp;
  titleSelectors?: string[];
  companySelectors?: string[];
  locationSelectors?: string[];
  salarySelectors?: string[];
  snippetSelectors?: string[];
  cardSelectors?: string[];
  limit?: number;
}

function closestCard(anchor: Element, selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    try {
      const element = anchor.closest(selector);
      if (element instanceof HTMLElement) return element;
    } catch {
      // Ignore stale selectors.
    }
  }
  return anchor.parentElement;
}

function textFromSelectors(
  container: HTMLElement,
  selectors: string[] | undefined,
): string {
  if (!selectors) return '';
  for (const selector of selectors) {
    try {
      const element = container.querySelector(selector);
      const text = textOf(element);
      if (text) return text;
    } catch {
      // Ignore stale selectors.
    }
  }
  return '';
}

export function anchorsToCards(
  doc: Document,
  platform: Platform,
  options: CardExtractionOptions,
): JobCard[] {
  const cards: JobCard[] = [];
  const seen = new Set<string>();
  const anchors = doc.querySelectorAll<HTMLAnchorElement>('a[href]');

  for (const anchor of anchors) {
    if (!isVisible(anchor)) continue;
    const href = anchor.href;
    if (!href || !options.hrefPattern.test(href)) continue;

    const url = canonicalUrl(absoluteUrl(href));
    if (seen.has(url)) continue;

    const title =
      textFromSelectors(anchor.closest<HTMLElement>('*') ?? anchor, options.titleSelectors) ||
      cleanText(anchor.innerText) ||
      cleanText(anchor.getAttribute('aria-label'));
    if (!title || title.length < 4 || title.length > 160) continue;

    const container = closestCard(anchor, options.cardSelectors ?? []);
    if (!container) continue;

    const otherLinkText = [...container.querySelectorAll<HTMLAnchorElement>('a')]
      .filter((link) => !options.hrefPattern.test(link.href))
      .map((link) => cleanText(link.innerText))
      .find(
        (text) =>
          text.length > 1 &&
          text.length < 80 &&
          text.toLowerCase() !== title.toLowerCase(),
      );

    const company =
      textFromSelectors(container, options.companySelectors) ||
      otherLinkText ||
      '';

    seen.add(url);
    cards.push({
      platform,
      url,
      title,
      company,
      location: textFromSelectors(container, options.locationSelectors) || undefined,
      salary: textFromSelectors(container, options.salarySelectors) || undefined,
      snippet: textFromSelectors(container, options.snippetSelectors) || undefined,
    });

    if (cards.length >= (options.limit ?? 40)) break;
  }

  return cards;
}

export function dedupeCards(cards: JobCard[]): JobCard[] {
  const seen = new Set<string>();
  const result: JobCard[] = [];
  for (const card of cards) {
    const key = canonicalUrl(card.url);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...card, url: key });
  }
  return result;
}
