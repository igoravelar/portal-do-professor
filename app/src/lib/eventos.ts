import { TODAY, addDays, feriado, toISO } from './agenda';
import { periodos } from '../data/mock';

/* Programação do professor (fictícia): reuniões, eventos, formações e prazos.
   As datas são relativas a "hoje" do protótipo, para sempre haver exemplos. */

export type TipoEvento = 'reuniao' | 'evento' | 'formacao' | 'prazo' | 'feriado';
export type Evento = { id: string; data: string; inicio?: string; fim?: string; titulo: string; local: string; tipo: TipoEvento; por?: string };

export const TIPOS_EVENTO: Record<TipoEvento, string> = {
  reuniao: 'Reunião', evento: 'Evento', formacao: 'Formação', prazo: 'Prazo', feriado: 'Feriado',
};

/** Próximo dia útil a partir de d (inclusive) + n dias úteis. */
function util(d: Date, n: number) {
  let r = new Date(d), k = 0;
  const passo = n < 0 ? -1 : 1;
  while (r.getDay() === 0 || r.getDay() === 6) r = addDays(r, passo);
  while (k < Math.abs(n)) { r = addDays(r, passo); if (r.getDay() !== 0 && r.getDay() !== 6) k++; }
  return toISO(r);
}

const ano = TODAY.getFullYear();
const fimB4 = `${ano}${periodos[3].fim.slice(4)}`;

export const EVENTOS: Evento[] = [
  { id: 'e1', data: toISO(TODAY), inicio: '11:40', fim: '12:20', titulo: 'Atendimento aos pais – 5º ANO C', local: 'EM Monteiro Lobato · Sala 12', tipo: 'reuniao', por: 'Coordenação Pedagógica' },
  { id: 'e2', data: toISO(TODAY), inicio: '17:00', fim: '18:00', titulo: 'Reunião pedagógica', local: 'EM Monteiro Lobato · Sala dos professores', tipo: 'reuniao', por: 'Coordenação Pedagógica' },
  { id: 'e3', data: util(TODAY, 1), inicio: '08:00', fim: '11:30', titulo: 'Feira de Ciências – montagem dos estandes', local: 'EM Monteiro Lobato · Pátio', tipo: 'evento', por: 'Secretaria de Educação' },
  { id: 'e4', data: util(TODAY, 3), inicio: '14:00', fim: '16:00', titulo: 'Conselho de classe – 8º ANO A', local: 'EM Paulo Freire', tipo: 'reuniao', por: 'Coordenação Pedagógica' },
  { id: 'e5', data: util(TODAY, -3), inicio: '18:30', fim: '20:30', titulo: 'Formação continuada: avaliação formativa', local: 'Secretaria de Educação · Auditório', tipo: 'formacao', por: 'Secretaria de Educação' },
  { id: 'e6', data: util(TODAY, 5), titulo: 'Prazo: planos de aula da próxima semana', local: 'Portal do Professor', tipo: 'prazo', por: 'Coordenação Pedagógica' },
  { id: 'e7', data: util(TODAY, 6), inicio: '09:00', fim: '10:00', titulo: 'Apresentação da Feira de Ciências', local: 'EM Monteiro Lobato · Quadra', tipo: 'evento', por: 'Secretaria de Educação' },
  { id: 'e8', data: util(TODAY, -6), inicio: '13:30', fim: '15:00', titulo: 'Planejamento coletivo – Matemática', local: 'EM Cora Coralina', tipo: 'formacao' },
  { id: 'e9', data: `${ano}-12-11`, titulo: 'Prazo: notas do 4º bimestre', local: 'Portal do Professor', tipo: 'prazo', por: 'Secretaria de Educação' },
  { id: 'e10', data: fimB4, titulo: 'Encerramento do 4º bimestre', local: 'Rede municipal', tipo: 'prazo', por: 'Secretaria de Educação' },
];

/** Eventos do dia (inclui feriado nacional), em ordem de horário. */
export function eventosDoDia(iso: string): Evento[] {
  const f = feriado(iso);
  const lista = EVENTOS.filter(e => e.data === iso);
  if (f) lista.unshift({ id: `f-${iso}`, data: iso, titulo: f, local: 'Feriado nacional', tipo: 'feriado' });
  return lista.sort((a, b) => (a.inicio ?? '99').localeCompare(b.inicio ?? '99'));
}
