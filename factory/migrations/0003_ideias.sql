-- Ideias recebidas pelo modal /ideia no Discord, antes da triagem.

CREATE TABLE IF NOT EXISTS ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_user TEXT NOT NULL,
  resumo TEXT NOT NULL,
  links TEXT,
  intencao TEXT,
  state TEXT NOT NULL DEFAULT 'recebida',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS ideas_state ON ideas (state, created_at);
