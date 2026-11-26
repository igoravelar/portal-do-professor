import type { CSSProperties } from 'react';
import { Icon, type IconName } from './Icon';
import { IconButton } from './controls';
import { disciplinaDe, statusDaAula, turmaDe, unidadeDe, type Aula, type StatusLinha } from '../lib/agenda';

export type AbaAula = 'plano' | 'conteudo' | 'chamada';

const LINHAS: { key: AbaAula; statusKey: 'plano' | 'conteudo' | 'faltas'; icon: IconName; label: string; acao: string }[] = [
  { key: 'plano', statusKey: 'plano', icon: 'row-plano', label: 'Plano:', acao: 'plano de aula' },
  { key: 'conteudo', statusKey: 'conteudo', icon: 'row-conteudo', label: 'Cont.:', acao: 'conteúdo ministrado' },
  { key: 'chamada', statusKey: 'faltas', icon: 'row-faltas', label: 'Faltas:', acao: 'chamada' },
];

const DESC: Record<StatusLinha['estado'], string> = { ok: 'concluído', pendente: 'pendente', vazio: 'ainda não lançado' };
const DESC_PLANO = { criado: 'criado, aguardando validação do coordenador', validado: 'validado pelo coordenador', rejeitado: 'rejeitado pelo coordenador, veja a observação' };

/** Dois checks sobrepostos: plano validado pelo coordenador. */
export function DoubleCheck() {
  return (
    <svg className="pp-doublecheck" width="19" height="12" viewBox="0 0 16 10" fill="currentColor" aria-hidden focusable="false">
      <path d="M14.7586 3.17996C15.0426 2.89068 15.503 2.89068 15.787 3.17996C16.071 3.46924 16.071 3.93814 15.787 4.22742L10.3324 9.78304C10.0484 10.0723 9.58801 10.0723 9.30399 9.78304L8.21307 8.67192C7.92905 8.38264 7.92905 7.91373 8.21307 7.62445C8.49709 7.33517 8.95747 7.33517 9.24149 7.62445L9.81819 8.21184L14.7586 3.17996ZM11.8495 0.21696C12.1335 -0.0723202 12.5939 -0.07232 12.8779 0.21696C13.1619 0.506241 13.1619 0.975145 12.8779 1.26443L4.87782 9.41267C4.5938 9.70195 4.13342 9.70195 3.8494 9.41267L0.213015 5.70892C-0.0710049 5.41964 -0.0710049 4.95073 0.213015 4.66145C0.497034 4.37217 0.957411 4.37217 1.24143 4.66145L4.36361 7.84147L11.8495 0.21696Z" />
    </svg>
  );
}

/** Linha de status do card de aula (Plano / Conteúdo / Faltas). */
export function StatusRow({ icon, label, status, acao, onAction, bordered }: { icon: IconName; label: string; status: StatusLinha; acao: string; onAction: () => void; bordered?: boolean }) {
  return (
    <div className={`pp-status-row ${bordered ? 'pp-status-row--bordered' : ''}`} onClick={e => { e.stopPropagation(); onAction(); }}>
      <Icon name={icon} size={14} className="pp-status-row__icon" />
      <span className="pp-status-row__label">{label}</span>
      <span className="pp-status-row__value" aria-label={`${label.replace(':', '')} ${status.plano ? DESC_PLANO[status.plano] : DESC[status.estado]}${status.valor ? `, ${status.valor}` : ''}`}>
        {status.plano === 'validado' ? (
          <span className="is-ok"><DoubleCheck /></span>
        ) : status.plano === 'rejeitado' ? (
          <span className="is-reject" title="Plano rejeitado pelo coordenador"><DoubleCheck /></span>
        ) : status.plano === 'criado' ? (
          <Icon name="check" size={14} className="is-neutral" />
        ) : status.valor ? (
          <b className={status.estado === 'ok' ? 'is-ok' : 'is-danger'}>{status.valor}</b>
        ) : status.estado === 'ok' ? (
          <Icon name="check" size={14} className="is-ok" />
        ) : status.estado === 'pendente' ? (
          <Icon name="question" size={10} className="is-danger" />
        ) : null}
      </span>
      <IconButton variant="mini" icon={status.acao === 'editar' ? 'pencil' : 'plus'} label={`${status.acao === 'editar' ? 'Editar' : 'Lançar'} ${acao}`} onClick={e => { e.stopPropagation(); onAction(); }} />
    </div>
  );
}

