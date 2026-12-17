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
  terms: Array<{ term: string; found: boolean }>;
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

const REQUIREMENT_NOISE_PATTERN =
  /^(please note|note:|privacy|equal opportunity|accommodation|applicants must not\b)/i;

const KEYWORD_CASING: Record<string, string> = {
  ai: 'AI',
  api: 'API',
  aws: 'AWS',
  azure: 'Azure',
  'ci/cd': 'CI/CD',
  css: 'CSS',
  'c#': 'C#',
  'c++': 'C++',
  '.net': '.NET',
  '.net/c#': '.NET/C#',
  html: 'HTML',
  html5: 'HTML5',
  http: 'HTTP',
  https: 'HTTPS',
  json: 'JSON',
  jwt: 'JWT',
  sql: 'SQL',
  nosql: 'NoSQL',
  mysql: 'MySQL',
  mongodb: 'MongoDB',
  postgresql: 'PostgreSQL',
  graphql: 'GraphQL',
  rest: 'REST',
  restful: 'RESTful',
  orm: 'ORM',
  oops: 'OOPS',
  oop: 'OOP',
  ui: 'UI',
  ux: 'UX',
  'ui/ux': 'UI/UX',
  qa: 'QA',
  seo: 'SEO',
  sdlc: 'SDLC',
  git: 'Git',
  github: 'GitHub',
  gitlab: 'GitLab',
  docker: 'Docker',
  linux: 'Linux',
  nodejs: 'NodeJS',
  'node.js': 'Node.js',
  reactjs: 'ReactJS',
  react: 'React',
  'next.js': 'Next.js',
  nextjs: 'Next.js',
  'vue.js': 'Vue.js',
  vuejs: 'VueJS',
  vue: 'Vue',
  angular: 'Angular',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  tailwind: 'Tailwind',
  'tailwind css': 'Tailwind CSS',
  prisma: 'Prisma',
  sequelize: 'Sequelize',
  typeorm: 'TypeORM',
  mongoose: 'Mongoose',
  rabbitmq: 'RabbitMQ',
  kafka: 'Kafka',
  redis: 'Redis',
  chatgpt: 'ChatGPT',
  'github copilot': 'GitHub Copilot',
  copilot: 'Copilot',
  cursor: 'Cursor',
  openai: 'OpenAI',
  llm: 'LLM',
  llms: 'LLMs',
  devops: 'DevOps',
  agile: 'Agile',
  scrum: 'Scrum',
  serverless: 'Serverless',
  microservices: 'Microservices',
  web: 'Web',
  web3: 'Web3',
  php: 'PHP',
  laravel: 'Laravel',
  django: 'Django',
  flask: 'Flask',
  fastapi: 'FastAPI',
  python: 'Python',
  java: 'Java',
  kotlin: 'Kotlin',
  swift: 'Swift',
  go: 'Go',
  golang: 'Golang',
  rust: 'Rust',
  ruby: 'Ruby',
  rails: 'Rails',
  spring: 'Spring',
  'spring boot': 'Spring Boot',
  express: 'Express',
  nestjs: 'NestJS',
  bun: 'Bun',
  elysia: 'Elysia',
  firebase: 'Firebase',
  supabase: 'Supabase',
  gcp: 'GCP',
  terraform: 'Terraform',
  ansible: 'Ansible',
  jenkins: 'Jenkins',
  'github actions': 'GitHub Actions',
  kubernetes: 'Kubernetes',
  k8s: 'K8s',
};

const INVALID_KEYWORDS = new Set([
  'e.g',
  'e.g.',
  'i.e',
  'i.e.',
  'etc',
  'etc.',
  'n/a',
  'and',
  'or',
  'the',
  'a',
  'an',
  'of',
  'to',
  'in',
  'for',
  'with',
  'on',
  'at',
  'by',
  'as',
  'is',
  'are',
  'be',
  'this',
  'that',
  'you',
  'your',
  'we',
  'our',
]);

function isRequirementNoise(text: string): boolean {
  const value = text.trim();
  return (
    !value ||
    REQUIREMENT_NOISE_PATTERN.test(value) ||
    /\b(privacy notice|equal opportunity employer|reasonable accommodation|applicants must not use ai tools)\b/i.test(
      value,
    )
  );
}

function relevantRequirements(
  requirements: AtsRequirement[],
): AtsRequirement[] {
  const seen = new Set<string>();
  const result: AtsRequirement[] = [];
  for (const requirement of requirements) {
    const text = requirement.text.trim();
    if (isRequirementNoise(text)) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...requirement, text });
  }
  return result;
}

