import { base64ToBytes } from '~/lib/files';
import type { FillPayload, FillReport, PdfFile } from '~/lib/types';
import { cleanText, isVisible, textOf } from '~/adapters/dom';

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

const IGNORED_TEXT_TYPES = [
  'hidden',
  'password',
  'submit',
  'button',
  'reset',
  'search',
  'file',
  'checkbox',
  'radio',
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
  }
}

function dispatchEvents(element: HTMLElement, types: string[]): void {
  for (const type of types) {
    element.dispatchEvent(new Event(type, { bubbles: true }));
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
  dispatchEvents(element, ['input', 'change', 'blur']);
}

function fillTextControl(
  control: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): boolean {
  if (!value.trim()) return false;
  if (control.disabled || control.readOnly) return false;
  const type = control instanceof HTMLInputElement ? control.type : 'textarea';
  if (IGNORED_TEXT_TYPES.includes(type)) return false;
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
  dispatchEvents(select, ['input', 'change', 'blur']);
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
      dataTransfer.items.add(
        new File([base64ToBytes(file.base64)], file.fileName, {
          type: 'application/pdf',
        }),
      );
    }

    input.files = dataTransfer.files;
    dispatchEvents(input, ['input', 'change']);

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

function filesForInput(
  kind: 'cv' | 'cover' | 'unknown',
  input: HTMLInputElement,
  payload: FillPayload,
): PdfFile[] {
  const documents = payload.documents;
  if (!documents) return [];

  if (kind === 'cv') return documents.cv ? [documents.cv] : [];
  if (kind === 'cover') {
    return documents.coverLetter ? [documents.coverLetter] : [];
  }

  let files = [documents.cv, documents.coverLetter].filter(
    (file): file is PdfFile => Boolean(file),
  );
  if (files.length > 1 && !input.multiple) files = files.slice(0, 1);
  return files;
}

function controlLabel(control: HTMLElement, key: FieldKey): string {
  return (
    cleanText(labelText(control)) ||
    control.getAttribute('name') ||
    control.id ||
    control.getAttribute('aria-label') ||
    key
  );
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
      const files = filesForInput(classifyFileInput(control), control, payload);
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

    const label = controlLabel(control, key);
    let filled = false;
    if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
      filled = fillTextControl(control, value);
    } else if (control instanceof HTMLSelectElement) {
      filled = fillSelect(control, value);
    }

    if (filled) report.filled.push(label);
  }

  for (const [name, group] of radioGroups) {
    const fieldset = group[0]?.closest('fieldset');
    const question =
      cleanText(fieldset?.querySelector('legend')?.textContent) ||
      cleanText(fieldset?.textContent) ||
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
