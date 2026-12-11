-- Inventário de TI por escola (planilhas de inventário da URE), fonte de
-- leitura alternativa a `equipamentos` (`?fonte=inventario`).
-- Roda no projeto Supabase SEPARADO do inventário (não no do SCE).
-- As colunas lidas pelo backend repetem os nomes de `equipamentos`; o resto
-- guarda a linha da planilha como veio.
-- RLS ativo e SEM policies: só a service role (backend) lê ou escreve.

CREATE TABLE IF NOT EXISTS inventario_itens (
  id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unidade                      TEXT NOT NULL,
  categoria                    TEXT NOT NULL,
  marca                        TEXT NOT NULL DEFAULT '',
  modelo                       TEXT NOT NULL DEFAULT '',
  patrimonio                   TEXT,
  numero_serie                 TEXT,
  numero_etiqueta              TEXT,
  status                       TEXT NOT NULL CHECK (status IN (
                                 'Disponível', 'Manutenção', 'Emprestado', 'Extraviado',
                                 'Inservível', 'Em verificação', 'Quebrado', 'Removido')),
  status_manutencao            TEXT,
  vinculado_blue_monitor       TEXT NOT NULL DEFAULT 'Não',
  numero_chamado_manutencao    TEXT,
  responsavel_atual            TEXT,
  data_cadastro                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data_ultima_atualizacao      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cadastrado_por               TEXT NOT NULL DEFAULT 'inventario',
  ultima_alteracao_por         TEXT,
  tipo_emprestimo              TEXT,
  escola_destino               TEXT,
  boletim_ocorrencia_anexo_url TEXT,

  cie                          INTEGER NOT NULL,
  aba                          TEXT NOT NULL,
  ambiente                     TEXT,
  hostname                     TEXT,
  id_controle_interno          TEXT,
  status_inventario            TEXT NOT NULL,
  avaliacao_tecnica            TEXT,
  descricao                    TEXT,
  data_abertura_chamado        DATE,
  data_visita                  DATE,
  tecnico_responsavel          TEXT,
  status_visita                TEXT,
  observacoes                  TEXT,
  arquivo_origem               TEXT NOT NULL,
  linha_origem                 INTEGER NOT NULL,
  importado_em                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (arquivo_origem, aba, linha_origem)
);

CREATE INDEX IF NOT EXISTS idx_inventario_itens_unidade ON inventario_itens(unidade);
CREATE INDEX IF NOT EXISTS idx_inventario_itens_status ON inventario_itens(status);
CREATE INDEX IF NOT EXISTS idx_inventario_itens_categoria ON inventario_itens(categoria);
CREATE INDEX IF NOT EXISTS idx_inventario_itens_cie ON inventario_itens(cie);
CREATE INDEX IF NOT EXISTS idx_inventario_itens_aba ON inventario_itens(aba);

ALTER TABLE inventario_itens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON inventario_itens FROM anon, authenticated;

-- O que o portal mostra no modo inventário: só a aba de hardware. As demais
-- abas (TVs, rede, recarga) ficam guardadas na tabela.
CREATE OR REPLACE VIEW inventario_hardware WITH (security_invoker = true) AS
  SELECT * FROM inventario_itens WHERE aba = 'Equipamentos de Hardware';

REVOKE ALL ON inventario_hardware FROM anon, authenticated;