function buildScoringJobBlock(
  title: string,
  requirements: AtsRequirement[],
): string | null {
  const normalizedTitle = title.trim().toLowerCase();
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const requirement of requirements) {
    if (
      requirement.kind === 'seniority' &&
      requirement.text.trim().toLowerCase() === normalizedTitle
    ) {
      continue;
    }
    const line =
      requirement.terms.length > 0
        ? requirement.terms.map((term) => term.term).join(', ')
        : requirement.text.trim();
    const key = line.toLowerCase();
    if (!line || seen.has(key)) continue;
    seen.add(key);
    lines.push(line);
  }
  if (lines.length === 0) return null;
  return `Requirements:\n${lines.map((line) => `- ${line}`).join('\n')}`;
}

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
      terms: requirement.terms.map((term) => ({
        term: term.term,
        found: term.found,
      })),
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
    throw new Error('CV has no readable text.');
  }

  const policy = policyForLanguage(options.language ?? 'en');
  const now = options.now ?? new Date();
  const commonOptions = {
    jobCompany: job.company.trim() || undefined,
    now,
  };
  const rawReport = check(text, policy, {
    ...commonOptions,
    jobDescription: buildAtsJobDescription(job),
  });
  const requirements = relevantRequirements(rawReport.requirements);
  const scoringBlock = buildScoringJobBlock(job.title, requirements);
  const scoreReport = scoringBlock
    ? check(text, policy, {
        ...commonOptions,
        jobDescription: buildAtsJobDescription({
          title: job.title,
          description: scoringBlock,
        }),
      })
    : rawReport;

  const issues: AtsIssue[] = [...scoreReport.failedChecks]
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
    readinessScore: scoreReport.readinessScore,
    jobMatchScore: scoreReport.jobMatchScore,
    verdict: computeVerdict(scoreReport),
    checksPassed: scoreReport.checksPassed,
    checksTotal: scoreReport.checksTotal,
    wordCount: scoreReport.wordCount,
    matchedKeywords: scoreReport.matchedKeywords,
    missingKeywords: scoreReport.missingKeywords,
    missingSoftKeywords: scoreReport.missingKeywordGroups.soft,
    requirements: sortRequirements(requirements),
    issues,
    parsingWarnings: scoreReport.parsingWarnings,
    parsed: {
      name: scoreReport.parsed.name,
      email: scoreReport.parsed.email,
      phone: scoreReport.parsed.phone,
      roleCount: scoreReport.parsed.roles.length,
      skillCount: scoreReport.parsed.skills.length,
    },
  };
}

function formatKeyword(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (KEYWORD_CASING[lower]) return KEYWORD_CASING[lower];
  return lower
    .split(' ')
    .map((word) =>
      word ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word,
    )
    .join(' ');
}

function isUsableKeyword(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  if (!lower || lower.length < 2 || lower.length > 40) return false;
  if (INVALID_KEYWORDS.has(lower)) return false;
  if (!/[a-z]/i.test(lower)) return false;
  return /^[.a-z0-9+#/&' -]+$/i.test(lower);
}

export function collectAtsAutoFillKeywords(
  assessment: AtsAssessment,
): string[] {
  const rawCandidates: string[] = [];
  for (const requirement of assessment.requirements) {
    for (const term of requirement.terms) {
      if (!term.found) rawCandidates.push(term.term);
    }
  }
  for (const keyword of assessment.missingKeywords) {
    for (const part of keyword.split(/\s+or\s+/i)) {
      rawCandidates.push(part.trim());
    }
  }

  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const candidate of rawCandidates) {
    const normalized = candidate.trim().toLowerCase();
    if (!isUsableKeyword(normalized) || seen.has(normalized)) continue;
    seen.add(normalized);
    keywords.push(formatKeyword(normalized));
  }
  return keywords;
}

export function mergeAtsKeywordsIntoSkills(
  cv: CvDocument,
  keywords: string[],
): { cv: CvDocument; addedKeywords: string[] } {
  const seen = new Set(cv.skills.map((skill) => skill.trim().toLowerCase()));
  const skills = [...cv.skills];
  const addedKeywords: string[] = [];

  for (const keyword of keywords) {
    const trimmed = keyword.trim();
    const key = trimmed.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    skills.push(trimmed);
    addedKeywords.push(trimmed);
  }

  if (addedKeywords.length === 0) return { cv, addedKeywords: [] };
  return {
    cv: { ...cv, skills, edited: true, updatedAt: Date.now() },
    addedKeywords,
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
