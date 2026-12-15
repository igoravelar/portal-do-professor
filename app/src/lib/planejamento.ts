import { BNCC_CIE_5, BNCC_MAT_5, DCGO_MAT_4, type TopicoBruto } from '../data/matrizes';
import { disciplinas, turmas } from '../data/mock';
import type { Aula, Plano } from './agenda';

/* ------------------------------------------------------------ Matriz */
export const MAX_NIVEIS = 5;

export type Topico = { id: string; nivel: number; paiId: string | null; texto: string; codigo: string | null; ordem: number };
export type Matriz = {
  id: string;
  nome: string;          // "BNCC", "DCGO ampliado"
  descricao: string;     // "Matemática · 5º ano"
  niveis: string[];      // nome de cada nível (1..n, n ≤ 5)
  topicos: Topico[];
  porId: Map<string, Topico>;
  filhos: Map<string | null, Topico[]>;
};

function montar(id: string, nome: string, descricao: string, niveis: string[], brutos: TopicoBruto[]): Matriz {
  const topicos = brutos.map(([tid, nivel, paiId, texto, codigo], ordem) => ({ id: tid, nivel, paiId, texto, codigo, ordem }));
  const porId = new Map(topicos.map(t => [t.id, t]));
  const filhos = new Map<string | null, Topico[]>();
  for (const t of topicos) { const l = filhos.get(t.paiId) ?? []; l.push(t); filhos.set(t.paiId, l); }
  return { id, nome, descricao, niveis, topicos, porId, filhos };
}

const MATRIZES = {
  'bncc-mat-5': montar('bncc-mat-5', 'BNCC', 'Matemática · 5º ano', ['Unidade temática', 'Objeto de conhecimento', 'Habilidade'], BNCC_MAT_5),
  'bncc-cie-5': montar('bncc-cie-5', 'BNCC', 'Ciências · 5º ano', ['Unidade temática', 'Objeto de conhecimento', 'Habilidade'], BNCC_CIE_5),
  'dcgo-mat-4': montar('dcgo-mat-4', 'DCGO ampliado', 'Matemática · 4º ano', ['Unidade temática', 'Objeto de conhecimento', 'Habilidade (BNCC)', 'Habilidade desdobrada (DCGO)'], DCGO_MAT_4),
};

/* --------------------------------------------- Configuração por escola
   Cada escola escolhe se trabalha com Matriz Curricular e quais campos de
   texto o plano tem. Os campos seguem os exemplos do sistema atual.     */
export type CampoPlano = { id: string; label: string; placeholder: string; rows?: number };
export type ConfigEscola = { matriz: 'bncc' | 'dcgo' | null; campos: CampoPlano[] };

export const CONFIG_ESCOLA: Record<string, ConfigEscola> = {
  ml: { // Monteiro Lobato: BNCC
    matriz: 'bncc',
    campos: [
      { id: 'metodologia', label: 'Metodologia', placeholder: 'Como a aula vai acontecer: etapas, dinâmicas, materiais...', rows: 5 },
      { id: 'conteudo', label: 'Conteúdo', placeholder: 'O que será trabalhado nesta aula...', rows: 3 },
      { id: 'avaliacao', label: 'Avaliação', placeholder: 'Como você vai verificar a aprendizagem...', rows: 3 },
    ],
  },
  cc: { // Cora Coralina: Documento Curricular para Goiás ampliado
    matriz: 'dcgo',
    campos: [
      { id: 'metodologia', label: 'Metodologia', placeholder: 'Como a aula vai acontecer: etapas, dinâmicas...', rows: 5 },
      { id: 'recursos', label: 'Recursos didáticos', placeholder: 'Materiais, jogos, tecnologias...', rows: 3 },
      { id: 'avaliacao', label: 'Avaliação', placeholder: 'Como você vai verificar a aprendizagem...', rows: 3 },
    ],
  },
  pf: { // Paulo Freire: sem Matriz, só campos (como no sistema atual)
    matriz: null,
    campos: [
      { id: 'componente', label: 'Componente curricular', placeholder: 'Ex.: Matemática', rows: 2 },
      { id: 'objetos', label: 'Objetos de conhecimento', placeholder: 'Quais objetos de conhecimento serão trabalhados...', rows: 3 },
      { id: 'habilidades', label: 'Habilidades a serem desenvolvidas nesta(s) aula(s)', placeholder: 'Ex.: (EF08MA01) ...', rows: 3 },
      { id: 'metodologia', label: 'Metodologia (descrição das propostas)', placeholder: 'Como a aula vai acontecer...', rows: 4 },
      { id: 'avaliacao', label: 'Avaliação (verificação da aprendizagem dos estudantes acerca do objeto)', placeholder: 'Como você vai verificar a aprendizagem...', rows: 3 },
    ],
  },
};

const anoDaTurma = (turmaId: string) => Number(turmas.find(t => t.id === turmaId)?.nome.match(/^(\d+)/)?.[1]);

