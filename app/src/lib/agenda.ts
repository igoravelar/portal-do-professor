import { alunosDaTurma, gradeSemanal, horarios, turmas, disciplinas, unidades, periodos } from '../data/mock';

/* ---------------------------------------------------------------- datas */
export const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
export const startOfWeek = (d: Date) => { const r = new Date(d.getFullYear(), d.getMonth(), d.getDate()); r.setDate(r.getDate() - r.getDay()); return r; };
export const sameDay = (a: Date, b: Date) => toISO(a) === toISO(b);
export const minutes = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

export const DIAS = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/* O protótipo usa um "agora" simulado igual ao cenário do Figma:
   quinta-feira da semana atual, 07:20 (1ª aula em andamento). */
const hoje = new Date();
export const NOW = (() => { const d = addDays(startOfWeek(hoje), 4); d.setHours(7, 20, 0, 0); return d; })();
export const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());
const SEMANA_ATUAL = toISO(startOfWeek(NOW));

/* ---------------------------------------------------------------- tipos */
export type Plano = {
  tema: string; objetivos: string; metodologia: string;
  validado?: boolean;                 // aprovado pelo coordenador
  rejeicao?: Rejeicao;                // devolvido pelo coordenador para correção
  topicos?: string[];                 // ids dos tópicos da Matriz Curricular (tela Planejamentos)
  campos?: Record<string, string>;    // campos de texto configurados pela escola
};
/** Plano rejeitado: observação do coordenador orientando a correção. */
export type Rejeicao = { obs: string; por: string; em: string };
export type Conteudo = { objetos: string; habilidades: string; ministrado: boolean };
export type Chamada = { feita: boolean; faltas: string[]; naoMinistrada: boolean };

export type Aula = {
  id: string;
  data: string;
  ordem: number;
  inicio: string;
  fim: string;
  turmaId: string;
  disciplinaId: string;
  unidadeId: string;
  plano: Plano | null;
  extra?: boolean;                    // aula criada fora da grade (sem modulação)
  conteudo: Conteudo;
  chamada: Chamada;
};

export type Tempo = 'realizada' | 'agora' | 'futura';

export function tempoDaAula(a: Aula, now = NOW): Tempo {
  const d = fromISO(a.data);
  const ini = new Date(d); ini.setHours(0, minutes(a.inicio), 0, 0);
  const fim = new Date(d); fim.setHours(0, minutes(a.fim), 0, 0);
  if (now >= fim) return 'realizada';
  if (now >= ini) return 'agora';
  return 'futura';
}

export const turmaDe = (a: Aula) => turmas.find(t => t.id === a.turmaId)!;
export const disciplinaDe = (a: Aula) => disciplinas.find(d => d.id === a.disciplinaId)!;
export const unidadeDe = (a: Aula) => unidades.find(u => u.id === a.unidadeId)!;
// Mesmo calendário de bimestres em qualquer ano letivo (o mock traz as datas de 2026).
export const periodoDaData = (iso: string) => periodos.find(p => iso.slice(5) >= p.inicio.slice(5) && iso.slice(5) <= p.fim.slice(5));

