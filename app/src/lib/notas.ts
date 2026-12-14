import { alunosDaTurma, periodos, turmas, type Aluno, type Situacao } from '../data/mock';

/* =====================================================================
   Notas e conceitos — regras do protótipo (cenário: escola com notas numéricas).
   Notas são guardadas em DÉCIMOS (0–100) para não haver erro de ponto
   flutuante: 7,5 → 75. A tela sempre mostra vírgula e uma casa decimal.
   ===================================================================== */

export type ColNota = 'n1' | 'n2' | 'n3';
export type Avaliacao = { id: ColNota; sigla: string; nome: string; peso: number };
/** Conceito: valor guardado como número (1 = S … 4 = ONA) para usar o mesmo rascunho das notas. */
export type Conceito = { v: number; sigla: string; nome: string; tom: 'ok' | 'quase' | 'dev' | 'baixo' };
export type ItemConceito = { id: string; texto: string };
/** soAnual: a escola lança uma nota por bimestre direto na visão anual (sem N1, N2, N3);
    a visão bimestral fica bloqueada. */
export type ConfigNumerica = { tipo: 'numerica'; avaliacoes: Avaliacao[]; min: number; max: number; media: number; soAnual?: boolean };
export type ConfigConceito = { tipo: 'conceito'; conceitos: Conceito[]; itens: ItemConceito[] };
/** Avaliação só descritiva: um texto por aluno e bimestre (EM Cora Coralina). */
export type ConfigDescritiva = { tipo: 'descritiva'; max: number };
export type ConfigNotas = ConfigNumerica | ConfigConceito | ConfigDescritiva | { tipo: 'nao-prototipado' };
export const DESCRITIVA: ConfigDescritiva = { tipo: 'descritiva', max: 3000 };

export const NUMERICA: ConfigNumerica = {
  tipo: 'numerica', min: 0, max: 100, media: 60,
  avaliacoes: [
    { id: 'n1', sigla: 'N1', nome: 'Avaliação mensal', peso: 1 },
    { id: 'n2', sigla: 'N2', nome: 'Trabalho', peso: 1 },
    { id: 'n3', sigla: 'N3', nome: 'Prova bimestral', peso: 1 },
  ],
};
/** Fundamental da EM Paulo Freire: uma nota por bimestre, lançada só na visão anual. */
export const NUMERICA_ANUAL: ConfigNumerica = { ...NUMERICA, soAnual: true };
/** Educação Infantil (EM Paulo Freire): conceitos por item avaliado. Itens e escala fictícios, a validar. */
export const CONCEITO_INFANTIL: ConfigConceito = {
  tipo: 'conceito',
  conceitos: [
    { v: 1, sigla: 'S', nome: 'Sim, realiza', tom: 'ok' },
    { v: 2, sigla: 'AV', nome: 'Às vezes', tom: 'quase' },
    { v: 3, sigla: 'ED', nome: 'Em desenvolvimento', tom: 'dev' },
    { v: 4, sigla: 'ONA', nome: 'Objetivo não alcançado', tom: 'baixo' },
  ],
  itens: [
    { id: 'i1', texto: 'Amplia as oportunidades de experimentar, explorar, participar e vivenciar novas situações' },
    { id: 'i2', texto: 'Aprende a se relacionar respeitando as regras de convivência social' },
    { id: 'i3', texto: 'Aprende a cuidar de si, do outro e das relações com os adultos' },
    { id: 'i4', texto: 'Constrói vínculos afetivos ampliados na instituição educativa' },
    { id: 'i5', texto: 'Tem confiança e autonomia para expressar desejos, necessidades e sentimentos' },
    { id: 'i6', texto: 'Explora traços, sons, cores e formas em brincadeiras e produções' },
  ],
};

/** Modelo de avaliação da turma: Monteiro Lobato usa notas por avaliação (N1, N2, N3);
    o Fundamental da Paulo Freire usa uma nota por bimestre, lançada só na visão anual;
    a Educação Infantil da Paulo Freire usa conceitos; Cora Coralina avalia só por texto (descritiva). */
