import type { Job, Profile, ScoreResult, Settings } from './types';
import { clamp } from './util';

type SkillDef = [canonical: string, ...aliases: string[]];

const SKILL_DEFS: SkillDef[] = [
  ['JavaScript', 'javascript', 'js', 'es6', 'ecmascript'],
  ['TypeScript', 'typescript', 'ts'],
  ['Python', 'python', 'py'],
  ['Go', 'golang', 'go lang'],
  ['Java', 'java'],
  ['Kotlin', 'kotlin'],
  ['Swift', 'swift'],
  ['C#', 'c#', 'csharp', '.net', 'dotnet'],
  ['C++', 'c++', 'cpp'],
  ['PHP', 'php'],
  ['Ruby', 'ruby', 'rails'],
  ['Rust', 'rust'],
  ['Scala', 'scala'],
  ['Elixir', 'elixir'],
  ['Dart', 'dart'],
  ['SQL', 'sql'],
  ['HTML', 'html', 'html5'],
  ['CSS', 'css', 'css3'],
  ['React', 'react', 'reactjs', 'react.js'],
  ['Next.js', 'next.js', 'nextjs'],
  ['Vue', 'vue', 'vuejs', 'vue.js'],
  ['Angular', 'angular'],
  ['Svelte', 'svelte'],
  ['React Native', 'react native'],
  ['Flutter', 'flutter'],
  ['Android', 'android'],
  ['iOS', 'ios'],
  ['Node.js', 'node.js', 'nodejs', 'node'],
  ['Express', 'express', 'expressjs'],
  ['NestJS', 'nestjs', 'nest.js'],
  ['Django', 'django'],
  ['Flask', 'flask'],
  ['FastAPI', 'fastapi'],
  ['Spring Boot', 'spring boot', 'spring'],
  ['Laravel', 'laravel'],
  ['REST APIs', 'rest', 'rest api', 'restful', 'api design'],
  ['GraphQL', 'graphql'],
  ['gRPC', 'grpc'],
  ['WebSocket', 'websocket', 'websockets'],
  ['PostgreSQL', 'postgresql', 'postgres', 'psql'],
  ['MySQL', 'mysql', 'mariadb'],
  ['MongoDB', 'mongodb', 'mongo'],
  ['Redis', 'redis'],
  ['Elasticsearch', 'elasticsearch', 'elastic search', 'opensearch'],
  ['DynamoDB', 'dynamodb'],
  ['Cassandra', 'cassandra'],
  ['SQLite', 'sqlite'],
  ['Kafka', 'kafka'],
  ['RabbitMQ', 'rabbitmq', 'amqp'],
  ['Pub/Sub', 'pubsub', 'pub/sub'],
  ['Airflow', 'airflow', 'apache airflow'],
  ['Spark', 'spark', 'apache spark', 'pyspark'],
  ['Hadoop', 'hadoop'],
  ['dbt', 'dbt'],
  ['Snowflake', 'snowflake'],
  ['BigQuery', 'bigquery'],
  ['Docker', 'docker', 'containers'],
  ['Kubernetes', 'kubernetes', 'k8s'],
  ['Terraform', 'terraform'],
  ['Ansible', 'ansible'],
  ['Jenkins', 'jenkins'],
  ['GitHub Actions', 'github actions'],
  ['GitLab CI', 'gitlab ci', 'gitlab-ci'],
  ['CI/CD', 'ci/cd', 'cicd', 'continuous integration', 'continuous delivery'],
  ['AWS', 'aws', 'amazon web services'],
  ['GCP', 'gcp', 'google cloud', 'google cloud platform'],
  ['Azure', 'azure', 'microsoft azure'],
  ['Linux', 'linux', 'unix'],
  ['Nginx', 'nginx'],
  ['Observability', 'observability', 'monitoring', 'prometheus', 'grafana', 'datadog'],
  ['System Design', 'system design', 'distributed systems', 'microservices', 'architecture'],
  ['Microservices', 'microservices', 'microservice'],
  ['Event-Driven', 'event-driven', 'event driven', 'cqrs', 'event sourcing'],
  ['Machine Learning', 'machine learning', 'ml'],
  ['Deep Learning', 'deep learning', 'neural networks'],
  ['NLP', 'nlp', 'natural language processing'],
  ['Computer Vision', 'computer vision', 'opencv'],
  ['LLM', 'llm', 'large language model', 'generative ai', 'genai'],
  ['PyTorch', 'pytorch'],
  ['TensorFlow', 'tensorflow'],
  ['Pandas', 'pandas'],
  ['NumPy', 'numpy'],
  ['Data Analysis', 'data analysis', 'data analytics'],
  ['Data Engineering', 'data engineering', 'etl', 'elt'],
  ['Data Warehousing', 'data warehouse', 'data warehousing'],
  ['Tableau', 'tableau'],
  ['Power BI', 'power bi', 'powerbi'],
  ['Product Management', 'product management', 'product manager'],
  ['Agile', 'agile', 'scrum', 'kanban'],
  ['Jira', 'jira', 'confluence'],
  ['Figma', 'figma'],
  ['UI/UX', 'ui/ux', 'ux design', 'user experience', 'usability'],
  ['SEO', 'seo', 'search engine optimization'],
  ['Digital Marketing', 'digital marketing', 'growth marketing'],
  ['Salesforce', 'salesforce'],
  ['SAP', 'sap'],
  ['TDD', 'tdd', 'test-driven', 'test driven'],
  ['Unit Testing', 'unit testing', 'unit test', 'jest', 'vitest', 'pytest'],
  ['E2E Testing', 'e2e', 'end-to-end testing', 'playwright', 'cypress', 'selenium'],
  ['Git', 'git', 'github', 'gitlab', 'version control'],
  ['Performance Optimization', 'performance optimization', 'performance tuning', 'latency'],
  ['Scalability', 'scalability', 'high traffic', 'high-throughput', 'high throughput'],
  ['Security', 'security', 'appsec', 'owasp'],
  ['OAuth', 'oauth', 'openid', 'sso'],
  ['Payments', 'payment', 'payments', 'payment gateway'],
  ['Fintech', 'fintech', 'financial technology'],
];