/* ------------------------------------------------------------- geração */
function rand(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

const OBS_REJEICAO = [
  'Os objetivos estão amplos demais. Descreva o que os alunos devem ser capazes de fazer ao fim da aula e relacione cada objetivo a uma habilidade da BNCC.',
  'Faltou indicar como a aprendizagem será verificada. Inclua uma atividade de avaliação (mesmo que rápida) e o critério de correção.',
  'A metodologia não prevê momento para os alunos com dificuldade. Acrescente uma estratégia de retomada ou atividade em níveis.',
  'O plano repete o da aula anterior. Avance para o próximo objeto de conhecimento ou explique por que a retomada é necessária.',
];
const COORDENADORA = 'Márcia Andrade (Coordenação Pedagógica)';
/* Planos rejeitados fixos na semana atual (dia-ordem-turma), para o protótipo ter exemplos visíveis. */
const REJEITADOS_SEMANA_ATUAL = new Set(['2-1-5c', '4-4-5a']);

const TEMAS: Record<string, string[]> = {
  mat: ['Frações equivalentes', 'Números decimais', 'Polígonos e lados', 'Medidas de comprimento', 'Problemas com as quatro operações'],
  dc: ['Roda de conversa: como me sinto hoje', 'Brincadeiras com cores e formas', 'Contação de histórias', 'Movimento e música', 'Explorando a natureza do pátio'],
  geo: ['Ângulos retos e não retos', 'Plano cartesiano', 'Simetria de reflexão', 'Figuras planas e espaciais', 'Ampliação e redução de figuras'],
  cie: ['Ciclo da água', 'Misturas e separação', 'Sistema digestório', 'Cadeias alimentares', 'Estados físicos da matéria'],
};

/** Situação das aulas da semana atual, reproduzindo a artboard Agenda1. */
type Cenario = { plano: boolean; conteudo: boolean; chamada: boolean; faltas: number };
const CENARIO_SEMANA_ATUAL: Record<string, Cenario> = {
  '1-1-5c': { plano: true, conteudo: true, chamada: true, faltas: 0 },
  '1-3-5c': { plano: true, conteudo: true, chamada: true, faltas: 2 },
  '1-4-5a': { plano: true, conteudo: true, chamada: true, faltas: 1 },
  '2-1-5c': { plano: true, conteudo: false, chamada: false, faltas: 0 },
  '2-2-5c': { plano: true, conteudo: true, chamada: true, faltas: 8 },
  '2-3-5c': { plano: true, conteudo: true, chamada: true, faltas: 1 },
  '2-5-5a': { plano: true, conteudo: false, chamada: true, faltas: 3 },
  '3-2-5c': { plano: false, conteudo: false, chamada: false, faltas: 0 },
  '3-4-5a': { plano: true, conteudo: true, chamada: true, faltas: 0 },
  '4-1-5c': { plano: true, conteudo: false, chamada: true, faltas: 4 },
  '4-2-5c': { plano: true, conteudo: false, chamada: false, faltas: 0 },
  '4-3-5c': { plano: false, conteudo: false, chamada: false, faltas: 0 },
  '4-4-5a': { plano: true, conteudo: false, chamada: false, faltas: 0 },
};

function gerarAula(data: Date, dia: number, ordem: number, turmaId: string, disciplinaId: string): Aula | null {
  const turma = turmas.find(t => t.id === turmaId)!;
  const h = horarios[turma.turno].find(x => x.ordem === ordem);
  if (!h) return null;
  const iso = toISO(data);
  const id = `${iso}-${turmaId}-${disciplinaId}-${ordem}`;
  const semana = toISO(startOfWeek(data));
  const base: Aula = {
    id, data: iso, ordem, inicio: h.inicio, fim: h.fim, turmaId, disciplinaId, unidadeId: turma.unidadeId,
    plano: null,
    conteudo: { objetos: '', habilidades: '', ministrado: false },
    chamada: { feita: false, faltas: [], naoMinistrada: false },
  };
  const r = rand(id);
  let c: Cenario;
  if (semana === SEMANA_ATUAL && CENARIO_SEMANA_ATUAL[`${dia}-${ordem}-${turmaId}`]) c = CENARIO_SEMANA_ATUAL[`${dia}-${ordem}-${turmaId}`];
  else if (semana < SEMANA_ATUAL) c = { plano: r > 0.04, conteudo: r > 0.1, chamada: r > 0.07, faltas: Math.floor(r * r * 5) };
  else c = { plano: semana === SEMANA_ATUAL ? r > 0.4 : r > 0.75, conteudo: false, chamada: false, faltas: 0 };

  const tema = TEMAS[disciplinaId][Math.floor(r * 5)];
  // Validação do coordenador: quase todas as aulas passadas; parte da semana atual (só dias anteriores a hoje).
  const validado = semana < SEMANA_ATUAL ? r > 0.15 : semana === SEMANA_ATUAL && dia < NOW.getDay() && rand(id + 'v') > 0.4;
  // Rejeição do coordenador: exemplos fixos na semana atual e alguns planos sorteados nas outras semanas.
  const rr = rand(id + 'r');
  const rejeitado = semana === SEMANA_ATUAL ? REJEITADOS_SEMANA_ATUAL.has(`${dia}-${ordem}-${turmaId}`) : rr < 0.14;
  const rejeicao: Rejeicao | undefined = rejeitado
    ? { obs: OBS_REJEICAO[Math.floor(rr * 1000) % OBS_REJEICAO.length], por: COORDENADORA, em: toISO(addDays(data, semana < SEMANA_ATUAL ? 1 : -2)) }
    : undefined;
  if (c.plano) base.plano = { tema, objetivos: `Compreender ${tema.toLowerCase()} a partir de situações do cotidiano.`, metodologia: 'Exposição dialogada, atividade em duplas e correção coletiva.', validado: validado && !rejeitado, ...(rejeicao ? { rejeicao } : {}) };
  if (c.conteudo) base.conteudo = { objetos: tema, habilidades: disciplinaId === 'mat' ? 'EF05MA03, EF05MA04' : disciplinaId === 'geo' ? 'EF05MA16, EF05MA17' : disciplinaId === 'dc' ? 'EI03EO03, EI03CG02' : 'EF05CI02', ministrado: true };
  if (c.chamada) {
    const alunos = alunosDaTurma(turmaId).filter(a => a.situacao === 'Cursando');
    const faltas = [...alunos].sort((a, b) => rand(id + a.id) - rand(id + b.id)).slice(0, c.faltas).map(a => a.id);
    base.chamada = { feita: true, faltas, naoMinistrada: false };
  }
  return base;
}

/* ------------------------------------------------------------ feriados
   Feriados nacionais (e o Dia do Professor) — não há aula nessas datas. */
const FERIADOS_FIXOS: Record<string, string> = {
  '01-01': 'Confraternização Universal', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho',
  '09-07': 'Independência do Brasil', '10-12': 'Nossa Senhora Aparecida', '10-15': 'Dia do Professor',
  '11-02': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Dia da Consciência Negra', '12-25': 'Natal',
};
const FERIADOS_MOVEIS: Record<string, string> = {
  '2025-03-03': 'Carnaval', '2025-03-04': 'Carnaval', '2025-04-18': 'Sexta-feira Santa', '2025-06-19': 'Corpus Christi',
  '2026-02-16': 'Carnaval', '2026-02-17': 'Carnaval', '2026-04-03': 'Sexta-feira Santa', '2026-06-04': 'Corpus Christi',
  '2027-02-08': 'Carnaval', '2027-02-09': 'Carnaval', '2027-03-26': 'Sexta-feira Santa', '2027-05-27': 'Corpus Christi',
  '2028-02-28': 'Carnaval', '2028-02-29': 'Carnaval', '2028-04-14': 'Sexta-feira Santa', '2028-06-15': 'Corpus Christi',
};
/** Nome do feriado na data (ISO), ou undefined. */
export const feriado = (iso: string): string | undefined => FERIADOS_MOVEIS[iso] ?? FERIADOS_FIXOS[iso.slice(5)];

/** Aulas do professor entre duas datas (inclusive), em ordem cronológica. */
export function gerarAulas(inicio: Date, fim: Date): Aula[] {
  const out: Aula[] = [];
  for (let d = new Date(inicio); d <= fim; d = addDays(d, 1)) {
    if (!periodoDaData(toISO(d))) continue; // fora do ano letivo
    if (feriado(toISO(d))) continue;        // feriado: sem aula
    for (const [dia, ordem, turmaId, discId] of gradeSemanal) {
      if (dia !== d.getDay()) continue;
      const a = gerarAula(d, dia, ordem, turmaId, discId);
      if (a) out.push(a);
    }
  }
  return out.sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));
}

