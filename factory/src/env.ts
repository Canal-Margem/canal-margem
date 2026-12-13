export interface Env {
  DB: D1Database;
  JOBS: DurableObjectNamespace;
  SANDBOX_WORKER: Fetcher;
  ARTIFACTS?: R2Bucket;
  GITHUB_APP_ID?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  GITHUB_INSTALLATION_ID?: string;
  GITHUB_PROJECT_OWNER?: string;
  GITHUB_PROJECT_NUMBER?: string;
  GITHUB_PROJECTS?: string;
  BATEDOR_REPO?: string;
  BATEDOR_FONTES?: string;
  EVAL_MAX_TOKENS?: string;
  GITHUB_WEBHOOK_SECRET?: string;
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_ADMIN_ROLE_IDS?: string;
  STATUS_TOKEN?: string;
  CF_VERSION_METADATA?: { id?: string; tag?: string; timestamp?: string };
  GITHUB_TOKEN?: string;
  OPENCODE_API_KEY?: string;
  DISCORD_WEBHOOK_PAINEL?: string;
  DISCORD_WEBHOOK_FEED?: string;
  DISCORD_WEBHOOK_ALERTAS?: string;
}

export interface JobRecord {
  id: string;
  repo: string;
  pull_request: number;
  sha: string;
  state: string;
  risk: string | null;
  verdict: string | null;
  attempts: number;
  paused_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface UsageSnapshot {
  status: string;
  rolling_percent: number | null;
  weekly_percent: number | null;
  monthly_percent: number | null;
  resets_at: string | null;
  captured_at: string;
}
