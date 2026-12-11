/**
 * Importa o inventário de TI por escola para `inventario_itens` no projeto
 * Supabase separado do inventário (INVENTARIO_SUPABASE_URL /
 * INVENTARIO_SUPABASE_SERVICE_ROLE_KEY no .env). Rodar antes
 * `inventario-schema.sql` no SQL Editor desse projeto.
 *
 * O JSON de entrada é gerado a partir das planilhas de inventário e NÃO
 * fica no repositório (tem série, hostname e e-mail de técnico).
 * Substitui o conteúdo da tabela: o inventário é um retrato, não um histórico.
 *
 * USO:  node inventario-importar.js <caminho/inventario-itens.json>
 */
import { readFileSync } from 'fs';
import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const { INVENTARIO_SUPABASE_URL, INVENTARIO_SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!INVENTARIO_SUPABASE_URL || !INVENTARIO_SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Configure INVENTARIO_SUPABASE_URL e INVENTARIO_SUPABASE_SERVICE_ROLE_KEY no .env.');
  process.exit(1);
}
const supabase = createClient(INVENTARIO_SUPABASE_URL, INVENTARIO_SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const STATUS = {
  'disponivel': 'Disponível',
  'em uso': 'Disponível',
  'danificado': 'Quebrado',
  'inservivel': 'Inservível',
  'em manutencao': 'Manutenção',
  'chamado aberto': 'Manutenção',
  'aguardando peca': 'Manutenção',
  'offline': 'Manutenção',
  'nao localizado': 'Extraviado',
};
const chave = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const texto = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('USO: node inventario-importar.js <inventario-itens.json>');
  process.exit(1);
}
const itens = JSON.parse(readFileSync(arquivo, 'utf8').replace(/^﻿/, ''));

// Linha de hardware sem categoria, marca, modelo nem descrição não identifica
// equipamento nenhum: entraria no portal só como "Sem categoria".
const semIdentificacao = (i) =>
  i.aba === 'Equipamentos de Hardware' && !texto(i.categoria) && !texto(i.marca) && !texto(i.modelo) && !texto(i.descricao);
const ignoradas = itens.filter(semIdentificacao);

const semStatus = new Set();
const linhas = itens.filter((i) => !semIdentificacao(i)).map((i) => {
  const status = STATUS[chave(i.status_inventario)];
  if (!status) semStatus.add(i.status_inventario);
  if (!i.unidade) throw new Error(`Item sem unidade: ${i.arquivo_origem} linha ${i.linha_origem}`);
  return {
    unidade: i.unidade,
    categoria: texto(i.categoria) || 'Sem categoria',
    marca: texto(i.marca) || '',
    modelo: texto(i.modelo) || '',
    numero_serie: texto(i.numero_serie),
    numero_etiqueta: texto(i.id_controle_interno),
    status,
    numero_chamado_manutencao: texto(i.numero_chamado),
    responsavel_atual: texto(i.tecnico_responsavel),
    data_cadastro: i.data_visita ? `${i.data_visita}T12:00:00Z` : undefined,
    cie: Number(i.cie),
    aba: i.aba,
    ambiente: texto(i.ambiente),
    hostname: texto(i.hostname),
    id_controle_interno: texto(i.id_controle_interno),
    status_inventario: i.status_inventario,
    avaliacao_tecnica: texto(i.avaliacao_tecnica),
    descricao: texto(i.descricao),
    data_abertura_chamado: i.data_abertura_chamado || null,
    data_visita: i.data_visita || null,
    tecnico_responsavel: texto(i.tecnico_responsavel),
    status_visita: texto(i.status_visita),
    observacoes: texto(i.observacoes),
    arquivo_origem: i.arquivo_origem,
    linha_origem: Number(i.linha_origem),
  };
});
if (semStatus.size) throw new Error(`Status sem correspondência: ${[...semStatus].join(', ')}`);

const { error: errLimpar } = await supabase.from('inventario_itens').delete().not('id', 'is', null);
if (errLimpar) throw new Error(`Falha ao limpar inventario_itens: ${errLimpar.message}`);

const BLOCO = 500;
for (let i = 0; i < linhas.length; i += BLOCO) {
  const { error } = await supabase.from('inventario_itens').insert(linhas.slice(i, i + BLOCO), { defaultToNull: false });
  if (error) throw new Error(`Falha no bloco ${i}-${i + BLOCO}: ${error.message}`);
  process.stdout.write(`\r${Math.min(i + BLOCO, linhas.length)}/${linhas.length}`);
}

const { count, error: errContar } = await supabase.from('inventario_itens').select('id', { count: 'exact', head: true });
if (errContar) throw new Error(errContar.message);
console.log(`\nImportados: ${count} de ${linhas.length} itens, ${new Set(linhas.map((l) => l.unidade)).size} unidades.`);
for (const i of ignoradas) console.log(`Ignorada (sem identificação): ${i.arquivo_origem} linha ${i.linha_origem}`);
