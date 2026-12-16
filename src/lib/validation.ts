import type {
  CertificationItem,
  CoverLetterDocument,
  CvDocument,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  Profile,
  ProjectItem,
  Settings,
} from '~/lib/types';

export type FieldErrors = Record<string, string>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+()\d\s.-]+$/;
const DATE_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
const YEAR_PATTERN = /^\d{4}$/;

export function hasValidationErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function validateOptionalUrl(value: string | undefined): string | undefined {
  if (!value || !value.trim()) return undefined;
  if (!isValidHttpUrl(value)) {
    return 'Enter a full URL starting with http:// or https://.';
  }
  return undefined;
}

function validateDateRange(
  errors: FieldErrors,
  prefix: string,
  start: string | undefined,
  end: string | undefined,
  pattern: RegExp,
  formatMessage: string,
): void {
  const trimmedStart = start?.trim() ?? '';
  const trimmedEnd = end?.trim() ?? '';

  if (trimmedStart && !pattern.test(trimmedStart)) {
    errors[`${prefix}.start`] = formatMessage;
  }
  if (trimmedEnd && trimmedEnd.toLowerCase() !== 'present' && !pattern.test(trimmedEnd)) {
    errors[`${prefix}.end`] = formatMessage;
  }
  if (
    trimmedStart &&
    trimmedEnd &&
    trimmedEnd.toLowerCase() !== 'present' &&
    pattern.test(trimmedStart) &&
    pattern.test(trimmedEnd) &&
    trimmedEnd < trimmedStart
  ) {
    errors[`${prefix}.end`] = 'End date must be the same as or after the start date.';
  }
}

export function validateProfileDetails(profile: Profile): FieldErrors {
  const errors: FieldErrors = {};
  const fullName = profile.fullName.trim();
  if (!fullName) errors.fullName = 'Full name is required.';
  else if (fullName.length < 2) errors.fullName = 'Enter your full name.';

  const email = profile.email.trim();
  if (!email) errors.email = 'Email is required.';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address.';

  const phone = profile.phone.trim();
  if (phone) {
    const digits = phone.replace(/\D/g, '');
    if (!PHONE_PATTERN.test(phone) || digits.length < 6 || digits.length > 15) {
      errors.phone = 'Enter a valid phone number.';
    }
  }

  const linkedinError = validateOptionalUrl(profile.links.linkedin);
  if (linkedinError) errors.linkedin = linkedinError;
  const githubError = validateOptionalUrl(profile.links.github);
  if (githubError) errors.github = githubError;
  const portfolioError = validateOptionalUrl(profile.links.portfolio);
  if (portfolioError) errors.portfolio = portfolioError;

  return errors;
}

export function validateExperienceItem(item: ExperienceItem): FieldErrors {
  const errors: FieldErrors = {};
  const prefix = item.id;

  if (!item.company.trim()) errors[`${prefix}.company`] = 'Company is required.';
  if (!item.title.trim()) errors[`${prefix}.title`] = 'Job title is required.';

  const start = item.start.trim();
  if (!start) {
    errors[`${prefix}.start`] = 'Start date is required.';
  } else if (!DATE_MONTH_PATTERN.test(start)) {
    errors[`${prefix}.start`] = 'Use YYYY-MM, for example 2022-03.';
  }

  const end = item.end.trim();
  if (end && end.toLowerCase() !== 'present') {
    if (!DATE_MONTH_PATTERN.test(end)) {
      errors[`${prefix}.end`] = 'Use YYYY-MM or “present”.';
    } else if (
      DATE_MONTH_PATTERN.test(start) &&
      end < start
    ) {
      errors[`${prefix}.end`] =
        'End date must be the same as or after the start date.';
    }
  }

  return errors;
}

export function validateExperienceItems(items: ExperienceItem[]): FieldErrors {
  return items.reduce<FieldErrors>(
    (errors, item) => ({ ...errors, ...validateExperienceItem(item) }),
    {},
  );
}

export function validateEducationItems(items: EducationItem[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const item of items) {
    if (!item.school.trim()) errors[`${item.id}.school`] = 'School is required.';
    if (!item.degree.trim()) errors[`${item.id}.degree`] = 'Degree is required.';
    validateDateRange(
      errors,
      item.id,
      item.start,
      item.end,
      DATE_PATTERN,
      'Use YYYY or YYYY-MM, for example 2015-08.',
    );
  }
  return errors;
}

