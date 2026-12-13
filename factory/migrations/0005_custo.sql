-- Consumo de modelo por run, para o digest e a revisão de custo.

ALTER TABLE runs ADD COLUMN tokens INTEGER;
ALTER TABLE runs ADD COLUMN cost REAL;

-- Tokens consumidos pela suíte de eval de cada agente.
ALTER TABLE eval_runs ADD COLUMN tokens INTEGER NOT NULL DEFAULT 0;
