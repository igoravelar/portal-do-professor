import { useState } from 'react';
import { useToast } from './overlays';

/** Painel de teste dos toasts: abre com ?toasts no endereço (ex.: localhost:5173/?toasts#/inicio). */
export function ToastDemo() {
  const toast = useToast();
  const [aberto, setAberto] = useState(true);
  const exemplos: { rotulo: string; tom: string; fazer: () => void }[] = [
    { rotulo: 'Sucesso', tom: 'ok', fazer: () => toast('Frequência enviada para a secretaria.') },
    { rotulo: 'Sucesso com título', tom: 'ok', fazer: () => toast('Os 32 alunos do 8º ANO A receberam a atividade.', 'ok', { titulo: 'Atividade publicada!' }) },
    { rotulo: 'Informação', tom: 'info', fazer: () => toast('O 3º bimestre fecha em 5 dias.', 'info') },
    { rotulo: 'Dica com título', tom: 'info', fazer: () => toast('Use Tab ou as setas para passar de um campo de nota para o outro.', 'info', { titulo: 'Você sabia?' }) },
    { rotulo: 'Aviso', tom: 'aviso', fazer: () => toast('3 alunos estão sem nota no 4º bimestre.', 'aviso') },
    { rotulo: 'Aviso com título', tom: 'aviso', fazer: () => toast('A chamada de 12/12 ainda não foi feita.', 'aviso', { titulo: 'Chamada pendente' }) },
    { rotulo: 'Erro', tom: 'erro', fazer: () => toast('Não foi possível enviar o arquivo. Tente de novo.', 'erro') },
    { rotulo: 'Erro com título', tom: 'erro', fazer: () => toast('A conexão com o Sistema Centi caiu. Suas notas não foram perdidas.', 'erro', { titulo: 'Algo deu errado!' }) },
    { rotulo: 'Com Desfazer', tom: 'ok', fazer: () => toast('Plano de aula de 15/12 excluído.', 'ok', { titulo: 'Plano excluído', acao: { rotulo: 'Desfazer', fazer: () => toast('Plano de aula restaurado.', 'info') } }) },
    { rotulo: 'Disparar 4 seguidos', tom: 'mix', fazer: () => {
      toast('Plano de aula salvo.');
      setTimeout(() => toast('O 3º bimestre fecha em 5 dias.', 'info'), 250);
      setTimeout(() => toast('3 alunos estão sem nota no 4º bimestre.', 'aviso', { titulo: 'Notas pendentes' }), 500);
      setTimeout(() => toast('Não foi possível copiar o link.', 'erro'), 750);
    } },
  ];
  if (!aberto) return <button type="button" className="pp-toastdemo__abrir" onClick={() => setAberto(true)}>Testar toasts</button>;
  return (
    <div className="pp-toastdemo" role="region" aria-label="Testar toasts">
      <div className="pp-toastdemo__head"><b>Testar toasts</b><button type="button" onClick={() => setAberto(false)} aria-label="Recolher">–</button></div>
      <div className="pp-toastdemo__lista">
        {exemplos.map(e => <button key={e.rotulo} type="button" className={`pp-toastdemo__btn is-${e.tom}`} onClick={e.fazer}>{e.rotulo}</button>)}
      </div>
    </div>
  );
}
