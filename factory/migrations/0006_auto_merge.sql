-- Controle do auto-merge nativo da Entrega.
-- Fica desligado até o ruleset exigir o gate `agent/delivery`; com ele ligado,
-- a Entrega habilita o auto-merge nativo do GitHub além de publicar o gate.

INSERT INTO controls (name, value, updated_at, updated_by)
VALUES ('auto_merge_nativo', 'off', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'migracao')
ON CONFLICT(name) DO NOTHING;
