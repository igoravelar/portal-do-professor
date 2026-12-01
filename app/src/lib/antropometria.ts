import { alunosDaTurma, periodos, turmas, type Aluno } from '../data/mock';
import { TODAY, toISO } from './agenda';

/* =====================================================================
   Antropometria (AN-01 a AN-03)
   - Uma medição por aluno e período (bimestre). Cada medição tem data, altura,
     peso, calçado e roupa; o histórico de todos os anos alimenta o gráfico de evolução.
   - Altura guardada em centímetros (1,45 m → 145), peso em décimos de kg (38,5 → 385).
   - IMC = peso ÷ altura², 2 casas. Percentil e diagnóstico: IMC por idade e sexo,
     a partir de uma tabela de referência APROXIMADA das curvas da OMS (protótipo —
     o sistema real usa a tabela oficial).
   ===================================================================== */
export type Sexo = 'F' | 'M';
export type Medida = { data: string; altura: number | null; peso: number | null; calcado: number | null; roupa: string };
export type Campo = keyof Medida;
export const MEDIDA_VAZIA: Medida = { data: '', altura: null, peso: null, calcado: null, roupa: '' };

export const LIMITES = {
  altura: { min: 50, max: 220 },   // 0,50 a 2,20 m (o sistema atual só barrava acima de 3 m)
  peso: { min: 80, max: 1500 },    // 8,0 a 150,0 kg
  calcado: { min: 15, max: 48 },
  roupa: 20,
};

/* ------------------------------------------------------------ aluno: sexo e nascimento (fictícios) */
const FEMININOS = new Set(['Ana', 'Carla', 'Fernanda', 'Helena', 'Júlia', 'Laura', 'Manuela', 'Maria', 'Nicole', 'Rafaela', 'Sofia', 'Valentina', 'Yasmin',
  'Alice', 'Aylla', 'Bethânia', 'Cecília', 'Elisa', 'Emanuelly', 'Isis', 'Lara', 'Maitê', 'Pietra']);
