import { alunosDaTurma, type Aluno } from '../data/mock';

/* =====================================================================
   Relatórios — catálogo (FR-10, PL-09, NT-12, AT-09 e RA-01 a RA-03)
   No sistema atual cada relatório fica escondido no botão "Imprimir" da
   sua aba. Aqui eles ganham um submenu próprio: cada opção abre uma tela
   com o formulário dos parâmetros e a barra Limpar · Gerar no rodapé.
   Os campos são declarados aqui; a tela (RelatorioPage) só os desenha.
   ===================================================================== */
export type RelKey =
  | 'rel-diario' | 'rel-verso' | 'rel-livro'
  | 'rel-plano'
  | 'rel-ficha' | 'rel-mapa-final' | 'rel-mapa-periodo' | 'rel-acompanhamento'
  | 'rel-acessos'
  | 'rel-pei' | 'rel-pedagogico' | 'rel-parecer' | 'rel-aee';

export type Opcao = { value: string; label: string; hint?: string };
export type Vals = Record<string, string | string[]>;
type Base = { id: string; rotulo: string; dica?: string; quando?: (v: Vals) => boolean };
export type CampoRel =
  | (Base & { tipo: 'seg' | 'select'; opcoes: Opcao[]; padrao: string })
  | (Base & { tipo: 'mes' })          // mês do ano letivo (aparece quando a abrangência é "mês")
  | (Base & { tipo: 'datas'; inicial?: 'semana' | 'mes' }) // data inicial e final num calendário (padrão: semana atual ou mês atual)
  | (Base & { tipo: 'disciplinas' })  // só a do filtro ou várias
  | (Base & { tipo: 'alunos' });      // lista com marcar todos

export type RelDef = {
  key: RelKey; menu: string; titulo: string; grupo: string; desc: string;
  campos: CampoRel[]; regras: string[];
  /** relatórios de educação especial (Relatórios › Educação Integrativa) */
  especial?: { periodicidade: 'anual' | 'bimestral'; publico: string; criterio: (m: Marca) => boolean; exigePreenchido: boolean };
};

/* ---------- campos que se repetem */
const ORDEM: CampoRel = { id: 'ordem', tipo: 'seg', rotulo: 'Ordenação dos alunos', padrao: 'alfa', opcoes: [{ value: 'alfa', label: 'Alfabética' }, { value: 'num', label: 'Nº do diário' }] };
const ORIENTACAO: CampoRel = { id: 'orientacao', tipo: 'seg', rotulo: 'Orientação da página', padrao: 'paisagem', opcoes: [{ value: 'paisagem', label: 'Paisagem' }, { value: 'retrato', label: 'Retrato' }] };
/** Período do relatório: data inicial e final num calendário (um mês, o bimestre ou dias que atravessam meses). */
const PERIODO: CampoRel = { id: 'datas', tipo: 'datas', inicial: 'mes', rotulo: 'Período do relatório', dica: 'Um mês, o bimestre ou qualquer intervalo de dias, mesmo em meses diferentes.' };
const ALUNOS: CampoRel = { id: 'alunos', tipo: 'alunos', rotulo: 'Alunos', dica: 'Uma ficha por aluno marcado.' };
const DISCIPLINAS: CampoRel = { id: 'disciplinas', tipo: 'disciplinas', rotulo: 'Disciplinas' };