/* ------------------------------------------------------ status da aula */
export type StatusLinha = { estado: 'ok' | 'pendente' | 'vazio'; valor?: string; acao: 'editar' | 'adicionar'; plano?: 'criado' | 'validado' | 'rejeitado' };

export function statusDaAula(a: Aula) {
  const tempo = tempoDaAula(a);
  const jaComecou = tempo !== 'futura';
  const plano: StatusLinha = a.plano ? { estado: 'ok', acao: 'editar', plano: a.plano.rejeicao ? 'rejeitado' : a.plano.validado ? 'validado' : 'criado' } : { estado: 'pendente', acao: 'adicionar' };
  const conteudo: StatusLinha = a.conteudo.ministrado
    ? { estado: 'ok', acao: 'editar' }
    : { estado: jaComecou ? 'pendente' : 'vazio', acao: 'adicionar' };
  const faltas: StatusLinha = a.chamada.feita
    ? { estado: 'ok', valor: pad(a.chamada.faltas.length), acao: 'editar' }
    : jaComecou ? { estado: 'pendente', valor: '00', acao: 'adicionar' } : { estado: 'vazio', acao: 'adicionar' };
  const pendencias = [plano, conteudo, faltas].filter(s => s.estado === 'pendente').length;
  return { tempo, plano, conteudo, faltas, pendencias };
}