export function configNotas(unidadeId?: string, turmaId?: string): ConfigNotas | undefined {
  if (!unidadeId) return undefined;
  if (unidadeId === 'cc') return DESCRITIVA;
  const t = turmas.find(x => x.id === turmaId);
  if (t?.etapa === 'infantil') return CONCEITO_INFANTIL;
  return unidadeId === 'pf' ? NUMERICA_ANUAL : NUMERICA;
}

/** Bimestre fechado = somente consulta (regra NT: bloqueia a operação). */
export const periodoFechado = (ano: string | undefined, periodoId: string) =>
  Number(ano ?? 2026) < 2026 || ['b1', 'b2', 'b3'].includes(periodoId);
/** Datas do bimestre no ano letivo escolhido (o mock traz as datas de 2026). */
export const datasDoPeriodo = (ano: string | undefined, periodoId: string) => {
  const p = periodos.find(x => x.id === periodoId)!;
  const d = Number(ano ?? 2026) - 2026;
  const mv = (iso: string) => `${Number(iso.slice(0, 4)) + d}${iso.slice(4)}`;
  return { inicio: mv(p.inicio), fim: mv(p.fim) };
};

/* ------------------------------------------------------------ formato */
export const fmtNota = (t: number | null | undefined) => (t == null ? '' : `${Math.floor(t / 10)},${t % 10}`);
/** Média arredondada (meio para cima) em décimos — a mesma regra nas duas visões. */
export const mediaDe = (vals: number[]) => (vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null);

/* ------------------------------------------------------------ chaves */
// nota de avaliação: ano|disc|aluno|bimestre|n1 · média direta do bimestre: …|md
// recuperação semestral: ano|disc|aluno|ano|rs · recuperação final: …|ano|rf
export type Col = string; // n1…n3, md (média direta), rs, rf, i1…i6 (itens de conceito), obs
export const chave = (ano: string, disc: string, aluno: string, per: string, col: Col) => `${ano}|${disc}|${aluno}|${per}|${col}`;