/** Matriz da escola para a turma e a disciplina. `null` + motivo quando não há. */
export function matrizDa(unidadeId: string, turmaId: string, disciplinaId: string): { matriz: Matriz | null; motivo?: string } {
  const cfg = CONFIG_ESCOLA[unidadeId];
  if (!cfg?.matriz) return { matriz: null, motivo: 'sem-matriz' };
  const ano = anoDaTurma(turmaId);
  if (cfg.matriz === 'bncc' && (disciplinaId === 'mat' || disciplinaId === 'geo') && ano === 5) // Geometria usa a matriz de Matemática (unidade Geometria)
    return { matriz: MATRIZES['bncc-mat-5'] };
  if (cfg.matriz === 'bncc' && disciplinaId === 'cie' && ano === 5) return { matriz: MATRIZES['bncc-cie-5'] };
  if (cfg.matriz === 'dcgo' && disciplinaId === 'mat' && ano === 4) return { matriz: MATRIZES['dcgo-mat-4'] };
  const d = disciplinas.find(x => x.id === disciplinaId)?.nome ?? 'esta disciplina';
  // Caso raro: a escola usa Matriz, mas ela ainda não foi configurada no ERP Centi para esta disciplina/ano.
  return { matriz: null, motivo: `A Matriz Curricular de ${d} do ${ano}º ano ainda não foi configurada no ERP Centi.` };
}

/** Cadeia do tópico até a raiz, da raiz para baixo (inclui o próprio). */
export function cadeia(m: Matriz, id: string): string[] {
  const out: string[] = [];
  for (let t = m.porId.get(id); t; t = t.paiId ? m.porId.get(t.paiId) : undefined) out.unshift(t.id);
  return out;
}

/** O tópico e todos os seus descendentes. */
export function subarvore(m: Matriz, id: string): string[] {
  const out = [id];
  for (const f of m.filhos.get(id) ?? []) out.push(...subarvore(m, f.id));
  return out;
}

/** Ordena ids na ordem da matriz. */
export const ordenar = (m: Matriz, ids: Iterable<string>) => [...ids].sort((a, b) => (m.porId.get(a)?.ordem ?? 0) - (m.porId.get(b)?.ordem ?? 0));

/* ------------------------------------------------------- Rascunho */
export type Rascunho = { topicos: string[]; campos: Record<string, string> };

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Planos antigos (gerados na agenda) não têm tópicos: escolhe um caminho estável na matriz. */
function topicosDeExemplo(m: Matriz, seed: string): string[] {
  const raizes = m.filhos.get(null) ?? [];
  const r = raizes[hash(seed) % raizes.length];
  const ids = [r.id];
  let nivel = [r];
  for (let n = 2; n <= m.niveis.length; n++) {
    const prox: Topico[] = [];
    for (const p of nivel) {
      const fs = m.filhos.get(p.id) ?? [];
      if (!fs.length) continue;
      const k = Math.min(fs.length, n === m.niveis.length ? 2 : 1);
      const ini = hash(seed + n + p.id) % fs.length;
      for (let i = 0; i < k; i++) prox.push(fs[(ini + i) % fs.length]);
    }
    ids.push(...prox.map(t => t.id));
    nivel = prox;
  }
  return ordenar(m, new Set(ids));
}

/** Converte o plano salvo da aula no rascunho que a tela edita. */
export function rascunhoDe(aula: Aula, cfg: ConfigEscola, m: Matriz | null): Rascunho {
  const p = aula.plano;
  const campos: Record<string, string> = {};
  for (const c of cfg.campos) {
    campos[c.id] = p?.campos?.[c.id] ?? (!p ? '' :
      c.id === 'metodologia' ? p.metodologia :
      c.id === 'conteudo' || c.id === 'objetos' ? p.tema :
      c.id === 'habilidades' ? p.objetivos :
      c.id === 'componente' ? (disciplinas.find(d => d.id === aula.disciplinaId)?.nome ?? '') : '');
  }
  const topicos = !p || !m ? [] : p.topicos ?? topicosDeExemplo(m, aula.id);
  return { topicos, campos };
}

export const rascunhoVazio = (r: Rascunho) => r.topicos.length === 0 && Object.values(r.campos).every(v => !v.trim());
/** Com Matriz, só há plano se houver ao menos um tópico; sem Matriz, basta algum campo preenchido. */
export const semConteudo = (r: Rascunho, m: Matriz | null) => (m ? r.topicos.length === 0 : rascunhoVazio(r));

/** Rascunho → plano salvo (sempre volta para "aguardando validação"). */
export function planoDe(r: Rascunho, m: Matriz | null): Plano {
  const raiz = m && r.topicos.map(id => m.porId.get(id)).find(t => t && t.nivel === 2);
  return {
    tema: r.campos.conteudo || r.campos.objetos || raiz?.texto || 'Plano da aula',
    objetivos: r.campos.habilidades || r.topicos.map(id => m?.porId.get(id)?.codigo).filter(Boolean).join(', '),
    metodologia: r.campos.metodologia ?? '',
    validado: false,
    topicos: [...r.topicos],
    campos: { ...r.campos },
  };
}
