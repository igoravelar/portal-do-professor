import { deficienciaDe } from '../data/mock';

/** Ícone de acessibilidade (círculo cinza) na frente do nome do aluno com deficiência; o tipo aparece na dica. */
export function Pcd({ id }: { id: string }) {
  const tipo = deficienciaDe(id);
  if (!tipo) return null;
  return (
    <span className="pp-pcd" title={`Aluno com deficiência: ${tipo}`} role="img" aria-label={`Aluno com deficiência: ${tipo}.`}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 13a5 5 0 0 0 8 6" /><path d="M9 11h4" />
        <path d="M9 8v6a1 1 0 0 0 1 1h5.256a1 1 0 0 1 .958.713l1.072 3.574a1 1 0 0 0 .958.713H19" />
        <circle cx="9" cy="4" r="1" fill="currentColor" />
      </svg>
    </span>
  );
}
