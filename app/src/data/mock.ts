/* Dados fictícios para o protótipo. A grade semanal do professor reproduz a
   artboard Agenda1 (Matemática · 5º ANO C) e acrescenta outras turmas para
   testar a visão "todas as minhas turmas". */

export type Unidade = { id: string; nome: string };
export type Turma = { id: string; unidadeId: string; nome: string; turno: string; etapa: 'infantil' | 'fundamental'; curto?: string };
export type Disciplina = { id: string; nome: string; sigla: string };
export type Periodo = { id: string; nome: string; inicio: string; fim: string };

export const unidades: Unidade[] = [
  { id: 'ml', nome: 'Escola Municipal Monteiro Lobato' },
  { id: 'pf', nome: 'Escola Municipal Paulo Freire' },
  { id: 'cc', nome: 'Escola Municipal Cora Coralina' },
];

export const turmas: Turma[] = [
  { id: '5c', unidadeId: 'ml', nome: '5º ANO C', turno: 'Matutino', etapa: 'fundamental' },
  { id: '5a', unidadeId: 'ml', nome: '5º ANO A', turno: 'Matutino', etapa: 'fundamental' },
  { id: '8a', unidadeId: 'pf', nome: '8º ANO A', turno: 'Vespertino', etapa: 'fundamental' },
  { id: 'j2b', unidadeId: 'pf', nome: 'JARDIM II B', turno: 'Vespertino', etapa: 'infantil', curto: 'J2B' },
  { id: 'j1a', unidadeId: 'pf', nome: 'JARDIM I A', turno: 'Vespertino', etapa: 'infantil', curto: 'J1A' },
  { id: '4b', unidadeId: 'cc', nome: '4º ANO B', turno: 'Vespertino', etapa: 'fundamental' },
];

export const disciplinas: Disciplina[] = [
  { id: 'mat', nome: 'Matemática', sigla: 'MAT' },
  { id: 'cie', nome: 'Ciências', sigla: 'CIE' },
  { id: 'dc', nome: 'Diário comum', sigla: 'DC' }, // Educação Infantil: um diário único, sem disciplinas
];

/** Disciplinas que o professor leciona em cada turma. */
export const lotacao: Record<string, string[]> = { '5c': ['mat'], '5a': ['cie'], '8a': ['mat'], j2b: ['dc'], j1a: ['dc'], '4b': ['mat'] };

export const periodos: Periodo[] = [
  { id: 'b1', nome: '1º BIMESTRE', inicio: '2026-02-02', fim: '2026-04-17' },
  { id: 'b2', nome: '2º BIMESTRE', inicio: '2026-04-20', fim: '2026-07-03' },
  { id: 'b3', nome: '3º BIMESTRE', inicio: '2026-07-27', fim: '2026-09-30' },
  { id: 'b4', nome: '4º BIMESTRE', inicio: '2026-10-01', fim: '2026-12-18' },
];

/** Horário das aulas por turno (ordem → início/fim). */
export const horarios: Record<string, { ordem: number; inicio: string; fim: string }[]> = {
  Matutino: [
    { ordem: 1, inicio: '07:00', fim: '07:50' },
    { ordem: 2, inicio: '07:50', fim: '08:40' },
    { ordem: 3, inicio: '08:40', fim: '09:30' },
    { ordem: 4, inicio: '09:50', fim: '10:40' },
    { ordem: 5, inicio: '10:40', fim: '11:30' },
  ],
  Vespertino: [
    { ordem: 1, inicio: '13:00', fim: '13:50' },
    { ordem: 2, inicio: '13:50', fim: '14:40' },
    { ordem: 3, inicio: '14:40', fim: '15:30' },
  ],
};

/** Grade semanal do professor: [dia da semana (0=dom), ordem, turma, disciplina]. */
export const gradeSemanal: [number, number, string, string][] = [
  [1, 1, '5c', 'mat'], [1, 3, '5c', 'mat'], [1, 4, '5a', 'cie'],
  [2, 1, '5c', 'mat'], [2, 2, '5c', 'mat'], [2, 3, '5c', 'mat'], [2, 5, '5a', 'cie'],
  [3, 2, '5c', 'mat'], [3, 4, '5a', 'cie'],
  [4, 1, '5c', 'mat'], [4, 2, '5c', 'mat'], [4, 3, '5c', 'mat'], [4, 4, '5a', 'cie'],
  [5, 1, '5a', 'cie'], [5, 2, '5a', 'cie'], [5, 1, '8a', 'mat'], [5, 2, '8a', 'mat'],
  [1, 1, '4b', 'mat'], [1, 2, '4b', 'mat'], [3, 1, '4b', 'mat'], [4, 2, '4b', 'mat'],
  // Educação Infantil (EM Paulo Freire, tarde): horários livres da grade vespertina
  [2, 1, 'j2b', 'dc'], [2, 2, 'j2b', 'dc'], [3, 2, 'j2b', 'dc'], [4, 1, 'j2b', 'dc'],
  [1, 3, 'j1a', 'dc'], [2, 3, 'j1a', 'dc'], [3, 3, 'j1a', 'dc'],
];