const ALIAS_TO_CANONICAL = new Map<string, string>();
const PATTERNS: { canonical: string; regex: RegExp }[] = [];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
}

function aliasRegex(alias: string): RegExp {
  const escaped = escapeRegex(alias);
  const left = /^[a-z0-9]/i.test(alias) ? '(?<![a-z0-9])' : '(?<![a-z0-9+#])';
  const right = /[a-z0-9]$/i.test(alias) ? '(?![a-z0-9])' : '(?![a-z0-9+#])';
  return new RegExp(`${left}${escaped}${right}`, 'gi');
}

for (const [canonical, ...aliases] of SKILL_DEFS) {
  ALIAS_TO_CANONICAL.set(canonical.toLowerCase(), canonical);
  PATTERNS.push({ canonical, regex: aliasRegex(canonical) });
  for (const alias of aliases) {
    ALIAS_TO_CANONICAL.set(alias.toLowerCase(), canonical);
    PATTERNS.push({ canonical, regex: aliasRegex(alias) });
  }
}

export function canonicalizeSkill(value: string): string {
  const key = value.trim().toLowerCase();
  return ALIAS_TO_CANONICAL.get(key) ?? value.trim();
}

function extractSkillCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { canonical, regex } of PATTERNS) {
    regex.lastIndex = 0;
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      counts.set(canonical, (counts.get(canonical) ?? 0) + matches.length);
    }
  }
  return counts;
}

const TITLE_STOP = new Set([
  'senior',
  'sr',
  'junior',
  'jr',
  'lead',
  'staff',
  'principal',
  'head',
  'manager',
  'intern',
  'internship',
  'remote',
  'hybrid',
  'onsite',
  'contract',
  'fulltime',
  'full',
  'time',
  'part',
  'urgent',
  'hiring',
  'at',
  'the',
  'a',
  'an',
  'of',
  'and',
  'for',
  'in',
  'id',
]);

const LEVEL_WORDS: { regex: RegExp; level: number }[] = [
  { regex: /\bintern|magang\b/i, level: 1 },
  { regex: /\bjunior|\bjr\b|entry.level\b/i, level: 2 },
  { regex: /\bmid\b|intermediate\b/i, level: 3 },
  { regex: /\bsenior|\bsr\b\b/i, level: 4 },
  { regex: /\blead\b|\bprincipal\b|\bstaff\b|\bhead\b|\bmanager\b/i, level: 5 },
];

