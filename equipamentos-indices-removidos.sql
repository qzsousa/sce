-- Permite recadastrar patrimônio/número de série de um equipamento "Removido".
--
-- Os índices únicos contavam os itens removidos (soft-delete), enquanto o
-- server.js os ignora na checagem de duplicidade: a gravação falhava com 23505
-- e o usuário via "Erro interno do servidor".
--
-- Rodar uma vez no SQL Editor do projeto Supabase do SCE. Não altera dados.
BEGIN;

DROP INDEX IF EXISTS idx_equipamentos_patrimonio_unique;
CREATE UNIQUE INDEX idx_equipamentos_patrimonio_unique
  ON equipamentos(patrimonio) WHERE patrimonio IS NOT NULL AND status <> 'Removido';

DROP INDEX IF EXISTS idx_equipamentos_numero_serie_unique;
CREATE UNIQUE INDEX idx_equipamentos_numero_serie_unique
  ON equipamentos(numero_serie) WHERE numero_serie IS NOT NULL AND status <> 'Removido';

COMMIT;
