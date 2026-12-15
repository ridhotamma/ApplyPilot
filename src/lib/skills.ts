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
  const seen = new Set<string>();
  for (const alias of [canonical, ...aliases]) {
    const key = alias.toLowerCase();
    ALIAS_TO_CANONICAL.set(key, canonical);
    if (seen.has(key)) continue;
    seen.add(key);
    PATTERNS.push({ canonical, regex: aliasRegex(alias) });
  }
}

export function canonicalizeSkill(value: string): string {
  const trimmed = value.trim();
  return ALIAS_TO_CANONICAL.get(trimmed.toLowerCase()) ?? trimmed;
}

export function extractSkillCounts(text: string): Map<string, number> {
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

export function profileSkillSet(profile: {
  skills: string[];
  experience: { tech: string[] }[];
  projects: { tech: string[] }[];
}): Set<string> {
  return new Set(
    [
      ...profile.skills,
      ...profile.experience.flatMap((exp) => exp.tech),
      ...profile.projects.flatMap((project) => project.tech),
    ].map(canonicalizeSkill),
  );
}
