/* Dados fictícios para o protótipo. A grade semanal do professor reproduz a
   artboard Agenda1 (Matemática · 5º ANO C) e acrescenta outras turmas para
   testar a visão "todas as minhas turmas". */

export type Unidade = { id: string; nome: string };
export type Turma = { id: string; unidadeId: string; nome: string; turno: string };
export type Disciplina = { id: string; nome: string; sigla: string };
export type Periodo = { id: string; nome: string; inicio: string; fim: string };

export const unidades: Unidade[] = [
  { id: 'ml', nome: 'Escola Municipal Monteiro Lobato' },
  { id: 'pf', nome: 'Escola Municipal Paulo Freire' },
  { id: 'cc', nome: 'Escola Municipal Cora Coralina' },
];

export const turmas: Turma[] = [
  { id: '5c', unidadeId: 'ml', nome: '5º ANO C', turno: 'Matutino' },
  { id: '5a', unidadeId: 'ml', nome: '5º ANO A', turno: 'Matutino' },
  { id: '8a', unidadeId: 'pf', nome: '8º ANO A', turno: 'Vespertino' },
  { id: '4b', unidadeId: 'cc', nome: '4º ANO B', turno: 'Vespertino' },
];

export const disciplinas: Disciplina[] = [
  { id: 'mat', nome: 'Matemática', sigla: 'MAT' },
  { id: 'cie', nome: 'Ciências', sigla: 'CIE' },
];

/** Disciplinas que o professor leciona em cada turma. */
export const lotacao: Record<string, string[]> = { '5c': ['mat'], '5a': ['cie'], '8a': ['mat'], '4b': ['mat'] };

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
];

const nomes = [
  'Ana Beatriz Oliveira', 'Bruno Henrique Santos', 'Carla Mendes Vieira', 'Davi Lucas Rocha', 'Eduardo Gomes Paiva',
  'Fernanda Lima', 'Gabriel Souza', 'Helena Castro', 'Iago Martins', 'Júlia Costa', 'Kauã Ferreira', 'Laura Ribeiro',
  'Lucas Silva', 'Manuela Araújo', 'Marcos Souza', 'Maria Eduarda Pires', 'Miguel Barbosa', 'Nicole Cardoso',
  'Otávio Nunes', 'Pedro Henrique Alves', 'Rafaela Duarte', 'Samuel Teixeira', 'Sofia Moreira', 'Theo Cavalcanti',
  'Valentina Correia', 'Vitor Hugo Lopes', 'Yasmin Freitas',
];

export type Aluno = { id: string; numero: number; nome: string; situacao: 'Matriculado' | 'Transferido' };

export function alunosDaTurma(turmaId: string): Aluno[] {
  const offset = turmaId === '5a' ? 5 : turmaId === '8a' ? 11 : 0;
  const total = turmaId === '8a' ? 24 : 27;
  return Array.from({ length: total }, (_, i) => ({
    id: `${turmaId}-a${i + 1}`,
    numero: i + 1,
    nome: nomes[(i + offset) % nomes.length],
    situacao: turmaId === '5c' && i === 26 ? 'Transferido' : 'Matriculado',
  }));
}

export type Notificacao = { id: string; titulo: string; texto: string; quando: string; lida: boolean };

export const notificacoesIniciais: Notificacao[] = [
  { id: 'n1', titulo: 'Plano rejeitado', texto: 'A coordenação rejeitou o plano de terça (1ª aula, 5º ANO C) e deixou uma observação.', quando: 'há 2 h', lida: false },
  { id: 'n2', titulo: 'Prazo do bimestre', texto: 'O 4º bimestre fecha em 18/12. Confira as notas pendentes.', quando: 'ontem', lida: false },
  { id: 'n3', titulo: 'Novo tutorial', texto: 'Veja como lançar a chamada pelo celular.', quando: '3 dias', lida: true },
];