const nomes = [
  'Ana Beatriz Oliveira', 'Bruno Henrique Santos', 'Carla Mendes Vieira', 'Davi Lucas Rocha', 'Eduardo Gomes Paiva',
  'Fernanda Lima', 'Gabriel Souza', 'Helena Castro', 'Iago Martins', 'Júlia Costa', 'Kauã Ferreira', 'Laura Ribeiro',
  'Lucas Silva', 'Manuela Araújo', 'Marcos Souza', 'Maria Eduarda Pires', 'Miguel Barbosa', 'Nicole Cardoso',
  'Otávio Nunes', 'Pedro Henrique Alves', 'Rafaela Duarte', 'Samuel Teixeira', 'Sofia Moreira', 'Theo Cavalcanti',
  'Valentina Correia', 'Vitor Hugo Lopes', 'Yasmin Freitas',
];

/** Situações do aluno na turma, como no ERP. Só "Cursando" aceita lançamentos.
    ("Aprovado c/ progressão" e "Aprovado Com Progressão" eram duas opções iguais no sistema atual: viraram uma só.) */
export const SITUACOES = [
  'Cursando', 'Transferido', 'Trancado', 'Aprovado', 'Aproveitamento', 'Reprovado', 'Reprovado por Falta', 'Aprovado c/ progressão',
  'Cancelado', 'Aprovado pelo conselho', 'Desistente', 'Promoção Automática', 'Reclassificado', 'Sem movimentação',
] as const;
export type Situacao = typeof SITUACOES[number];
/** Grupo visual: em curso, saiu da turma, resultado final positivo ou negativo. */
export const grupoSituacao = (s: Situacao): 'ativo' | 'saida' | 'aprovado' | 'reprovado' =>
  s === 'Cursando' ? 'ativo'
  : ['Reprovado', 'Reprovado por Falta'].includes(s) ? 'reprovado'
  : ['Aprovado', 'Aproveitamento', 'Aprovado c/ progressão', 'Aprovado pelo conselho', 'Promoção Automática', 'Reclassificado'].includes(s) ? 'aprovado'
  : 'saida';

export type Aluno = { id: string; numero: number; nome: string; situacao: Situacao; desde?: string };

/** Quem saiu da turma no ano corrente (5º ANO C): número → situação e data. */
const SAIDAS: Record<string, Record<number, [Situacao, string]>> = {
  '5c': { 27: ['Transferido', '2026-08-14'], 22: ['Desistente', '2026-09-22'], 9: ['Trancado', '2026-10-06'] },
  '8a': { 24: ['Transferido', '2026-05-11'] },
  j2b: { 11: ['Transferido', '2026-09-08'] },
};

const nomesInfantil = [
  'Alice Moura Lima', 'Antônio Rezende', 'Aylla Pietra Santana', 'Benício Carvalho', 'Bethânia Pires de Souza', 'Cecília Ramos',
  'Davi Luca Fernandes', 'Elisa Prado Nogueira', 'Emanuelly Morais', 'Gael Vicente Leite', 'Heitor Batista', 'Helena Duarte Rocha',
  'Isis Gabrielly Campos', 'Joaquim Alves', 'Lara Monteiro', 'Lorenzo Brito', 'Maitê Castelo', 'Noah Teodoro Ferraz', 'Pietra Moura',
  'Ravi Siqueira Cunha',
];

export function alunosDaTurma(turmaId: string): Aluno[] {
  if (turmas.find(t => t.id === turmaId)?.etapa === 'infantil') {
    const total = turmaId === 'j2b' ? 18 : 16, off = turmaId === 'j1a' ? 4 : 0;
    return Array.from({ length: total }, (_, i) => ({
      id: `${turmaId}-a${i + 1}`, numero: i + 1, nome: nomesInfantil[(i + off) % nomesInfantil.length],
      situacao: SAIDAS[turmaId]?.[i + 1]?.[0] ?? 'Cursando', desde: SAIDAS[turmaId]?.[i + 1]?.[1],
    }));
  }
  const offset = turmaId === '5a' ? 5 : turmaId === '8a' ? 11 : 0;
  const total = turmaId === '8a' ? 24 : 27;
  return Array.from({ length: total }, (_, i) => ({
    id: `${turmaId}-a${i + 1}`,
    numero: i + 1,
    nome: nomes[(i + offset) % nomes.length],
    situacao: SAIDAS[turmaId]?.[i + 1]?.[0] ?? 'Cursando',
    desde: SAIDAS[turmaId]?.[i + 1]?.[1],
  }));
}

export type Notificacao = { id: string; titulo: string; texto: string; quando: string; lida: boolean };

export const notificacoesIniciais: Notificacao[] = [
  { id: 'n1', titulo: 'Plano rejeitado', texto: 'A coordenação rejeitou o plano de terça (1ª aula, 5º ANO C) e deixou uma observação.', quando: 'há 2 h', lida: false },
  { id: 'n2', titulo: 'Prazo do bimestre', texto: 'O 4º bimestre fecha em 18/12. Confira as notas pendentes.', quando: 'ontem', lida: false },
  { id: 'n3', titulo: 'Novo tutorial', texto: 'Veja como lançar a chamada pelo celular.', quando: '3 dias', lida: true },
];
