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
  topicos?: string[];                 // ids dos tópicos da Matriz Curricular (tela Planejamentos)
  campos?: Record<string, string>;    // campos de texto configurados pela escola
};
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
export const periodoDaData = (iso: string) => periodos.find(p => iso >= p.inicio && iso <= p.fim);

/* ------------------------------------------------------------- geração */
function rand(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

const TEMAS: Record<string, string[]> = {
  mat: ['Frações equivalentes', 'Números decimais', 'Polígonos e lados', 'Medidas de comprimento', 'Problemas com as quatro operações'],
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
  else if (semana < SEMANA_ATUAL) c = { plano: r > 0.04, conteudo: r > 0.1, chamada: r > 0.07, faltas: Math.floor(r * 7) };
  else c = { plano: semana === SEMANA_ATUAL ? r > 0.4 : r > 0.75, conteudo: false, chamada: false, faltas: 0 };

  const tema = TEMAS[disciplinaId][Math.floor(r * 5)];
  // Validação do coordenador: quase todas as aulas passadas; parte da semana atual (só dias anteriores a hoje).
  const validado = semana < SEMANA_ATUAL ? r > 0.15 : semana === SEMANA_ATUAL && dia < NOW.getDay() && rand(id + 'v') > 0.4;
  if (c.plano) base.plano = { tema, objetivos: `Compreender ${tema.toLowerCase()} a partir de situações do cotidiano.`, metodologia: 'Exposição dialogada, atividade em duplas e correção coletiva.', validado };
  if (c.conteudo) base.conteudo = { objetos: tema, habilidades: disciplinaId === 'mat' ? 'EF05MA03, EF05MA04' : 'EF05CI02', ministrado: true };
  if (c.chamada) {
    const alunos = alunosDaTurma(turmaId).filter(a => a.situacao === 'Matriculado');
    const faltas = [...alunos].sort((a, b) => rand(id + a.id) - rand(id + b.id)).slice(0, c.faltas).map(a => a.id);
    base.chamada = { feita: true, faltas, naoMinistrada: false };
  }
  return base;
}

/** Aulas do professor entre duas datas (inclusive), em ordem cronológica. */
export function gerarAulas(inicio: Date, fim: Date): Aula[] {
  const out: Aula[] = [];
  for (let d = new Date(inicio); d <= fim; d = addDays(d, 1)) {
    if (!periodoDaData(toISO(d))) continue; // fora do ano letivo
    for (const [dia, ordem, turmaId, discId] of gradeSemanal) {
      if (dia !== d.getDay()) continue;
      const a = gerarAula(d, dia, ordem, turmaId, discId);
      if (a) out.push(a);
    }
  }
  return out.sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));
}

/* ------------------------------------------------------ status da aula */
export type StatusLinha = { estado: 'ok' | 'pendente' | 'vazio'; valor?: string; acao: 'editar' | 'adicionar'; plano?: 'criado' | 'validado' };

export function statusDaAula(a: Aula) {
  const tempo = tempoDaAula(a);
  const jaComecou = tempo !== 'futura';
  const plano: StatusLinha = a.plano ? { estado: 'ok', acao: 'editar', plano: a.plano.validado ? 'validado' : 'criado' } : { estado: 'pendente', acao: 'adicionar' };
  const conteudo: StatusLinha = a.conteudo.ministrado
    ? { estado: 'ok', acao: 'editar' }
    : { estado: jaComecou ? 'pendente' : 'vazio', acao: 'adicionar' };
  const faltas: StatusLinha = a.chamada.feita
    ? { estado: 'ok', valor: pad(a.chamada.faltas.length), acao: 'editar' }
    : jaComecou ? { estado: 'pendente', valor: '00', acao: 'adicionar' } : { estado: 'vazio', acao: 'adicionar' };
  const pendencias = [plano, conteudo, faltas].filter(s => s.estado === 'pendente').length;
  return { tempo, plano, conteudo, faltas, pendencias };
}