const ROLE_FAMILIES: { name: string; regex: RegExp }[] = [
  { name: 'backend', regex: /back.?end|server.?side|api|platform/i },
  { name: 'frontend', regex: /front.?end|ui engineer|react|vue|angular/i },
  { name: 'fullstack', regex: /full.?stack/i },
  { name: 'mobile', regex: /mobile|android|ios|flutter|react native/i },
  { name: 'data', regex: /data|analytics|business intelligence|\bbi\b/i },
  { name: 'ml', regex: /machine learning|\bml\b|\bai\b|data scientist|artificial intelligence/i },
  { name: 'devops', regex: /devops|\bsre\b|platform engineer|infrastructure|cloud engineer/i },
  { name: 'qa', regex: /\bqa\b|quality assurance|test engineer|sdet/i },
  { name: 'security', regex: /security|appsec|penetration/i },
  { name: 'product', regex: /product manager|product owner|product lead/i },
  { name: 'design', regex: /designer|ux|ui\/ux|product design/i },
];

function titleTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/\.$/, ''))
    .filter((t) => t.length > 1 && !TITLE_STOP.has(t));
}

function roleFamily(value: string): string | undefined {
  for (const family of ROLE_FAMILIES) {
    if (family.regex.test(value)) return family.name;
  }
  return undefined;
}

function levelFromTitle(title: string): number | undefined {
  for (const { regex, level } of LEVEL_WORDS) {
    if (regex.test(title)) return level;
  }
  return undefined;
}

function yearsOfExperience(profile: Profile): number {
  const starts = profile.experience
    .map((exp) => Number.parseInt(exp.start.slice(0, 4), 10))
    .filter((year) => Number.isFinite(year) && year > 1970);
  const ends = profile.experience
    .filter((exp) => !/present|now|current/i.test(exp.end))
    .map((exp) => Number.parseInt(exp.end.slice(0, 4), 10))
    .filter((year) => Number.isFinite(year) && year > 1970);

  if (starts.length === 0) return 0;

  const earliest = Math.min(...starts);
  const latest = ends.length > 0 ? Math.max(...ends) : new Date().getFullYear();
  return clamp(latest - earliest, 0, 30);
}

function titleSimilarityFor(profile: Profile, jobTitle: string): number {
  const targets = [
    profile.headline,
    ...profile.experience.slice(0, 2).map((exp) => exp.title),
  ].filter(Boolean);

  const jobTokens = new Set(titleTokens(jobTitle));
  if (jobTokens.size === 0) return 0.5;

  let best = 0;
  for (const target of targets) {
    const targetTokens = new Set(titleTokens(target));
    if (targetTokens.size === 0) continue;

    let overlap = 0;
    for (const token of targetTokens) {
      if (jobTokens.has(token)) overlap += 1;
    }
    const union = new Set([...targetTokens, ...jobTokens]).size;
    let score = union > 0 ? overlap / union : 0;

    if (overlap > 0) score += 0.15;
    const targetFamily = roleFamily(target);
    const jobFamily = roleFamily(jobTitle);
    if (targetFamily && targetFamily === jobFamily) score += 0.3;
    else if (targetFamily && jobFamily && targetFamily !== jobFamily) score -= 0.1;

    best = Math.max(best, score);
  }
  return clamp(best, 0, 1);
}

function seniorityFit(profile: Profile, job: Job): number {
  const years = yearsOfExperience(profile);
  const currentTitle = profile.experience[0]?.title ?? profile.headline;
  const profileLevel =
    levelFromTitle(currentTitle) ??
    (years < 2 ? 2 : years < 5 ? 3 : years < 8 ? 4 : 5);
  const jobLevel = levelFromTitle(job.title);

  let titleScore = 0.65;
  if (jobLevel !== undefined) {
    const diff = Math.abs(jobLevel - profileLevel);
    titleScore = diff === 0 ? 1 : diff === 1 ? 0.7 : 0.35;
  }

  const requiredMatch = /(\d{1,2})\s*\+?\s*(?:years|tahun|yrs)/i.exec(
    `${job.description ?? ''} ${job.title}`,
  );
  const requiredYears = requiredMatch ? Number.parseInt(requiredMatch[1] ?? '', 10) : undefined;

  let yearScore = 0.65;
  if (requiredYears !== undefined && Number.isFinite(requiredYears)) {
    if (years >= requiredYears) yearScore = 1;
    else if (years + 1 >= requiredYears) yearScore = 0.75;
    else yearScore = 0.4;
  }

  return jobLevel !== undefined || requiredYears !== undefined
    ? titleScore * 0.6 + yearScore * 0.4
    : 0.65;
}

