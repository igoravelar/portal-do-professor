import { TODAY, addDays, toISO } from './agenda';

/* Biblioteca: repositório de documentos e links para os professores da rede.
   Tudo aqui é fictício (protótipo). */

export type TipoArq = 'doc' | 'ppt' | 'xls' | 'pdf' | 'img' | 'link';
export type Acesso = 'restrito' | 'rede' | 'publico';
/** restrito: só as pessoas da lista; rede: todos os professores; publico: qualquer pessoa com o link. As pessoas da lista sempre abrem. */
export type Compartilhamento = { url: string; acesso: Acesso; pessoas: string[] };

/** Usuários do sistema (fictícios) para dar acesso a um link. */
export type Usuario = { id: string; nome: string; email: string; papel: string };
const DOM = 'rioverde.gov.br';
export const USUARIOS: Usuario[] = [
  { id: 'u-ana', nome: 'Prof. Ana Ribeiro', email: `ana.ribeiro@${DOM}`, papel: 'Professora · EM Monteiro Lobato' },
  { id: 'u-carlos', nome: 'Prof. Carlos Mendes', email: `carlos.mendes@${DOM}`, papel: 'Professor · EM Monteiro Lobato' },
  { id: 'u-julia', nome: 'Prof.ª Júlia Prado', email: `julia.prado@${DOM}`, papel: 'Professora · EM Cora Coralina' },
  { id: 'u-coord', nome: 'Coordenação Pedagógica', email: `coordenacao@${DOM}`, papel: 'Coordenação' },
  { id: 'u-sme', nome: 'Secretaria de Educação', email: `educacao@${DOM}`, papel: 'Secretaria' },
  { id: 'u-rafael', nome: 'Prof. Rafael Souza', email: `rafael.souza@${DOM}`, papel: 'Professor · EM Paulo Freire' },
  { id: 'u-beatriz', nome: 'Prof.ª Beatriz Lima', email: `beatriz.lima@${DOM}`, papel: 'Professora · EM Paulo Freire' },
  { id: 'u-helena', nome: 'Prof.ª Helena Duarte', email: `helena.duarte@${DOM}`, papel: 'Professora · EM Cora Coralina' },
  { id: 'u-marcos', nome: 'Prof. Marcos Teixeira', email: `marcos.teixeira@${DOM}`, papel: 'Professor · EM Monteiro Lobato' },
  { id: 'u-patricia', nome: 'Patrícia Nunes', email: `patricia.nunes@${DOM}`, papel: 'Coordenadora · EM Paulo Freire' },
  { id: 'u-luana', nome: 'Prof.ª Luana Freitas', email: `luana.freitas@${DOM}`, papel: 'Professora · EM Cora Coralina' },
  { id: 'u-diego', nome: 'Prof. Diego Martins', email: `diego.martins@${DOM}`, papel: 'Professor · EM Monteiro Lobato' },
];
export const usuarioPorNome = (nome: string) => USUARIOS.find(u => u.nome === nome);

export type Pasta = { id: string; nome: string; paiId: string | null; autor: string; modificado: string; cor?: string; link?: Compartilhamento };
export type Arquivo = {
  id: string; nome: string; tipo: TipoArq; pastaId: string | null; autor: string; modificado: string;
  tamanho?: number;      // bytes (links não têm)
  url?: string;          // links de sites
  src?: string;          // imagem enviada nesta sessão (object URL)
  arquivo?: File;        // arquivo enviado nesta sessão (para baixar)
  seed: number;          // varia a miniatura
  link?: Compartilhamento;
};

export const EU = 'Prof. Ana Ribeiro';

export const TIPOS: Record<TipoArq, { rotulo: string; sigla: string; plural: string }> = {
  doc: { rotulo: 'Documento', sigla: 'DOC', plural: 'Documentos' },
  ppt: { rotulo: 'Apresentação', sigla: 'PPT', plural: 'Apresentações' },
  xls: { rotulo: 'Planilha', sigla: 'XLS', plural: 'Planilhas' },
  pdf: { rotulo: 'PDF', sigla: 'PDF', plural: 'PDFs' },
  img: { rotulo: 'Imagem', sigla: 'IMG', plural: 'Imagens' },
  link: { rotulo: 'Link de site', sigla: 'LINK', plural: 'Links de sites' },
};