export const RELATORIOS: RelDef[] = [
  /* ------------------------------------------------ Frequência (FR-10) */
  {
    key: 'rel-diario', menu: 'Diário de classe', titulo: 'Diário de classe', grupo: 'Diário e planejamento',
    desc: 'Frequência dos alunos aula a aula, no mês ou no bimestre.',
    campos: [PERIODO,
      { id: 'tipo', tipo: 'seg', rotulo: 'Tipo de impressão', dica: 'Em branco sai a grade sem as faltas, para preencher à mão.', padrao: 'padrao', opcoes: [{ value: 'padrao', label: 'Padrão' }, { value: 'branco', label: 'Em branco' }] },
      ORIENTACAO, ORDEM],
    regras: ['Saem só as aulas lançadas por você, como docente ativo na turma.', 'Alunos transferidos ou desistentes aparecem até a data de saída.'],
  },
  {
    key: 'rel-verso', menu: 'Verso do diário', titulo: 'Verso do diário', grupo: 'Diário e planejamento',
    desc: 'Conteúdos ministrados em cada aula, no mês ou no bimestre.',
    campos: [PERIODO, ORIENTACAO, DISCIPLINAS,
      { id: 'modelo', tipo: 'seg', rotulo: 'Modelo', dica: 'No modelo Planejamento, sai o plano de aula no lugar do conteúdo ministrado.', padrao: 'padrao', opcoes: [{ value: 'padrao', label: 'Padrão' }, { value: 'planejamento', label: 'Planejamento' }] },
      { id: 'formaPlano', tipo: 'seg', rotulo: 'Forma do planejamento', padrao: 'individual', quando: v => v.modelo === 'planejamento', opcoes: [{ value: 'individual', label: 'Individualizado' }, { value: 'unificado', label: 'Unificado' }] }],
    regras: ['Saem só as aulas lançadas por você.', 'O período escolhido é respeitado (no sistema atual, o mês valia mesmo quando se pedia o bimestre).'],
  },
  {
    key: 'rel-livro', menu: 'Livro de matrícula', titulo: 'Livro de matrícula', grupo: 'Diário e planejamento',
    desc: 'Registro de matrícula de todos os alunos da turma.',
    campos: [PERIODO,
      { id: 'modelo', tipo: 'seg', rotulo: 'Modelo', padrao: 'I', opcoes: [{ value: 'I', label: 'Modelo I' }, { value: 'II', label: 'Modelo II' }, { value: 'III', label: 'Modelo III' }] },
      ORDEM],
    regras: ['Traz a turma inteira, não só os seus alunos.'],
  },
  /* ---------------------------------------------- Planejamento (PL-09) */
  {
    key: 'rel-plano', menu: 'Plano de aula', titulo: 'Plano de aula', grupo: 'Diário e planejamento',
    desc: 'Os planos de aula lançados entre duas datas.',
    campos: [
      { id: 'tipo', tipo: 'select', rotulo: 'Tipo', dica: 'Aparecem só os tipos habilitados para o nível de ensino da turma.', padrao: 'padrao', opcoes: [
        { value: 'padrao', label: 'Padrão', hint: 'um plano por aula' },
        { value: 'unificado', label: 'Unificado', hint: 'todas as disciplinas da turma juntas' },
        { value: 'conferencia', label: 'Conferência', hint: 'resumo para a coordenação conferir' },
        { value: 'padrao2', label: 'Padrão II', hint: 'layout alternativo' },
        { value: 'padrao2u', label: 'Padrão II-Unificado', hint: 'layout alternativo, disciplinas juntas' }] },
      { ...DISCIPLINAS, quando: v => v.tipo !== 'unificado' && v.tipo !== 'padrao2u' },
      { id: 'datas', tipo: 'datas', rotulo: 'Intervalo de datas' }],
    regras: ['Sai o plano lançado por você. No tipo Unificado, a coordenação da unidade recebe o de todos os docentes da turma.', 'A data final não pode ser anterior à inicial.'],
  },
  /* -------------------------------------------- Notas e conceitos (NT-12) */
  {
    key: 'rel-ficha', menu: 'Ficha individual', titulo: 'Ficha individual de avaliação', grupo: 'Avaliações e atividades',
    desc: 'Notas ou conceitos de cada aluno, uma ficha por aluno.',
    campos: [
      { id: 'tipo', tipo: 'select', rotulo: 'Modelo da ficha', padrao: 'padrao', opcoes: [
        { value: 'padrao', label: 'Padrão' }, { value: 'branco', label: 'Em branco', hint: 'sem as notas, para preencher à mão' },
        { value: 'modelo2', label: 'Modelo II' }, { value: 'avaliacoes', label: 'Avaliações', hint: 'cada avaliação do bimestre' }, { value: 'modelo3', label: 'Modelo III' }] },
      { id: 'avaliacao', tipo: 'seg', rotulo: 'Tipo de avaliação', padrao: 'numerica', opcoes: [{ value: 'numerica', label: 'Numérica' }, { value: 'conceitual', label: 'Conceitual' }] },
      { id: 'abrangencia', tipo: 'seg', rotulo: 'Período', dica: 'Um bimestre ou o ano letivo inteiro. Vem marcado o bimestre do filtro.', padrao: 'periodo', opcoes: [
        { value: 'b1', label: '1º bimestre' }, { value: 'b2', label: '2º bimestre' }, { value: 'b3', label: '3º bimestre' }, { value: 'b4', label: '4º bimestre' }, { value: 'ano', label: 'Ano letivo' }] },
      DISCIPLINAS,
      { id: 'assinaturas', tipo: 'seg', rotulo: 'Assinaturas', dica: 'Linhas de assinatura do professor, da coordenação e do responsável.', padrao: 'nao', opcoes: [{ value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Não' }] },
      ORDEM, ALUNOS],
    regras: ['Alunos fora de “Cursando” saem com a situação ao lado do nome.'],
  },
  {
    key: 'rel-mapa-final', menu: 'Mapa de média final', titulo: 'Mapa de média final', grupo: 'Avaliações e atividades',
    desc: 'A média de cada bimestre e a média final de todos os alunos da turma.',
    campos: [ORDEM],
    regras: ['Bimestres ainda sem média saem com traço.'],
  },
  {
    key: 'rel-mapa-periodo', menu: 'Mapa do bimestre', titulo: 'Mapa de notas do bimestre', grupo: 'Avaliações e atividades',
    desc: 'Todas as avaliações do bimestre do filtro, aluno por aluno.',
    campos: [
      { id: 'formato', tipo: 'seg', rotulo: 'Cabeçalho das colunas', dica: 'Sigla ocupa menos espaço quando há muitas avaliações.', padrao: 'padrao', opcoes: [{ value: 'padrao', label: 'Nome da avaliação' }, { value: 'sigla', label: 'Sigla' }] },
      ORDEM],
    regras: ['Sai o bimestre escolhido no filtro da tela.'],
  },
  {
    key: 'rel-acompanhamento', menu: 'Acompanhamento', titulo: 'Ficha de acompanhamento', grupo: 'Avaliações e atividades',
    desc: 'Evolução de cada aluno nos itens avaliados, bimestre a bimestre.',
    campos: [
      { id: 'abrangencia', tipo: 'seg', rotulo: 'Período', dica: 'Um bimestre ou o ano letivo inteiro. Vem marcado o bimestre do filtro.', padrao: 'periodo', opcoes: [
        { value: 'b1', label: '1º bimestre' }, { value: 'b2', label: '2º bimestre' }, { value: 'b3', label: '3º bimestre' }, { value: 'b4', label: '4º bimestre' }, { value: 'ano', label: 'Ano letivo' }] },
      { id: 'modelo', tipo: 'seg', rotulo: 'Modelo', padrao: 'I', opcoes: [{ value: 'I', label: 'Modelo I' }, { value: 'II', label: 'Modelo II' }, { value: 'III', label: 'Modelo III' }] },
      ORDEM, ALUNOS],
    regras: ['Gerar não muda o bimestre do filtro da tela (no sistema atual mudava sem avisar).'],
  },
  /* ------------------------------------------------- Atividades (AT-09) */
  {
    key: 'rel-acessos', menu: 'Acesso às atividades', titulo: 'Acesso às atividades', grupo: 'Avaliações e atividades',
    desc: 'Data e IP do último acesso de cada aluno ao Portal do Aluno.',
    campos: [ORDEM],
    regras: ['Considera os acessos da turma e da disciplina no ano letivo inteiro.', 'Alunos que nunca acessaram saem com o campo vazio.'],
  },
  /* --------------------------------------- Educação Integrativa (RA-01 a RA-03) */
  {
    key: 'rel-pei', menu: 'PEI', titulo: 'Plano Educacional Individualizado (PEI)', grupo: 'Educação Integrativa',
    desc: 'Plano anual de cada aluno de AEE, de inclusão ou com deficiência.',
    campos: [ALUNOS],
    especial: { periodicidade: 'anual', publico: 'alunos de AEE, de inclusão ou com deficiência', criterio: m => m.aee || m.inclusao || m.deficiencia, exigePreenchido: false },
    regras: ['Sai com o ano letivo do filtro.', 'Aluno sem PEI preenchido sai com os campos em branco.'],
  },
  {
    key: 'rel-pedagogico', menu: 'Pedagógico', titulo: 'Relatório pedagógico', grupo: 'Educação Integrativa',
    desc: 'Relatório bimestral dos alunos com deficiência.',
    campos: [ALUNOS],
    especial: { periodicidade: 'bimestral', publico: 'alunos com deficiência', criterio: m => m.deficiencia, exigePreenchido: true },
    regras: ['Só pode ser emitido para quem já tem o relatório do bimestre preenchido.'],
  },
  {
    key: 'rel-parecer', menu: 'Parecer descritivo', titulo: 'Parecer descritivo pedagógico', grupo: 'Educação Integrativa',
    desc: 'Parecer bimestral dos alunos em investigação de laudo.',
    campos: [ALUNOS],
    especial: { periodicidade: 'bimestral', publico: 'alunos em investigação de laudo', criterio: m => m.investigacao, exigePreenchido: true },
    regras: ['Só pode ser emitido para quem já tem o parecer do bimestre preenchido.'],
  },
  {
    key: 'rel-aee', menu: 'AEE', titulo: 'Relatório do AEE', grupo: 'Educação Integrativa',
    desc: 'Relatório bimestral do Atendimento Educacional Especializado.',
    campos: [ALUNOS],
    especial: { periodicidade: 'bimestral', publico: 'alunos de AEE', criterio: m => m.aee, exigePreenchido: false },
    regras: ['Aluno sem relatório preenchido no bimestre sai com os campos em branco.'],
  },
];

export const relDef = (k: string) => RELATORIOS.find(r => r.key === k);
export const ehRelatorio = (k: string): k is RelKey => k.startsWith('rel-');

/* =====================================================================
   Educação Integrativa — marcações dos alunos e campos de cada relatório
   (no sistema real vêm da ficha do aluno e da configuração do município
   em "Campos do relatório avaliativo", por matriz, série e ano letivo)
   ===================================================================== */
export type Marca = { aee: boolean; inclusao: boolean; deficiencia: boolean; investigacao: boolean };
const MARCAS: Record<number, Partial<Marca>> = {
  3: { aee: true, deficiencia: true }, 7: { investigacao: true }, 12: { aee: true, inclusao: true },
  16: { deficiencia: true }, 19: { aee: true, deficiencia: true }, 23: { investigacao: true },
};
export const marcaDe = (a: Aluno): Marca => ({ aee: false, inclusao: false, deficiencia: false, investigacao: false, ...MARCAS[a.numero] });
export const rotulosMarca = (m: Marca) => [m.aee && 'AEE', m.inclusao && 'Inclusão', m.deficiencia && 'Deficiência', m.investigacao && 'Laudo em investigação'].filter(Boolean) as string[];
export const alunosEspeciais = (turmaId: string, def: RelDef) =>
  def.especial ? alunosDaTurma(turmaId).filter(a => def.especial!.criterio(marcaDe(a))) : [];

export type CampoEsp =
  | { id: string; tipo: 'texto'; rotulo: string; obrig?: boolean }
  | { id: string; tipo: 'conceitual'; rotulo: string; obrig?: boolean; opcoes: string[] }
  /** `exclusiva`: opção que desmarca as outras (ex.: “Não realizou”) */
  | { id: string; tipo: 'multipla'; rotulo: string; obrig?: boolean; opcoes: string[]; exclusiva?: string }
  | { id: string; tipo: 'unica'; rotulo: string };
/* Campos do Relatório pedagógico e do Parecer descritivo: os mesmos do sistema atual (prints de Iporá). */
const CAMPOS_PEDAGOGICOS: CampoEsp[] = [
  { id: 'medicamentos', tipo: 'texto', rotulo: 'Utiliza medicamentos? Se sim, qual?', obrig: true },
  { id: 'habilidades', tipo: 'texto', rotulo: 'Desenvolvimento e habilidades do estudante: habilidades escolares', obrig: true },
  { id: 'comportamentos', tipo: 'texto', rotulo: 'Quais comportamentos a criança tem apresentado e quais intervenções foram realizadas?', obrig: true },
  { id: 'triagem', tipo: 'multipla', rotulo: 'Realizou triagem pela Secretaria Municipal de Educação', obrig: true, exclusiva: 'Não realizou', opcoes: [
    'Psicóloga', 'Fonoaudiólogo', 'Ainda não, aguardando relatório do regente', 'Está realizando a avaliação com o neuropsicólogo(a)',
    'Foi encaminhado para a consulta com o neuropediatra', 'Já passou pela primeira consulta e aguarda o retorno no neuropediatra', 'Não realizou'] },
  { id: 'multiprofissionais', tipo: 'multipla', rotulo: 'Realiza acompanhamento com multiprofissionais', obrig: true, exclusiva: 'Não realiza acompanhamento', opcoes: [
    'Psicólogo(a)', 'Fonoaudiólogo(a)', 'Fisioterapeuta', 'Neuropsicopedagogo', 'Outros', 'Não realiza acompanhamento'] },
];
export const CAMPOS_ESP: Partial<Record<RelKey, CampoEsp[]>> = {
  'rel-pei': [
    { id: 'potencial', tipo: 'texto', rotulo: 'Habilidades e potencialidades', obrig: true },
    { id: 'necessidades', tipo: 'texto', rotulo: 'Necessidades específicas', obrig: true },
    { id: 'recursos', tipo: 'multipla', rotulo: 'Recursos de acessibilidade', opcoes: ['Material ampliado', 'Comunicação alternativa', 'Profissional de apoio', 'Tecnologia assistiva', 'Tempo estendido'] },
    { id: 'objetivos', tipo: 'texto', rotulo: 'Objetivos para o ano', obrig: true },
    { id: 'familia', tipo: 'unica', rotulo: 'A família participou da elaboração do plano' },
  ],
  'rel-pedagogico': CAMPOS_PEDAGOGICOS,
  'rel-parecer': CAMPOS_PEDAGOGICOS,
  'rel-aee': [], // o município ainda não configurou os campos do AEE (o painel avisa)
};
export type Preenchimento = { em: string; vals: Record<string, string | string[] | boolean> };
/** Alguns relatórios já vêm preenchidos no protótipo (chave: relatório|aluno|bimestre ou "ano"). */
export function preenchidosIniciais(turmaId: string): Record<string, Preenchimento> {
  const r: Record<string, Preenchimento> = {};
  const ped = (t: string) => ({ medicamentos: 'Não utiliza.', habilidades: t, comportamentos: 'Boa interação com os colegas; precisa de apoio para manter a atenção nas atividades longas.', triagem: ['Psicóloga'], multiprofissionais: ['Fonoaudiólogo(a)'] });
  for (const a of alunosDaTurma(turmaId)) {
    const m = marcaDe(a);
    if ((m.aee || m.inclusao || m.deficiencia) && a.numero !== 19) r[`rel-pei|${a.id}|ano`] = { em: '2026-03-12', vals: { potencial: 'Gosta de desenhar e de contar histórias.', necessidades: 'Material ampliado e tempo maior nas avaliações.', objetivos: 'Ler frases simples com autonomia.', recursos: ['Material ampliado'], familia: true } };
    for (const b of ['b1', 'b2', 'b3']) {
      if (m.deficiencia && !(a.numero === 16 && b === 'b3')) r[`rel-pedagogico|${a.id}|${b}`] = { em: '2026-09-28', vals: ped('Reconhece as letras do nome e conta até 20.') };
      if (m.investigacao && b !== 'b3') r[`rel-parecer|${a.id}|${b}`] = { em: '2026-06-30', vals: ped('Lê palavras simples com ajuda.') };
    }
    if (m.deficiencia && a.numero === 3) r[`rel-pedagogico|${a.id}|b4`] = { em: '2026-11-27', vals: ped('Lê frases curtas e resolve somas simples.') };
  }
  return r;
}
/** Matrícula fictícia do aluno (o sistema real traz a da ficha). */
export const matriculaDe = (a: Aluno) => `ENF${16254100 + a.numero * 37}`;