function locationFit(profile: Profile, job: Job): number {
  const jobLocation = (job.location ?? '').toLowerCase();
  const profileLocation = profile.location.toLowerCase();
  if (!jobLocation) return 0.65;
  if (/remote|anywhere|wfh|work from home|fully remote/.test(jobLocation)) return 1;
  if (/hybrid/.test(jobLocation)) return 0.92;

  const profileCity = profileLocation.split(',')[0]?.trim() ?? '';
  if (profileCity && jobLocation.includes(profileCity)) return 1;
  if (/indonesia|jakarta|bandung|surabaya|yogyakarta|remote/.test(jobLocation)) return 0.78;
  return 0.4;
}

function freshnessFit(postedAt: string | undefined): number {
  if (!postedAt) return 0.65;
  const value = postedAt.toLowerCase();
  let days: number | undefined;

  if (/just posted|today|baru saja|hari ini/.test(value)) days = 0;
  else if (/yesterday|kemarin/.test(value)) days = 1;
  else {
    const relative = /(\d+)\s*(?:\+|plus)?\s*(d|day|days|h|hour|hours|w|week|weeks|mo|month|months)\b/.exec(
      value,
    );
    if (relative) {
      const amount = Number.parseInt(relative[1] ?? '0', 10);
      const unit = relative[2] ?? 'd';
      if (unit.startsWith('h')) days = 0;
      else if (unit.startsWith('w')) days = amount * 7;
      else if (unit.startsWith('mo')) days = amount * 30;
      else days = amount;
    } else {
      const parsed = Date.parse(postedAt);
      if (Number.isFinite(parsed)) {
        days = Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000));
      }
    }
  }

  if (days === undefined) return 0.65;
  if (days <= 3) return 1;
  if (days <= 7) return 0.9;
  if (days <= 14) return 0.75;
  if (days <= 30) return 0.55;
  return 0.3;
}

export function scoreJob(profile: Profile, job: Job, settings: Settings): ScoreResult {
  const text = `${job.title}\n${job.description ?? ''}\n${job.snippet ?? ''}`;
  const jdCounts = extractSkillCounts(text);
  const ranked = [...jdCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([skill]) => skill);

  const profileSkills = new Set(
    [
      ...profile.skills,
      ...profile.experience.flatMap((exp) => exp.tech),
      ...profile.projects.flatMap((project) => project.tech),
    ].map(canonicalizeSkill),
  );

  const matched = ranked.filter((skill) => profileSkills.has(skill));
  const missing = ranked.filter((skill) => !profileSkills.has(skill));

  let skillCoverage: number;
  if (profileSkills.size === 0) skillCoverage = 0.25;
  else if (ranked.length === 0) skillCoverage = 0.55;
  else {
    const denominator = clamp(ranked.length, 4, 12);
    skillCoverage = clamp(matched.length / denominator, 0, 1);
  }

  const titleScore = titleSimilarityFor(profile, job.title);
  const seniority = seniorityFit(profile, job);
  const location = locationFit(profile, job);
  const freshness = freshnessFit(job.postedAt);

  let score =
    100 *
    (0.4 * skillCoverage +
      0.25 * titleScore +
      0.15 * seniority +
      0.1 * location +
      0.1 * freshness);

  const reasons: string[] = [];
  reasons.push(
    ranked.length > 0
      ? `${matched.length} of ${ranked.length} identified skill terms matched`
      : 'No explicit skill terms found in the description',
  );

  if (titleScore >= 0.75) reasons.push('Job title closely matches your headline');
  else if (titleScore >= 0.45) reasons.push('Job title is adjacent to your role');
  else reasons.push('Job title differs from your target role');

  if (seniority >= 0.8) reasons.push('Seniority looks aligned');
  else if (seniority < 0.5) reasons.push('Seniority may be a stretch or a step down');

  if (location >= 0.9) reasons.push('Location or remote policy fits');
  else if (location < 0.5) reasons.push('Location may not fit');

  if (freshness >= 0.9) reasons.push('Posted recently');
  else if (freshness < 0.4) reasons.push('Posting looks stale');

  const mustHave = settings.mustHaveKeywords
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
  const missingMustHave = mustHave.filter(
    (keyword) => !text.toLowerCase().includes(keyword),
  );
  if (missingMustHave.length > 0) {
    const penalty = Math.min(24, missingMustHave.length * 12);
    score -= penalty;
    reasons.push(`Missing must-have keyword: ${missingMustHave.join(', ')}`);
  }

  return {
    score: Math.round(clamp(score, 0, 100)),
    matchedSkills: matched.slice(0, 12),
    missingSkills: missing.slice(0, 10),
    reasons,
  };
}