/** Tipo pelo nome/MIME do arquivo enviado; null = formato não aceito. */
export function tipoDoArquivo(f: File): TipoArq | null {
  const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
  if (f.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'img';
  if (['doc', 'docx', 'odt', 'rtf', 'txt'].includes(ext)) return 'doc';
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'ppt';
  if (['xls', 'xlsx', 'ods', 'csv'].includes(ext)) return 'xls';
  if (ext === 'pdf') return 'pdf';
  return null;
}
export const ACEITOS = '.pdf,.doc,.docx,.odt,.rtf,.txt,.ppt,.pptx,.odp,.xls,.xlsx,.ods,.csv,image/*';

export const dominio = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

export function tamanhoFmt(b?: number) {
  if (b == null) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 ** 2).toFixed(1).replace('.', ',')} MB`;
}
const MESES_CURTOS = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
export function dataFmt(iso: string) {
  const hoje = toISO(TODAY), ontem = toISO(addDays(TODAY, -1));
  if (iso.slice(0, 10) === hoje) return 'Hoje';
  if (iso.slice(0, 10) === ontem) return 'Ontem';
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} de ${MESES_CURTOS[m - 1]}${a === TODAY.getFullYear() ? '' : ` de ${a}`}`;
}

/** Link de compartilhamento fictício. */
export function novoLink(acesso: Acesso, pessoas: string[]): Compartilhamento {
  const tok = Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6);
  return { url: `https://portal.centi.com.br/b/${tok}`, acesso, pessoas };
}

const d = (dias: number) => toISO(addDays(TODAY, -dias));
const COORD = 'Coordenação Pedagógica', SME = 'Secretaria de Educação';

export const PASTAS_INICIAIS: Pasta[] = [
  { id: 'p-proj', nome: 'Projetos interdisciplinares', paiId: null, autor: COORD, modificado: d(2) },
  { id: 'p-datas', nome: 'Datas comemorativas', paiId: null, autor: COORD, modificado: d(6) },
  { id: 'p-infantil', nome: 'Educação Infantil', paiId: null, autor: COORD, modificado: d(12) },
  { id: 'p-mat', nome: 'Matemática', paiId: null, autor: 'Prof. Carlos Mendes', modificado: d(1) },
  { id: 'p-port', nome: 'Língua Portuguesa', paiId: null, autor: 'Prof.ª Júlia Prado', modificado: d(9) },
  { id: 'p-form', nome: 'Formação de professores', paiId: null, autor: SME, modificado: d(20) },
  { id: 'p-modelos', nome: 'Modelos e formulários', paiId: null, autor: SME, modificado: d(33) },
  { id: 'p-mat-jogos', nome: 'Jogos matemáticos', paiId: 'p-mat', autor: 'Prof. Carlos Mendes', modificado: d(4) },
];

let n = 0;
const a = (nome: string, tipo: TipoArq, pastaId: string | null, autor: string, dias: number, tamanho?: number, url?: string): Arquivo =>
  ({ id: `a${++n}`, nome, tipo, pastaId, autor, modificado: d(dias), tamanho, url, seed: n * 7 + nome.length });

