-- Resultado das suítes de avaliação por agente. O gate de promoção lê a
-- última linha de cada agente.

CREATE TABLE IF NOT EXISTS eval_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent TEXT NOT NULL,
  aprovado INTEGER NOT NULL,
  total INTEGER NOT NULL,
  falhas INTEGER NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS eval_runs_agent ON eval_runs (agent, created_at);