export function validateProjectItems(items: ProjectItem[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const item of items) {
    if (!item.name.trim()) errors[`${item.id}.name`] = 'Project name is required.';
    const linkError = validateOptionalUrl(item.link);
    if (linkError) errors[`${item.id}.link`] = linkError;
  }
  return errors;
}

export function validateCertifications(
  certifications: CertificationItem[],
): FieldErrors {
  const errors: FieldErrors = {};
  for (const certification of certifications) {
    if (!certification.name.trim()) {
      errors[`${certification.id}.name`] = 'Certification name is required.';
    }
    const year = certification.year?.trim() ?? '';
    if (year && !YEAR_PATTERN.test(year)) {
      errors[`${certification.id}.year`] =
        'Use a 4-digit year, for example 2024.';
    }
    const urlError = validateOptionalUrl(certification.url);
    if (urlError) errors[`${certification.id}.url`] = urlError;
  }
  return errors;
}

export function validateLanguages(languages: LanguageItem[]): FieldErrors {
  const errors: FieldErrors = {};
  languages.forEach((language, index) => {
    if (!language.name.trim()) {
      errors[`language.${index}.name`] = 'Language is required.';
    }
    if (!language.level.trim()) {
      errors[`language.${index}.level`] = 'Level is required.';
    }
  });
  return errors;
}

export function validateProfile(profile: Profile): FieldErrors {
  return {
    ...validateProfileDetails(profile),
    ...validateExperienceItems(profile.experience),
    ...validateEducationItems(profile.education),
    ...validateProjectItems(profile.projects),
    ...validateCertifications(profile.certifications),
    ...validateLanguages(profile.languages),
  };
}

export function validateSettings(
  settings: Settings,
  apiKey: string,
  hasStoredKey: boolean,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!settings.llm.model.trim()) errors.model = 'Model is required.';
  const baseUrl = settings.llm.baseUrl.trim();
  if (!baseUrl) {
    errors.baseUrl = 'Base URL is required.';
  } else if (!isValidHttpUrl(baseUrl)) {
    errors.baseUrl = 'Enter a valid URL starting with http:// or https://.';
  }
  if (!hasStoredKey && !apiKey.trim()) {
    errors.apiKey = 'API key is required.';
  }
  return errors;
}

export function validateManualJob(draft: {
  title: string;
  company: string;
  description: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (draft.title.trim().length < 2) {
    errors.title = 'Enter a job title (at least 2 characters).';
  }
  const description = draft.description.trim();
  if (!description) {
    errors.description = 'Job description is required.';
  } else if (description.length < 80) {
    errors.description =
      'Add at least 80 characters so the model has enough job context.';
  }
  return errors;
}

function isProfileLinkToken(token: string): boolean {
  let candidate = token.trim();
  if (!candidate) return false;
  if (!/^https?:\/\//i.test(candidate)) {
    if (!/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(candidate)) return false;
    candidate = `https://${candidate}`;
  }
  return isValidHttpUrl(candidate);
}

export function validateProfileLinks(input: string): string | undefined {
  const tokens = input
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return 'Add at least one profile link.';
  const invalid = tokens.find((token) => !isProfileLinkToken(token));
  if (invalid) {
    const label = invalid.length > 36 ? `${invalid.slice(0, 36)}…` : invalid;
    return `“${label}” is not a valid URL.`;
  }
  return undefined;
}

export function validateCvFields(cv: CvDocument): FieldErrors {
  const errors: FieldErrors = {};
  if (!cv.headline.trim()) errors.headline = 'Headline is required.';
  if (!cv.summary.trim()) errors.summary = 'Summary is required.';
  return errors;
}

export function validateLetterFields(
  letter: CoverLetterDocument,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!letter.greeting.trim()) errors.greeting = 'Greeting is required.';
  letter.paragraphs.forEach((paragraph, index) => {
    if (!paragraph.trim()) {
      errors[`paragraph.${index}`] = 'Paragraph cannot be empty.';
    }
  });
  if (!letter.closing.trim()) errors.closing = 'Closing is required.';
  return errors;
}
