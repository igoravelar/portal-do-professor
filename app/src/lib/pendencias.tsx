import { createContext, useContext, useEffect, useRef } from 'react';

/* =====================================================================
   Alterações não salvas por aba
   Cada tela informa se tem algo alterado e como salvar. Ao fechar a aba
   (ou todas as abas, ou recarregar o navegador), o App pergunta antes:
   “Sim, salvar e fechar” · “Não salvar e fechar” · “Voltar”.
   ===================================================================== */
export type Pendencia = {
  sujo: boolean;
  /** ex.: "39 alterações nas notas" */
  resumo: string;
  salvar: () => void;
  /** quando não dá para salvar (valores a conferir, plano vazio…), explica o motivo */
  bloqueio?: string;
};
type Registro = { id: string; mapa: Map<string, () => Pendencia> };
const Ctx = createContext<Registro | null>(null);
export const PendenciaProvider = Ctx.Provider;

export function usePendencia(p: Pendencia) {
  const reg = useContext(Ctx);
  const ref = useRef(p);
  ref.current = p;
  useEffect(() => {
    if (!reg) return;
    reg.mapa.set(reg.id, () => ref.current);
    return () => { reg.mapa.delete(reg.id); };
  }, [reg?.id, reg?.mapa]); // eslint-disable-line react-hooks/exhaustive-deps
}