export const sexoDe = (a: Aluno): Sexo => (FEMININOS.has(a.nome.split(' ')[0]) ? 'F' : 'M');
const IDADE_TURMA: Record<string, number> = { j1a: 4, j2b: 5, '4b': 9, '5a': 10, '5c': 10, '8a': 13 }; // idade ao fim de 2026
function rnd(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
export function nascimentoDe(a: Aluno, turmaId: string): string {
  const anos = IDADE_TURMA[turmaId] ?? 10;
  const mes = 1 + Math.floor(rnd(a.id + 'mes') * 12), dia = 1 + Math.floor(rnd(a.id + 'dia') * 28);
  return `${2026 - anos}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}
/** Idade em meses completos numa data. */
export function idadeMeses(nasc: string, em: string) {
  const [y1, m1, d1] = nasc.split('-').map(Number), [y2, m2, d2] = em.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}
export const fmtIdade = (meses: number) => {
  const a = Math.floor(meses / 12), m = meses % 12;
  return `${a} ${a === 1 ? 'ano' : 'anos'}${m ? ` e ${m} ${m === 1 ? 'mês' : 'meses'}` : ''}`;
};
export const fmtIdadeCurta = (meses: number) => `${Math.floor(meses / 12)}a ${meses % 12}m`;

/* ------------------------------------------------------------ referência IMC por idade (aprox. OMS) */
// idade em anos → [P3, P15, P50, P85, P97]
const REF: Record<Sexo, Record<number, number[]>> = {
  M: {
    2: [14.1, 15.0, 16.0, 17.3, 18.2], 3: [13.9, 14.7, 15.6, 16.9, 17.8], 4: [13.6, 14.4, 15.3, 16.6, 17.6], 5: [13.5, 14.2, 15.2, 16.6, 17.7],
    6: [13.4, 14.1, 15.3, 16.8, 18.0], 7: [13.5, 14.2, 15.5, 17.2, 18.7], 8: [13.6, 14.4, 15.7, 17.7, 19.4], 9: [13.8, 14.6, 16.0, 18.2, 20.2],
    10: [14.1, 14.9, 16.4, 18.9, 21.2], 11: [14.5, 15.3, 16.9, 19.7, 22.2], 12: [14.9, 15.8, 17.5, 20.5, 23.2], 13: [15.5, 16.4, 18.2, 21.4, 24.2],
    14: [16.0, 17.0, 19.0, 22.3, 25.1], 15: [16.5, 17.6, 19.8, 23.1, 25.9], 16: [16.9, 18.1, 20.5, 23.8, 26.6],
  },
  F: {
    2: [13.7, 14.6, 15.7, 17.0, 18.0], 3: [13.5, 14.3, 15.4, 16.8, 17.8], 4: [13.2, 14.0, 15.2, 16.7, 17.8], 5: [13.1, 13.9, 15.2, 16.9, 18.1],
    6: [13.1, 13.9, 15.3, 17.1, 18.6], 7: [13.2, 14.0, 15.5, 17.5, 19.2], 8: [13.4, 14.2, 15.8, 18.1, 20.0], 9: [13.6, 14.5, 16.2, 18.8, 21.0],
    10: [13.9, 14.9, 16.6, 19.5, 22.0], 11: [14.4, 15.4, 17.2, 20.3, 23.0], 12: [14.9, 16.0, 18.0, 21.3, 24.1], 13: [15.4, 16.6, 18.8, 22.2, 25.0],
    14: [15.9, 17.1, 19.6, 23.0, 25.8], 15: [16.3, 17.6, 20.2, 23.6, 26.3], 16: [16.6, 18.0, 20.7, 24.1, 26.8],
  },
};
const Z = [-1.881, -1.036, 0, 1.036, 1.881];
/** Valores de referência interpolados pela idade em meses. */
export function referencia(sexo: Sexo, meses: number): number[] {
  const t = Math.min(16, Math.max(2, meses / 12)), a = Math.floor(t), b = Math.min(16, a + 1), f = t - a;
  return REF[sexo][a].map((v, i) => v + (REF[sexo][b][i] - v) * f);
}
const cdf = (z: number) => { // aproximação da normal acumulada
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
};
export function percentil(imc: number, sexo: Sexo, meses: number) {
  const r = referencia(sexo, meses);
  let z: number;
  if (imc <= r[0]) z = Z[0] + (imc - r[0]) / (r[1] - r[0]) * (Z[1] - Z[0]);
  else if (imc >= r[4]) z = Z[4] + (imc - r[4]) / (r[4] - r[3]) * (Z[4] - Z[3]);
  else { let i = 0; while (imc > r[i + 1]) i++; z = Z[i] + (imc - r[i]) / (r[i + 1] - r[i]) * (Z[i + 1] - Z[i]); }
  return Math.min(99.9, Math.max(0.1, cdf(z) * 100));
}

export type Diag = { id: 'magreza' | 'eutrofia' | 'risco' | 'sobrepeso' | 'obesidade'; nome: string; faixa: string };
export const DIAGNOSTICOS: Diag[] = [
  { id: 'magreza', nome: 'Magreza', faixa: 'abaixo do P3' },
  { id: 'eutrofia', nome: 'Eutrofia', faixa: 'P3 a P85' },
  { id: 'risco', nome: 'Risco de sobrepeso', faixa: 'P85 a P97 (até 5 anos)' },
  { id: 'sobrepeso', nome: 'Sobrepeso', faixa: 'P85 a P97 (a partir de 5 anos) · acima do P97 até 5 anos' },
  { id: 'obesidade', nome: 'Obesidade', faixa: 'acima do P97 (a partir de 5 anos)' },
];
/** Classificação do IMC por idade (SISVAN/OMS): até 5 anos usa "risco de sobrepeso". */
export function diagnostico(p: number, meses: number): Diag {
  const ate5 = meses < 60;
  const id = p < 3 ? 'magreza' : p <= 85 ? 'eutrofia' : p <= 97 ? (ate5 ? 'risco' : 'sobrepeso') : (ate5 ? 'sobrepeso' : 'obesidade');
  return DIAGNOSTICOS.find(d => d.id === id)!;
}

/** IMC em centésimos (18,31 → 1831), ou null sem altura/peso. */
export const imcDe = (m: Pick<Medida, 'altura' | 'peso'>) =>
  m.altura && m.peso ? Math.round((m.peso / 10) / ((m.altura / 100) ** 2) * 100) : null;
export const fmt2 = (v: number | null) => (v == null ? '–' : `${Math.floor(v / 100)},${String(v % 100).padStart(2, '0')}`);
export const fmt1 = (v: number | null) => (v == null ? '–' : `${Math.floor(v / 10)},${v % 10}`);
export const dataCurta = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '–');

/** Valida uma medição: devolve a lista de problemas (vazia = ok). */
export function problemas(m: Medida, per?: { inicio: string; fim: string }): string[] {
  const p: string[] = [];
  if (m.altura != null && (m.altura < LIMITES.altura.min || m.altura > LIMITES.altura.max)) p.push('Altura fora da faixa (0,50 a 2,20 m)');
  if (m.peso != null && (m.peso < LIMITES.peso.min || m.peso > LIMITES.peso.max)) p.push('Peso fora da faixa (8,0 a 150,0 kg)');
  if (m.calcado != null && (m.calcado < LIMITES.calcado.min || m.calcado > LIMITES.calcado.max)) p.push('Calçado fora da faixa (15 a 48)');
  if (m.data && per && (m.data < per.inicio || m.data > per.fim)) p.push('Data fora do período');
  if (m.data && m.data > toISO(TODAY)) p.push('Data no futuro');
  return p;
}

/* ------------------------------------------------------------ medições fictícias */
const chaveM = (ano: string, alunoId: string, per: string) => `${ano}|${alunoId}|${per}`;
export { chaveM };
const ANOS_HIST = ['2024', '2025', '2026'];
/** Datas do período num ano qualquer (o mock traz as datas de 2026). */
export const periodoNoAno = (ano: string, perId: string) => {
  const p = periodos.find(x => x.id === perId)!;
  const d = Number(ano) - 2026, mv = (iso: string) => `${Number(iso.slice(0, 4)) + d}${iso.slice(4)}`;
  return { inicio: mv(p.inicio), fim: mv(p.fim) };
};

/** Histórico de medições da turma (anos anteriores + ano atual), por chave ano|aluno|bimestre. */
export function medidasIniciais(turmaId: string): Record<string, Medida> {
  const out: Record<string, Medida> = {};
  const hoje = toISO(TODAY);
  const etapa = turmas.find(t => t.id === turmaId)?.etapa;
  for (const a of alunosDaTurma(turmaId)) {
    const nasc = nascimentoDe(a, turmaId), sexo = sexoDe(a);
    const fAlt = (rnd(a.id + 'alt') - 0.5) * 0.12;                 // ±6% na altura
    const nivel = rnd(a.id + 'imc');                                 // 0 magro … 1 acima do peso
    const fImc = nivel < 0.07 ? 0.84 : nivel < 0.72 ? 0.92 + nivel * 0.18 : nivel < 0.9 ? 1.14 + (nivel - 0.72) : 1.36;
    for (const ano of ANOS_HIST) {
      periodos.forEach((p, i) => {
        const { inicio, fim } = periodoNoAno(ano, p.id);
        const dia = new Date(inicio + 'T12:00');
        dia.setDate(dia.getDate() + 12 + Math.floor(rnd(a.id + ano + p.id) * 30));
        const data = toISO(dia);
        if (data > hoje || data > fim) return;
        if (ano === '2026' && a.desde && data >= a.desde) return;             // saiu da turma
        if (ano === '2026' && p.id === 'b4' && rnd(a.id + 'b4') > 0.55) return; // 4º bimestre ainda em andamento
        if (ano !== '2026' && rnd(a.id + ano + p.id + 'f') < 0.08) return;     // algumas medições faltando no histórico
        const meses = idadeMeses(nasc, data);
        if (meses < 30) return;
        const anos = meses / 12;
        const alt = Math.round((anos < 6 ? 84 + anos * 6.6 : 77 + anos * 6.1) * (1 + fAlt));
        const imc = referencia(sexo, meses)[2] * fImc * (1 + (rnd(a.id + ano + i + 'v') - 0.5) * 0.04);
        const peso = Math.round(imc * (alt / 100) ** 2 * 10);
        const calc = Math.round(alt * 0.255 + (sexo === 'M' ? 1 : 0));
        const tam = anos < 5 ? 4 : Math.min(16, Math.round((anos + 1) / 2) * 2);
        out[chaveM(ano, a.id, p.id)] = { data, altura: alt, peso, calcado: calc, roupa: etapa === 'infantil' || anos < 12 ? String(tam) : imc > 21 ? 'G' : 'M' };
      });
    }
  }
  return out;
}