/* ------------------------------------------------------------ dados fictícios */
function rnd(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
const meio = (t: number) => Math.max(0, Math.min(100, Math.round(t / 5) * 5)); // notas "redondas": x,0 ou x,5

/** Notas já lançadas (antes de qualquer edição na tela). */
export function notasIniciais(ano: string, turmaId: string, disc: string): Record<string, number> {
  const out: Record<string, number> = {};
  const alunos = alunosDaTurma(turmaId);
  const anoAtual = ano === '2026';
  const t = turmas.find(x => x.id === turmaId);
  const cfg = t ? configNotas(t.unidadeId, turmaId) : undefined;
  const soAnual = cfg?.tipo === 'numerica' && !!cfg.soAnual;
  for (const a of alunos) {
    const base = 40 + rnd(ano + disc + a.id) * 58; // "nível" do aluno: 4,0 a 9,8
    const saiu = anoAtual ? a.desde : undefined; // saiu da turma (transferido, desistente...): sem notas depois disso
    for (const p of periodos) {
      if (saiu && p.inicio >= saiu) continue;
      const atual = anoAtual && p.id === 'b4';
      if (atual && a.numero === 14) continue; // chegou há pouco: sem notas no 4º bimestre (média direta liberada na visão anual)
      if (soAnual) { // uma nota por bimestre; no 4º, parte da turma ainda sem nota
        const r = rnd(ano + disc + a.id + p.id + 'md');
        if (atual && r < 0.45) continue;
        out[chave(ano, disc, a.id, p.id, 'md')] = meio(base + (r - 0.5) * 24);
        continue;
      }
      for (const av of ['n1', 'n2', 'n3'] as ColNota[]) {
        const r = rnd(ano + disc + a.id + p.id + av);
        if (atual && av === 'n3') continue;              // prova bimestral ainda não aplicada
        if (atual && av === 'n2' && r < 0.4) continue;   // trabalho: parte da turma ainda sem nota
        out[chave(ano, disc, a.id, p.id, av)] = meio(base + (r - 0.5) * 30);
      }
    }
    // Recuperação semestral: lançada para parte de quem ficou abaixo da média no 1º semestre
    const s1 = [0, 1].map(i => mediaDe((soAnual ? ['md'] : ['n1', 'n2', 'n3']).map(av => out[chave(ano, disc, a.id, periodos[i].id, av)]).filter(v => v != null)));
    if (s1.some(v => v != null && v < 60) && rnd(ano + a.id + 'rs') < 0.7) out[chave(ano, disc, a.id, 'ano', 'rs')] = meio(55 + rnd(a.id + 'rsv') * 35);
    if (!anoAtual) { // ano encerrado: recuperação final para quem precisou
      const r = rnd(ano + a.id + 'rf');
      if (base < 62 && r < 0.8) out[chave(ano, disc, a.id, 'ano', 'rf')] = meio(50 + r * 45);
    }
  }
  return out;
}

/* ------------------------------------------------------------ cálculos */
export type Leitor = (k: string) => number | null;
export type MediaBim = { valor: number | null; lancadas: number; total: number; direta: boolean };

export function mediaBimestre(ler: Leitor, ano: string, disc: string, aluno: string, per: string, avs: Avaliacao[]): MediaBim {
  const md = ler(chave(ano, disc, aluno, per, 'md'));
  const notas = avs.map(av => ler(chave(ano, disc, aluno, per, av.id))).filter((v): v is number => v != null);
  if (!notas.length && md != null) return { valor: md, lancadas: 0, total: avs.length, direta: true };
  return { valor: mediaDe(notas), lancadas: notas.length, total: avs.length, direta: false };
}

export type Anual = { bims: MediaBim[]; rs: number | null; rsLiberada: boolean; ma: number | null; maCompleta: boolean; rf: number | null; final: number | null };

/** Visão anual: R.S substitui a menor média do 1º semestre (se for maior);
    M.A = média dos quatro bimestres; R.F só vale com a M.A completa e abaixo da média;
    Média final = maior entre M.A e R.F.                                              */
export function anualDo(ler: Leitor, ano: string, disc: string, aluno: string, avs: Avaliacao[], minima: number): Anual {
  const bims = periodos.map(p => mediaBimestre(ler, ano, disc, aluno, p.id, avs));
  const rs = ler(chave(ano, disc, aluno, 'ano', 'rs'));
  const vs = bims.map(b => b.valor);
  const rsLiberada = vs.slice(0, 2).some(v => v != null && v < minima);
  if (rs != null && vs[0] != null && vs[1] != null) { const i = vs[0] <= vs[1] ? 0 : 1; if (rs > vs[i]!) vs[i] = rs; }
  const com = vs.filter((v): v is number => v != null);
  const maCompleta = com.length === 4 && bims.every(b => b.direta || b.lancadas === b.total);
  const ma = mediaDe(com);
  const rf = ler(chave(ano, disc, aluno, 'ano', 'rf'));
  const final = maCompleta && ma != null ? Math.max(ma, rf ?? 0) : null;
  return { bims, rs, rsLiberada, ma, maCompleta, rf, final };
}

/** Situação exibida: no ano em curso, a do cadastro; num ano encerrado, o resultado final. */
export function situacaoNoAno(a: Aluno, ano: string, an: Anual, freq: number, minima: number): Situacao {
  if (Number(ano) >= 2026) return a.situacao;
  const r = rnd(ano + a.id + 'sit');
  if (freq < 75 || a.numero === 17) return 'Reprovado por Falta'; // nº 17: exemplo fixo de reprovação por falta
  if (an.final != null && an.final >= minima) return r < 0.06 ? 'Promoção Automática' : 'Aprovado';
  return r < 0.35 ? 'Aprovado pelo conselho' : r < 0.5 ? 'Aprovado c/ progressão' : 'Reprovado';
}

/** Conceitos já lançados (Educação Infantil) e observações descritivas por bimestre. */
export function conceitosIniciais(ano: string, turmaId: string, disc: string, itens: ItemConceito[]): { valores: Record<string, number>; obs: Record<string, string> } {
  const valores: Record<string, number> = {}, obs: Record<string, string> = {};
  const anoAtual = ano === '2026';
  for (const a of alunosDaTurma(turmaId)) {
    const nivel = rnd(ano + a.id + 'nivel'); // 0 = precisa de mais apoio … 1 = muito autônomo
    const saiu = anoAtual ? a.desde : undefined;
    periodos.forEach((p, bi) => {
      if (saiu && p.inicio >= saiu) return;
      const atual = anoAtual && p.id === 'b4';
      itens.forEach((it, ii) => {
        const r = rnd(ano + a.id + p.id + it.id);
        if (atual && (ii >= 3 ? r < 0.8 : r < 0.25)) return; // 4º bimestre ainda em andamento
        const x = nivel * 0.75 + bi * 0.07 + r * 0.35;       // a criança tende a evoluir ao longo do ano
        valores[chave(ano, disc, a.id, p.id, it.id)] = x > 0.72 ? 1 : x > 0.5 ? 2 : x > 0.3 ? 3 : 4;
      });
      if (!atual || rnd(a.id + 'obs4') < 0.3) obs[chave(ano, disc, a.id, p.id, 'obs')] = OBS[Math.floor(rnd(ano + a.id + p.id + 'o') * OBS.length)].replace('{n}', a.nome.split(' ')[0]);
    });
  }
  return { valores, obs };
}
const OBS = [
  '{n} participa com entusiasmo das brincadeiras coletivas e já espera a sua vez nas rodas de conversa. Ainda precisa de apoio para guardar os materiais depois das atividades.',
  '{n} demonstra curiosidade ao explorar novos materiais. Está construindo vínculos com os colegas e se expressa melhor em pequenos grupos.',
  '{n} realiza as atividades de autocuidado com autonomia (lavar as mãos, organizar a mochila). Gosta de contação de histórias e reconta trechos com as próprias palavras.',
  '{n} está em processo de adaptação às regras de convivência; com mediação, resolve pequenos conflitos conversando. Avançou na coordenação motora fina.',
  '{n} expressa sentimentos e necessidades com clareza, ajuda os colegas e propõe brincadeiras. Explora cores e formas com criatividade nas produções.',
];

/* ------------------------------------------------------------ avaliação descritiva */
/** Texto puro de um HTML do editor (para prévia, contagem e busca). */
export function textoDe(html: string): string {
  if (!html) return '';
  const d = document.createElement('div');
  d.innerHTML = html.replace(/<\/(p|div|li|ul|ol)>|<br\s*\/?>/gi, ' ');
  return (d.textContent ?? '').replace(/\s+/g, ' ').trim();
}
export const palavrasDe = (html: string) => { const t = textoDe(html); return t ? t.split(' ').length : 0; };

/** Avaliações descritivas já registradas (texto com formatação simples). */
export function descritivasIniciais(ano: string, turmaId: string, disc: string): Record<string, string> {
  const obs: Record<string, string> = {};
  const anoAtual = ano === '2026';
  for (const a of alunosDaTurma(turmaId)) {
    const saiu = anoAtual ? a.desde : undefined;
    const nome = a.nome.split(' ')[0];
    periodos.forEach((p, bi) => {
      if (saiu && p.inicio >= saiu) return;
      if (anoAtual && p.id === 'b4' && rnd(ano + a.id + 'desc4') > 0.42) return; // 4º bimestre em andamento
      const r = rnd(ano + a.id + p.id + 'desc');
      const t = DESC[bi][Math.floor(r * DESC[bi].length)];
      obs[chave(ano, disc, a.id, p.id, 'desc')] = t.replaceAll('{n}', nome);
    });
  }
  return obs;
}
const DESC: string[][] = [
  [ // 1º bimestre: sistema de numeração, adição e subtração
    '<p>{n} lê, escreve e compara números até a unidade de milhar e compreende o valor posicional dos algarismos. Resolve problemas de adição e subtração com reagrupamento, explicando oralmente as estratégias que usou.</p><p><b>Próximo passo:</b> registrar os cálculos de forma mais organizada no caderno.</p>',
    '<p>{n} participa das atividades com interesse e já compõe e decompõe números usando o quadro de valor posicional. Ainda confunde a ordem das dezenas e das centenas em números com zero intercalado (ex.: 1.045).</p><ul><li>Avançou no cálculo mental de dezenas exatas.</li><li>Precisa de apoio na subtração com reagrupamento.</li></ul>',
    '<p>{n} demonstrou segurança na leitura de números e na resolução de problemas do campo aditivo. Trabalha bem em dupla e ajuda os colegas a conferir os resultados com a calculadora.</p>',
    '<p>{n} está em processo de consolidação da escrita numérica: lê corretamente, mas ainda escreve alguns números por extenso de forma incompleta. Com material concreto, resolve as adições propostas.</p><p><i>Combinado com a família:</i> jogos de dados e de cartas em casa para treinar o cálculo mental.</p>',
  ],
  [ // 2º bimestre: multiplicação, divisão, geometria
    '<p>{n} compreende a multiplicação como adição de parcelas iguais e como organização retangular. Resolve divisões exatas por um algarismo usando estratégias próprias e já começa a usar o algoritmo.</p>',
    '<p>{n} avançou bastante neste bimestre: memorizou as tabuadas do 2, 3, 4, 5 e 10 e as usa para resolver problemas. Identifica e nomeia figuras planas e sólidos geométricos.</p><ul><li>Gosta de desafios de lógica.</li><li>Ainda precisa de atenção à leitura do enunciado.</li></ul>',
    '<p>{n} resolve problemas de multiplicação com apoio de desenhos e esquemas. A divisão ainda é um desafio: entende a ideia de repartir, mas se perde na de medir (quantas vezes cabe).</p><p><b>Próximo passo:</b> situações-problema com material concreto em pequenos grupos.</p>',
    '<p>{n} mostrou boa evolução na organização do caderno e na explicação dos raciocínios. Reconhece ângulos retos em objetos da sala e descreve trajetos usando termos como direita, esquerda e paralela.</p>',
  ],
  [ // 3º bimestre: frações, medidas, sistema monetário
    '<p>{n} reconhece as frações unitárias mais usadas (metade, terço, quarto, quinto e décimo) e as relaciona a situações do cotidiano, como dividir uma pizza ou uma barra de chocolate.</p><p>Resolve problemas com o sistema monetário, inclusive com troco.</p>',
    '<p>{n} utiliza a régua com precisão e converte metros em centímetros. Em frações, compara corretamente quando os numeradores são iguais, mas ainda precisa de apoio quando os denominadores são iguais.</p>',
    '<p>{n} participou com entusiasmo do projeto <i>Mercadinho da turma</i>, calculando preços, trocos e descontos simples. Demonstra autonomia e ajuda os colegas que têm mais dificuldade.</p><ul><li>Medidas de tempo: lê horas em relógio de ponteiros.</li><li>Medidas de massa: estima corretamente.</li></ul>',
    '<p>{n} ainda está construindo a noção de fração como parte de um todo. Com material de recorte, consegue representar metade e quarto. Melhorou a concentração nas atividades individuais.</p>',
  ],
  [ // 4º bimestre: estatística, revisão, decimais
    '<p>{n} lê e interpreta tabelas e gráficos de colunas, e organizou com a turma uma pesquisa sobre o lanche preferido da escola. Relaciona décimos e centésimos ao sistema monetário.</p>',
    '<p>{n} consolidou as quatro operações com números naturais e resolve problemas de mais de uma etapa. Está pronto(a) para os desafios do 5º ano.</p><p><b>Destaque:</b> explica com clareza as próprias estratégias de cálculo.</p>',
    '<p>{n} mostrou avanço na leitura de gráficos e na resolução de problemas com dinheiro. Ainda precisa de apoio na divisão com resto e na organização do algoritmo.</p>',
  ],
];

export type { Aluno };