export const ARQUIVOS_INICIAIS: Arquivo[] = [
  // raiz
  a('Calendário escolar 2027.pdf', 'pdf', null, SME, 0, 842_000),
  a('Sequência didática – Frações no cotidiano.docx', 'doc', null, EU, 1, 128_400),
  a('Feira de Ciências 2026 – abertura.pptx', 'ppt', null, COORD, 3, 6_420_000),
  a('Controle de leitura da turma.xlsx', 'xls', null, EU, 5, 46_200),
  a('Mural da primavera – 3º ano.jpg', 'img', null, 'Prof.ª Júlia Prado', 8, 2_310_000),
  a('Base Nacional Comum Curricular', 'link', null, COORD, 14, undefined, 'https://basenacionalcomum.mec.gov.br'),
  a('Khan Academy em português', 'link', null, 'Prof. Carlos Mendes', 21, undefined, 'https://pt.khanacademy.org'),
  a('Roteiro de reunião de pais – 4º bimestre.docx', 'doc', null, COORD, 2, 64_800),
  // projetos
  a('Projeto Horta na Escola – plano geral.pdf', 'pdf', 'p-proj', COORD, 2, 1_180_000),
  a('Horta – cronograma de plantio.xlsx', 'xls', 'p-proj', COORD, 2, 38_900),
  a('Água: consumo consciente – slides.pptx', 'ppt', 'p-proj', 'Prof.ª Júlia Prado', 16, 4_870_000),
  a('Foto – canteiro da horta.jpg', 'img', 'p-proj', EU, 4, 3_050_000),
  // datas comemorativas
  a('Consciência Negra – atividades.docx', 'doc', 'p-datas', COORD, 18, 211_000),
  a('Festa junina – organização das barracas.xlsx', 'xls', 'p-datas', SME, 160, 52_300),
  a('Dia do Livro – cartaz.png', 'img', 'p-datas', 'Prof.ª Júlia Prado', 220, 1_640_000),
  // infantil
  a('Campos de experiência – guia rápido.pdf', 'pdf', 'p-infantil', SME, 30, 2_480_000),
  a('Rotina da sala – quadro visual.png', 'img', 'p-infantil', COORD, 12, 980_000),
  a('Músicas para a roda de conversa', 'link', 'p-infantil', COORD, 40, undefined, 'https://www.youtube.com/@tvescola'),
  // matemática
  a('Lista de exercícios – números decimais.docx', 'doc', 'p-mat', 'Prof. Carlos Mendes', 1, 96_000),
  a('Tabuada ilustrada.pdf', 'pdf', 'p-mat', 'Prof. Carlos Mendes', 26, 1_720_000),
  a('Gráficos de colunas – dados da turma.xlsx', 'xls', 'p-mat', EU, 7, 41_000),
  a('Material dourado – como usar.pptx', 'ppt', 'p-mat', 'Prof. Carlos Mendes', 45, 3_300_000),
  a('Jogo do mercadinho – regras.docx', 'doc', 'p-mat-jogos', 'Prof. Carlos Mendes', 4, 58_000),
  a('Dominó de frações – peças para imprimir.pdf', 'pdf', 'p-mat-jogos', 'Prof. Carlos Mendes', 4, 640_000),
  // português
  a('Produção de texto – rubrica de correção.docx', 'doc', 'p-port', 'Prof.ª Júlia Prado', 9, 74_000),
  a('Gêneros textuais – mapa mental.png', 'img', 'p-port', 'Prof.ª Júlia Prado', 11, 1_210_000),
  a('Nova Escola – planos de aula', 'link', 'p-port', COORD, 60, undefined, 'https://novaescola.org.br'),
  // formação
  a('Formação continuada – avaliação formativa.pptx', 'ppt', 'p-form', SME, 20, 8_900_000),
  a('Guia do Portal do Professor.pdf', 'pdf', 'p-form', SME, 25, 3_640_000),
  // modelos
  a('Modelo – plano de aula.docx', 'doc', 'p-modelos', SME, 33, 44_000),
  a('Modelo – relatório individual do aluno.docx', 'doc', 'p-modelos', SME, 33, 51_000),
  a('Ficha de ocorrência.pdf', 'pdf', 'p-modelos', SME, 70, 120_000),
];
// compartilhado pelo Carlos com a Ana (exemplo da notificação “Documento compartilhado com você”)
ARQUIVOS_INICIAIS.find(x => x.nome === 'Lista de exercícios – números decimais.docx')!.link = { url: 'https://portal.centi.com.br/b/m7d2c8ne', acesso: 'restrito', pessoas: ['u-carlos', 'u-ana'] };
ARQUIVOS_INICIAIS[0].link = { url: 'https://portal.centi.com.br/b/k3v9q2xa', acesso: 'publico', pessoas: ['u-coord'] };
