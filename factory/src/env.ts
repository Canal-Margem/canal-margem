export interface Env {
  DB: D1Database;
  JOBS: DurableObjectNamespace;
  GITHUB_WEBHOOK_SECRET?: string;
  DISCORD_PUBLIC_KEY?: string;
  STATUS_TOKEN?: string;
  GITHUB_TOKEN?: string;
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
