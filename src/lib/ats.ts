import {
  check,
  computeVerdict,
  DEFAULT_POLICY,
  parseAtsPolicy,
  type AtsEnginePolicy,
  type AtsRequirement,
  type AtsSeverity,
} from '@veriworkly/ats-engine';
import type { CvDocument, Job, Language, Profile } from '~/lib/types';

export type AtsVerdict = 'strong' | 'needs-work' | 'weak';
export type AtsIssueSeverity = AtsSeverity;
export type AtsRequirementStatus =
  | 'met'
  | 'partial'
  | 'missing'
  | 'unverifiable';
export type AtsRequirementImportance = 'required' | 'preferred';

export interface AtsRequirementResult {
  text: string;
  importance: AtsRequirementImportance;
  status: AtsRequirementStatus;
  detail?: string;
  evidence: string[];
}

export interface AtsIssue {
  category: string;
  severity: AtsIssueSeverity;
  evidence: string;
  fix: string;
  scoreImpact: number;
}

export interface AtsAssessment {
  readinessScore: number;
  jobMatchScore: number | null;
  verdict: AtsVerdict;
  checksPassed: number;
  checksTotal: number;
  wordCount: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  missingSoftKeywords: string[];
  requirements: AtsRequirementResult[];
  issues: AtsIssue[];
  parsingWarnings: string[];
  parsed: {
    name: string;
    email: string;
    phone: string;
    roleCount: number;
    skillCount: number;
  };
}

export type AtsJobContext = Pick<Job, 'title' | 'company' | 'description'>;

const REQUIREMENT_STATUS_ORDER: Record<AtsRequirementStatus, number> = {
  missing: 0,
  partial: 1,
  unverifiable: 2,
  met: 3,
};

const SEVERITY_ORDER: Record<AtsIssueSeverity, number> = {
  error: 0,
  warning: 1,
  info: 2,
};

const ENGLISH_ONLY_RULE_IDS = new Set(['ats-v2.content.verbs']);
let indonesianPolicy: AtsEnginePolicy | null = null;

function policyForLanguage(language: Language): AtsEnginePolicy {
  if (language === 'en') return DEFAULT_POLICY;
  if (!indonesianPolicy) {
    const cloned = JSON.parse(JSON.stringify(DEFAULT_POLICY)) as {
      rules: Array<{ id: string }>;
    } & Record<string, unknown>;
    cloned.rules = cloned.rules.filter(
      (rule) =>
        !ENGLISH_ONLY_RULE_IDS.has(rule.id) &&
        !rule.id.startsWith('ats-v2.writing.'),
    );
    indonesianPolicy = parseAtsPolicy(cloned);
  }
  return indonesianPolicy;
}

export function buildAtsJobDescription(
  job: Pick<Job, 'title' | 'description'>,
): string {
  return [job.title.trim(), job.description.trim()]
    .filter(Boolean)
    .join('\n\n');
}

function sortRequirements(
  requirements: AtsRequirement[],
): AtsRequirementResult[] {
  return requirements
    .map((requirement) => ({
      text: requirement.text,
      importance: requirement.importance,
      status: requirement.status,
      detail: requirement.detail,
      evidence: requirement.evidence,
    }))
    .sort((left, right) => {
      const importance =
        (left.importance === 'required' ? 0 : 1) -
        (right.importance === 'required' ? 0 : 1);
      if (importance !== 0) return importance;
      return (
        REQUIREMENT_STATUS_ORDER[left.status] -
        REQUIREMENT_STATUS_ORDER[right.status]
      );
    });
}

export function evaluateAtsText(
  resumeText: string,
  job: AtsJobContext,
  options: { now?: Date; language?: Language } = {},
): AtsAssessment {
  const text = resumeText.trim();
  if (!text) {
    throw new Error('No readable text was found in the generated CV.');
  }

  const report = check(text, policyForLanguage(options.language ?? 'en'), {
    jobDescription: buildAtsJobDescription(job),
    jobCompany: job.company.trim() || undefined,
    now: options.now ?? new Date(),
  });

  const issues: AtsIssue[] = [...report.failedChecks]
    .sort(
      (left, right) =>
        SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity] ||
        right.scoreImpact - left.scoreImpact,
    )
    .map((checkResult) => ({
      category: checkResult.category,
      severity: checkResult.severity,
      evidence: checkResult.evidence,
      fix: checkResult.fix,
      scoreImpact: checkResult.scoreImpact,
    }));

  return {
    readinessScore: report.readinessScore,
    jobMatchScore: report.jobMatchScore,
    verdict: computeVerdict(report),
    checksPassed: report.checksPassed,
    checksTotal: report.checksTotal,
    wordCount: report.wordCount,
    matchedKeywords: report.matchedKeywords,
    missingKeywords: report.missingKeywords,
    missingSoftKeywords: report.missingKeywordGroups.soft,
    requirements: sortRequirements(report.requirements),
    issues,
    parsingWarnings: report.parsingWarnings,
    parsed: {
      name: report.parsed.name,
      email: report.parsed.email,
      phone: report.parsed.phone,
      roleCount: report.parsed.roles.length,
      skillCount: report.parsed.skills.length,
    },
  };
}

export function atsInputKey(
  profile: Profile,
  cv: CvDocument,
  job: AtsJobContext,
): string {
  return JSON.stringify({
    profile: [
      profile.fullName,
      profile.headline,
      profile.email,
      profile.phone,
      profile.location,
      profile.links.linkedin ?? '',
      profile.links.portfolio ?? '',
      profile.skills,
      profile.experience.map((item) => [
        item.id,
        item.title,
        item.company,
        item.start,
        item.end,
        item.location ?? '',
        item.bullets,
      ]),
      profile.projects.map((item) => [
        item.name,
        item.description,
        item.bullets,
        item.tech,
        item.link ?? '',
      ]),
      profile.education.map((item) => [
        item.school,
        item.degree,
        item.field ?? '',
        item.start ?? '',
        item.end ?? '',
        item.notes ?? '',
      ]),
      profile.certifications.map((item) => [
        item.name,
        item.issuer ?? '',
        item.year ?? '',
      ]),
      profile.languages.map((item) => [item.name, item.level]),
    ],
    cv: [cv.language, cv.headline, cv.summary, cv.skills, cv.experience],
    job: [job.title, job.company, job.description],
  });
}
