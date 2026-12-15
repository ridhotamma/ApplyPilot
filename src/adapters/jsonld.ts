import { detectLanguage } from '~/lib/language';
import type { JobContext, Platform } from '~/lib/types';
import { cleanText, stripHtml } from '~/adapters/dom';

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function flattenJsonLd(value: unknown): JsonObject[] {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  const record = asObject(value);
  if (!record) return [];
  const graph = record['@graph'];
  if (Array.isArray(graph)) {
    return [record, ...graph.flatMap(flattenJsonLd)];
  }
  return [record];
}

export function findJobPosting(doc: Document): JsonObject | null {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const parsed: unknown = JSON.parse(script.textContent ?? '');
      for (const node of flattenJsonLd(parsed)) {
        const type = node['@type'];
        const types = Array.isArray(type) ? type : [type];
        if (types.some((item) => String(item).toLowerCase() === 'jobposting')) {
          return node;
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
  const record = asObject(value);
  return record ? stringValue(record.name) : '';
}

function locationToString(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return cleanText(value);
  if (Array.isArray(value)) {
    return value.map(locationToString).filter(Boolean).join(' · ');
  }
  const location = asObject(value);
  if (!location) return '';

  const address = location.address ?? location;
  if (typeof address === 'string') return cleanText(address);
  const addressRecord = asObject(address);
  if (addressRecord) {
    const country = addressRecord.addressCountry;
    const countryName =
      typeof country === 'object' && country
        ? stringValue(asObject(country)?.name)
        : stringValue(country);
    const parts = [
      stringValue(addressRecord.addressLocality),
      stringValue(addressRecord.addressRegion),
      countryName,
    ].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
  }
  return stringValue(location.name);
}

function salaryToString(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return cleanText(value);
  if (typeof value === 'number') return String(value);
  const salary = asObject(value);
  if (!salary) return '';

  const currency = stringValue(salary.currency);
  const inner = salary.value;
  if (typeof inner === 'number') return `${currency} ${inner}`.trim();

  const innerRecord = asObject(inner);
  if (innerRecord) {
    const min = innerRecord.minValue;
    const max = innerRecord.maxValue;
    const single = innerRecord.value;
    const unit = stringValue(innerRecord.unitText);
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