type Props = {
  aula: Aula;
  onOpen: (aula: Aula, aba?: AbaAula) => void;
  layout?: 'stack' | 'wide';
  style?: CSSProperties;
  showUnidade?: boolean;
};

/** Card de aula da Agenda. Estados (do Figma): realizada, agora, futura. */
export function LessonCard({ aula, onOpen, layout = 'stack', style, showUnidade }: Props) {
  const st = statusDaAula(aula);
  const disc = disciplinaDe(aula);
  const turma = turmaDe(aula);
  const tempoLabel = st.tempo === 'agora' ? 'Em andamento' : st.tempo === 'realizada' ? 'Realizada' : 'Próxima';
  return (
    <article className={`pp-lesson pp-lesson--${st.tempo} pp-lesson--${layout}`} style={style} aria-label={`${aula.ordem}ª aula, ${aula.inicio}, ${disc.nome}, ${turma.nome}. ${tempoLabel}.${st.pendencias ? ` ${st.pendencias} pendência(s).` : ''}`}>
      <button type="button" className="pp-lesson__hit" onClick={() => onOpen(aula)} aria-label={`Abrir detalhes da ${aula.ordem}ª aula de ${disc.nome}, ${turma.nome}`} />
      <header className="pp-lesson__head">
        <div className="pp-lesson__meta">
          <Icon name="bookmark" size={10} className="pp-lesson__mark" />
          <span>{aula.ordem}ª Aula | {aula.inicio} – {aula.fim}</span>
        </div>
        <h3 className="pp-lesson__title">{disc.nome}</h3>
        <p className="pp-lesson__sub">{turma.nome}{showUnidade ? ` · ${turma.turno}` : ''}</p>
      </header>
      <div className="pp-lesson__rows">
        {LINHAS.map(l => (
          <StatusRow key={l.key} icon={l.icon} label={l.label} status={st[l.statusKey]} acao={l.acao} bordered={st.tempo === 'futura'} onAction={() => onOpen(aula, l.key)} />
        ))}
      </div>
    </article>
  );
}

/** Card resumido (visão "várias escolas"): escola, nº da aula, início–fim, disciplina e turma.
 *  Mesmas cores de estado do card completo; ponto vermelho = aula com pendência. */
export function LessonSummaryCard({ aula, onOpen, style }: { aula: Aula; onOpen: (aula: Aula) => void; style?: CSSProperties }) {
  const st = statusDaAula(aula);
  const disc = disciplinaDe(aula);
  const turma = turmaDe(aula);
  const escola = unidadeDe(aula);
  return (
    <article className={`pp-lesson pp-lesson--${st.tempo} pp-lesson--summary`} style={style}>
      <button type="button" className="pp-lesson__hit" onClick={() => onOpen(aula)}
        aria-label={`${escola.nome}. ${aula.ordem}ª aula, das ${aula.inicio} às ${aula.fim}, ${disc.nome}, ${turma.nome}.${st.pendencias ? ` ${st.pendencias} pendência(s).` : ''} Abrir detalhes.`} />
      <header className="pp-lesson__head">
        <p className="pp-lesson__school"><Icon name="ctx-unidade" size={11} />{escola.nome.replace(/^Escola Municipal /, 'EM ')}</p>
        <div className="pp-lesson__meta">
          <Icon name="bookmark" size={10} className="pp-lesson__mark" />
          <span>{aula.ordem}ª Aula</span>
          {st.pendencias > 0 && <i className="pp-lesson__pend" aria-hidden />}
        </div>
        <p className="pp-lesson__time">{aula.inicio} – {aula.fim}</p>
        <h3 className="pp-lesson__title">{disc.nome}</h3>
        <p className="pp-lesson__sub">{turma.nome}</p>
      </header>
    </article>
  );
}
