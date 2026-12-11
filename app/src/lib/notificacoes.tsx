import { createContext, useContext, useState, type ReactNode } from 'react';
import { Modal, useToast } from '../components/overlays';
import { Button } from '../components/controls';
import { Icon } from '../components/Icon';
import { notificacoesIniciais, type Notificacao } from '../data/mock';

/* =====================================================================
   Notificações: estado único para o sino (janela suspensa) e a tela
   Notificações (caixa de entrada). A modal da mensagem e a confirmação
   de exclusão moram aqui, então abrem iguais nos dois lugares.
   ===================================================================== */
type Ctx = {
  itens: Notificacao[];
  naoLidas: number;
  abrir: (id: string) => void;
  marcar: (ids: string[], lida: boolean) => void;
  marcarTodas: () => void;
  /** pede confirmação antes; `depois` roda só se excluir */
  excluir: (ids: string[], depois?: () => void) => void;
  verTodas: () => void;
};
const NotifCtx = createContext<Ctx | null>(null);
export const useNotificacoes = () => useContext(NotifCtx)!;

export function NotificacoesProvider({ children, onVerTodas, onAbrirArquivo }: { children: ReactNode; onVerTodas: () => void; onAbrirArquivo?: (nome: string) => void }) {
  const toast = useToast();
  const [itens, setItens] = useState<Notificacao[]>(notificacoesIniciais);
  const copiar = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast('Link copiado.'); } catch { toast(`Copie o link: ${url}`, 'info'); }
  };
  const [aberta, setAberta] = useState<string | null>(null);
  const [apagando, setApagando] = useState<{ ids: string[]; depois?: () => void } | null>(null);

  const marcar = (ids: string[], lida: boolean) => setItens(xs => xs.map(x => (ids.includes(x.id) ? { ...x, lida } : x)));
  const ctx: Ctx = {
    itens,
    naoLidas: itens.filter(x => !x.lida).length,
    abrir: id => { marcar([id], true); setAberta(id); }, // abrir conta como lida
    marcar,
    marcarTodas: () => setItens(xs => xs.map(x => ({ ...x, lida: true }))),
    excluir: (ids, depois) => ids.length && setApagando({ ids, depois }),
    verTodas: onVerTodas,
  };
  const msg = itens.find(x => x.id === aberta);
  const alvo = apagando ? itens.filter(x => apagando.ids.includes(x.id)) : [];

  return (
    <NotifCtx.Provider value={ctx}>
      {children}
      {msg && (
        <Modal open onClose={() => setAberta(null)} title={msg.titulo} subtitle={`${msg.de} · ${msg.data}`} width={560}
          footer={<>
            <Button variant="secondary" size="sm" icon="lixeira" className="pp-notifmsg__excluir" onClick={() => ctx.excluir([msg.id], () => setAberta(null))}>Excluir</Button>
            {msg.acao && onAbrirArquivo && <Button variant="secondary" size="sm" icon="abrir-fora" onClick={() => { setAberta(null); onAbrirArquivo(msg.acao!.arquivo); }}>{msg.acao.rotulo}</Button>}
            <Button size="sm" onClick={() => setAberta(null)}>Fechar</Button>
          </>}>
          <div className="pp-notifmsg">
            {msg.corpo.map((p, i) => <p key={i}>{p}</p>)}
            {msg.acao && <p className="pp-notifmsg__anexo"><Icon name="pasta" size={14} /><span><b>{msg.acao.arquivo}</b><small>Acervo Digital › Matemática</small></span></p>}
            {msg.acao?.link && (
              <div className="pp-bib__share-link pp-notifmsg__link">
                <Icon name="link" size={14} />
                <input readOnly value={msg.acao.link} aria-label="Link de compartilhamento" onFocus={e => e.currentTarget.select()} />
                <Button variant="secondary" size="sm" icon="replicar" onClick={() => copiar(msg.acao!.link!)}>Copiar link</Button>
              </div>
            )}
          </div>
        </Modal>
      )}
      {apagando && (
        <Modal open onClose={() => setApagando(null)} title={alvo.length === 1 ? 'Excluir notificação?' : `Excluir ${alvo.length} notificações?`} width={460}
          footer={<>
            <Button variant="secondary" size="sm" onClick={() => setApagando(null)}>Cancelar</Button>
            <Button variant="danger" size="sm" icon="lixeira" onClick={() => {
              setItens(xs => xs.filter(x => !apagando.ids.includes(x.id)));
              apagando.depois?.(); setApagando(null);
            }}>{alvo.length === 1 ? 'Excluir' : `Excluir ${alvo.length}`}</Button>
          </>}>
          <div className="pp-confirma">
            <span className="pp-confirma__icone" aria-hidden><Icon name="lixeira" size={15} /></span>
            <div className="pp-confirma__txt">
              {alvo.length === 1
                ? <p>A notificação <b>{alvo[0].titulo}</b> será excluída.</p>
                : <p>As <b>{alvo.length} notificações</b> selecionadas serão excluídas.</p>}
              <p className="pp-plan__modal-txt pp-avisobox">Esta ação não pode ser desfeita.</p>
            </div>
          </div>
        </Modal>
      )}
    </NotifCtx.Provider>
  );
}
