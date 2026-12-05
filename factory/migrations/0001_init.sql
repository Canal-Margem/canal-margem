-- Fila e estado dos jobs da fábrica.

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  repo TEXT NOT NULL,
  pull_request INTEGER NOT NULL,
  sha TEXT NOT NULL,
  state TEXT NOT NULL,
  risk TEXT,
  verdict TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  paused_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS jobs_repo_pr_sha ON jobs (repo, pull_request, sha);
CREATE INDEX IF NOT EXISTS jobs_state ON jobs (state, updated_at);

-- Eventos recebidos do GitHub, deduplicados pelo delivery ID.

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delivery TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  repo TEXT,
  number INTEGER,
  received_at TEXT NOT NULL
);

-- Aprovações humanas, com rastro de quem decidiu.

CREATE TABLE IF NOT EXISTS approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor_discord TEXT NOT NULL,
  actor_github TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS approvals_job ON approvals (job_id, created_at);

-- Consumo da cota do OpenCode Go no momento da consulta.

CREATE TABLE IF NOT EXISTS usage_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL,
  rolling_percent REAL,
  weekly_percent REAL,
  monthly_percent REAL,
  resets_at TEXT,
  captured_at TEXT NOT NULL
);

-- Trilha de auditoria das ações automáticas.

CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);

CREATE INDEX IF NOT EXISTS audit_at ON audit (at);
