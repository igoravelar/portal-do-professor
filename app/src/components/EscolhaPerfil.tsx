import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Button } from './controls';
import { PERFIS, type Perfil } from '../lib/perfil';

/** Depois do login, para quem é Professor e Coordenador: escolhe com qual perfil entrar.
 *  Não fecha por Esc nem clicando fora — sem perfil não há menu nem telas. */
export function EscolhaPerfil({ nome, perfis, onAcessar }: { nome: string; perfis: Perfil[]; onAcessar: (p: Perfil) => void }) {
  const [escolhido, setEscolhido] = useState<Perfil | null>(null);
  const painel = useRef<HTMLDivElement>(null);
  useEffect(() => { painel.current?.focus({ preventScroll: true }); }, []);
  const opcoes = PERFIS.filter(p => perfis.includes(p.key));
  return (
    <div className="pp-overlay pp-escolha">
      <div ref={painel} tabIndex={-1} className="pp-modal pp-escolha__modal" role="dialog" aria-modal="true" aria-labelledby="escolha-titulo" style={{ width: 520 }}>
        <header className="pp-modal__head">
          <div>
            <h2 id="escolha-titulo" className="pp-modal__title">Olá, {nome}. Como você quer acessar?</h2>
            <p className="pp-modal__subtitle">Você tem dois perfis. Depois dá para trocar pelo menu do usuário, no rodapé do menu.</p>
          </div>
        </header>
        <div className="pp-modal__body">
          <div className="pp-escolha__opcoes" role="radiogroup" aria-label="Perfil de acesso">
            {opcoes.map(p => (
              <button key={p.key} type="button" role="radio" aria-checked={escolhido === p.key}
                className={`pp-escolha__opcao ${escolhido === p.key ? 'is-on' : ''}`}
                onClick={() => setEscolhido(p.key)} onDoubleClick={() => onAcessar(p.key)}>
                <span className="pp-escolha__check" aria-hidden><Icon name="check" size={10} /></span>
                <span className="pp-escolha__icone" aria-hidden><Icon name={p.icone} size={30} /></span>
                <b>{p.rotulo}</b>
                <small>{p.descricao}</small>
              </button>
            ))}
          </div>
        </div>
        <footer className="pp-modal__foot">
          <Button disabled={!escolhido} onClick={() => escolhido && onAcessar(escolhido)}>Acessar</Button>
        </footer>
      </div>
    </div>
  );
}
