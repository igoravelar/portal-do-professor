import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Button, SearchField } from '../components/controls';
import { Modal, useToast } from '../components/overlays';
import { usePendencia } from '../lib/pendencias';
import { disciplinas, lotacao, turmas, unidades } from '../data/mock';
import { OlhoAberto, OlhoFechado } from './LoginPage';
import { useNotificacoes } from '../lib/notificacoes';
import { contaAtual, faltando, salvarConta, useConta } from '../lib/conta';

/* =====================================================================
   Telas da conta (menu ⋯ do cartão do usuário): Meus dados, Alterar senha
   e Tutoriais. Mesmo esqueleto dos Relatórios: título da página, container
   com o título do bloco e barra de ações no rodapé (Cancelar · Salvar).
   ===================================================================== */

/* ---------- peças */
function Linha({ rotulo, htmlFor, dica, children }: { rotulo: string; htmlFor?: string; dica?: string; children: ReactNode }) {
  return (
    <div className="pp-rel__linha">
      <div className="pp-rel__rot"><label htmlFor={htmlFor}><b>{rotulo}</b></label></div>
      <div className="pp-rel__ctl pp-conta__ctl">{children}{dica && <small className="pp-conta__dica">{dica}</small>}</div>
    </div>
  );
}

/** Célula da grade de 12 colunas: rótulo em cima do campo; `col` = quantas colunas ocupa. */
function Celula({ col, rotulo, id, erro, children }: { col: number; rotulo: string; id: string; erro?: string | null; children: ReactNode }) {
  return (
    <div className={`pp-grid12__cel ${col < 6 ? 'is-estreita' : ''}`} style={{ '--col': col } as CSSProperties}>
      <label className="pp-grid12__rot" htmlFor={id}>{rotulo}</label>
      {children}
      {erro && <small className="pp-conta__dica">{erro}</small>}
    </div>
  );
}

/** Campo bloqueado: só muda pelo sistema (secretaria). Cinza, com cadeado. */
function Bloqueado({ valor, rotulo, id }: { valor: string; rotulo: string; id?: string }) {
  return (
    <span className="pp-conta__campo is-bloq" title={`${valor}\n\nEste dado só pode ser alterado pelo sistema da secretaria.`}>
      <input id={id} className="pp-field__control" value={valor} disabled aria-label={id ? undefined : rotulo} readOnly />
      <Icon name="cadeado" size={13} className="pp-conta__cadeado" />
    </span>
  );
}

function Aberto({ id, valor, onMudar, tipo = 'text', placeholder, erro, autoComplete, inputMode, destaque }: {
  id: string; valor: string; onMudar: (v: string) => void; tipo?: string; placeholder?: string; erro?: string | null; autoComplete?: string; inputMode?: 'email' | 'tel'; destaque?: boolean;
}) {
  return (
    <span className={`pp-conta__campo ${erro ? 'is-erro' : ''} ${destaque && !erro ? 'is-pendente' : ''}`}>
      <input id={id} className="pp-field__control" type={tipo} value={valor} placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode}
        aria-invalid={!!erro} onChange={e => onMudar(e.target.value)} />
    </span>
  );
}

function Acoes({ rotulo, sujo, podeSalvar, motivo, onCancelar, onSalvar, status }: {
  rotulo: string; sujo: boolean; podeSalvar: boolean; motivo?: string; onCancelar: () => void; onSalvar: () => void; status?: ReactNode;
}) {
  return (
    <footer className="pp-notas__actions pp-rel__acoes" aria-label={rotulo}>
      {status}
      <div className="pp-notas__btns">
        <Button variant="secondary" size="sm" disabled={!sujo} onClick={onCancelar}>Cancelar</Button>
        <span title={podeSalvar ? undefined : motivo}><Button size="sm" icon="salvar" disabled={!podeSalvar} onClick={onSalvar}>Salvar</Button></span>
      </div>
    </footer>
  );
}

const Sujo = ({ sujo, texto = 'Alterações não salvas' }: { sujo: boolean; texto?: string }) =>
  sujo ? <span className="pp-plan__dirty"><i aria-hidden />{texto}</span> : null;

/* ================================================================ Meus dados */
const mascaraCpf = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
};
/** CPF válido pelos dígitos verificadores. */
const cpfValido = (v: string) => {
  const d = v.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => { let t = 0; for (let i = 0; i < n; i++) t += Number(d[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
};
const mascaraTel = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export function MeusDadosPage() {
  const toast = useToast();
  const uid = useId();
  const PROF = useConta();
  const salvo = PROF;
  const cpfAberto = !PROF.cpf; // CPF só pode ser informado aqui enquanto não houver um cadastrado; depois, só pela secretaria
  const pendentes = faltando(PROF);
  const [email, setEmail] = useState(salvo.email);
  const [tel, setTel] = useState(salvo.telefone);
  const [cpf, setCpf] = useState(salvo.cpf);
  const sujo = email !== salvo.email || tel !== salvo.telefone || cpf !== salvo.cpf;
  const erroEmail = !email.trim() ? 'Informe o e-mail.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? 'E-mail inválido.' : null;
  const digitos = tel.replace(/\D/g, '').length;
  const erroTel = !digitos ? 'Informe o telefone.' : digitos < 10 ? 'Telefone incompleto.' : null;
  const erroCpf = !cpfAberto ? null : !cpf.replace(/\D/g, '') ? 'Informe o CPF.' : !cpfValido(cpf) ? 'CPF inválido.' : null;
  const erro = erroEmail ?? erroTel ?? erroCpf ?? undefined;
  const salvar = () => {
    salvarConta({ ...PROF, email: email.trim(), telefone: tel, cpf });
    setEmail(email.trim());
    toast(pendentes.length ? 'Cadastro completo. Obrigado!' : 'Dados atualizados.');
  };
  const cancelar = () => { setEmail(salvo.email); setTel(salvo.telefone); setCpf(salvo.cpf); };
  usePendencia({ sujo, resumo: 'alterações nos seus dados', salvar, bloqueio: erro });

  // escolas da lotação do professor, com turmas e disciplinas
  const escolas = unidades.map(u => {
    const ts = turmas.filter(t => t.unidadeId === u.id && lotacao[t.id]?.length);
    const ds = [...new Set(ts.flatMap(t => lotacao[t.id]))].map(id => disciplinas.find(d => d.id === id)!.nome);
    return { u, ts, ds };
  }).filter(e => e.ts.length);

  return (
    <div className="pp-page pp-rel pp-conta">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Meus dados</h1>
          <p className="pp-page__subtitle">Confira seus dados e mantenha o e-mail e o telefone atualizados.</p>
        </div>
      </div>
      {pendentes.length > 0 && (
        <div className="pp-conta__completar" role="status">
          <Icon name="perfil-professor" size={20} />
          <div>
            <b>Complete o seu cadastro</b>
            <p>Ainda não há {pendentes.length === 1 ? pendentes[0] : `${pendentes.slice(0, -1).join(', ')} e ${pendentes[pendentes.length - 1]}`} cadastrado{pendentes.length > 1 ? 's' : ''} para você. Preencha os campos destacados e clique em <b>Salvar</b>: o e-mail é usado para recuperar a senha e receber avisos do Portal.</p>
          </div>
        </div>
      )}
      <div className="pp-panel pp-rel__box">
        <h2 className="pp-rel__titulo">Dados pessoais e escolares</h2>
        <div className="pp-rel__corpo">
          <form className="pp-rel__form pp-conta__form is-grid" onSubmit={e => { e.preventDefault(); if (sujo && !erro) salvar(); }}>
            <h3 className="pp-conta__secao">Dados pessoais</h3>
            <div className="pp-grid12">
              <Celula col={6} rotulo="Nome completo" id={`${uid}-nome`}><Bloqueado id={`${uid}-nome`} valor={PROF.nome} rotulo="Nome completo" /></Celula>
              <Celula col={3} rotulo="Nome de usuário" id={`${uid}-usu`}><Bloqueado id={`${uid}-usu`} valor={PROF.usuario} rotulo="Nome de usuário" /></Celula>
              {cpfAberto
                ? <Celula col={3} rotulo="CPF" id={`${uid}-cpf`} erro={cpf !== salvo.cpf ? erroCpf : null}>
                    <Aberto id={`${uid}-cpf`} inputMode="tel" valor={cpf} onMudar={v => setCpf(mascaraCpf(v))} placeholder="000.000.000-00" erro={cpf !== salvo.cpf ? erroCpf : null} destaque={!cpf} />
                  </Celula>
                : <Celula col={3} rotulo="CPF" id={`${uid}-cpf`}><Bloqueado id={`${uid}-cpf`} valor={PROF.cpf} rotulo="CPF" /></Celula>}
              <Celula col={6} rotulo="E-mail" id={`${uid}-email`} erro={email !== salvo.email ? erroEmail : null}>
                <Aberto id={`${uid}-email`} tipo="email" inputMode="email" autoComplete="email" valor={email} onMudar={setEmail} placeholder="seu@email.com" erro={email !== salvo.email ? erroEmail : null} destaque={!email} />
              </Celula>
              <Celula col={3} rotulo="Telefone" id={`${uid}-tel`} erro={tel !== salvo.telefone ? erroTel : null}>
                <Aberto id={`${uid}-tel`} tipo="tel" inputMode="tel" autoComplete="tel" valor={tel} onMudar={v => setTel(mascaraTel(v))} placeholder="(00) 00000-0000" erro={tel !== salvo.telefone ? erroTel : null} destaque={!tel} />
              </Celula>
            </div>

            <h3 className="pp-conta__secao">Dados escolares</h3>
            <p className="pp-conta__aviso"><Icon name="cadeado" size={12} />Os dados escolares vêm da lotação feita pela secretaria. Para corrigir, procure a secretaria da escola.</p>
            {escolas.map((e, i) => (
              <fieldset key={e.u.id} className="pp-conta__escola">
                <legend>Escola {i + 1}</legend>
                <div className="pp-grid12">
                  <Celula col={4} rotulo="Nome da escola" id={`${uid}-e${i}`}><Bloqueado id={`${uid}-e${i}`} valor={e.u.nome} rotulo={`Nome da escola ${i + 1}`} /></Celula>
                  <Celula col={5} rotulo="Turmas" id={`${uid}-t${i}`}><Bloqueado id={`${uid}-t${i}`} valor={e.ts.map(t => `${t.nome} (${t.turno})`).join(', ')} rotulo={`Turmas da escola ${i + 1}`} /></Celula>
                  <Celula col={3} rotulo="Disciplinas" id={`${uid}-d${i}`}><Bloqueado id={`${uid}-d${i}`} valor={e.ds.join(', ')} rotulo={`Disciplinas da escola ${i + 1}`} /></Celula>
                </div>
              </fieldset>
            ))}
          </form>
        </div>
        <Acoes rotulo="Ações de Meus dados" sujo={sujo} podeSalvar={sujo && !erro} motivo={sujo ? erro : 'Nenhuma alteração para salvar.'}
          onCancelar={cancelar} onSalvar={salvar} status={<Sujo sujo={sujo} />} />
      </div>
    </div>
  );
}

/* ============================================================= Alterar senha */
function CampoSenha({ id, valor, onMudar, autoComplete, erro, placeholder }: { id: string; valor: string; onMudar: (v: string) => void; autoComplete: string; erro?: boolean; placeholder?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <span className={`pp-conta__campo is-senha ${erro ? 'is-erro' : ''}`}>
      <input id={id} className="pp-field__control" type={ver ? 'text' : 'password'} value={valor} autoComplete={autoComplete} placeholder={placeholder}
        aria-invalid={erro} onChange={e => onMudar(e.target.value)} />
      <button type="button" className="pp-conta__olho" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={ver} onClick={() => setVer(v => !v)}>
        {ver ? <OlhoAberto /> : <OlhoFechado />}
      </button>
    </span>
  );
}

export function AlterarSenhaPage() {
  const toast = useToast();
  const uid = useId();
  const [senhaReal, setSenhaReal] = useState('Centi@2026');
  const [atual, setAtual] = useState(senhaReal); // vem preenchida
  const [nova, setNova] = useState('');
  const [conf, setConf] = useState('');
  const regras = [
    { ok: nova.length >= 8, txt: 'Pelo menos 8 caracteres' },
    { ok: /[A-Za-z]/.test(nova) && /\d/.test(nova), txt: 'Letras e números' },
    { ok: !!nova && nova !== atual, txt: 'Diferente da senha atual' },
  ];
  const sujo = atual !== senhaReal || !!nova || !!conf;
  const erroAtual = atual !== senhaReal ? (atual ? 'Senha atual incorreta.' : 'Informe a senha atual.') : null;
  const erroConf = conf && conf !== nova ? 'As senhas não conferem.' : null;
  const motivo = erroAtual ?? (!nova ? 'Digite a nova senha.' : regras.find(r => !r.ok) ? 'A nova senha não atende às regras.' : !conf ? 'Confirme a nova senha.' : erroConf ?? undefined);
  const salvar = () => { setSenhaReal(nova); setAtual(nova); setNova(''); setConf(''); toast('Senha alterada.'); };
  const cancelar = () => { setAtual(senhaReal); setNova(''); setConf(''); };
  usePendencia({ sujo, resumo: 'uma troca de senha', salvar, bloqueio: motivo });

  return (
    <div className="pp-page pp-rel pp-conta">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Alterar senha</h1>
          <p className="pp-page__subtitle">Use uma senha que só você saiba. Ela vale para o Portal da Educação.</p>
        </div>
      </div>
      <div className="pp-panel pp-rel__box">
        <h2 className="pp-rel__titulo">Senha de acesso</h2>
        <div className="pp-rel__corpo">
          <form className="pp-rel__form pp-conta__form" onSubmit={e => { e.preventDefault(); if (!motivo) salvar(); }}>
            <input type="text" name="username" autoComplete="username" value={contaAtual().usuario} readOnly hidden />
            <Linha rotulo="Senha atual" htmlFor={`${uid}-a`} dica={erroAtual ?? undefined}>
              <CampoSenha id={`${uid}-a`} valor={atual} onMudar={setAtual} autoComplete="current-password" erro={!!erroAtual} />
            </Linha>
            <Linha rotulo="Nova senha" htmlFor={`${uid}-n`}>
              <CampoSenha id={`${uid}-n`} valor={nova} onMudar={setNova} autoComplete="new-password" placeholder="Digite a nova senha" />
              <ul className="pp-conta__regras" aria-label="Regras da nova senha">
                {regras.map(r => <li key={r.txt} className={r.ok ? 'is-ok' : ''}><span aria-hidden>{r.ok ? <Icon name="check" size={8} /> : null}</span>{r.txt}</li>)}
              </ul>
            </Linha>
            <Linha rotulo="Confirmar nova senha" htmlFor={`${uid}-c`} dica={erroConf ?? undefined}>
              <CampoSenha id={`${uid}-c`} valor={conf} onMudar={setConf} autoComplete="new-password" placeholder="Repita a nova senha" erro={!!erroConf} />
            </Linha>
          </form>
        </div>
        <Acoes rotulo="Ações de Alterar senha" sujo={sujo} podeSalvar={!motivo} motivo={motivo}
          onCancelar={cancelar} onSalvar={salvar} status={<Sujo sujo={!!nova || !!conf} texto="Senha ainda não salva" />} />
      </div>
    </div>
  );
}

/* ================================================================= Tutoriais */
type Assunto = 'agenda' | 'plano' | 'notas' | 'conceitos' | 'relatorios';
const ASSUNTOS: { id: Assunto | 'todos'; rotulo: string }[] = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'agenda', rotulo: 'Agenda' },
  { id: 'plano', rotulo: 'Plano de Aula' },
  { id: 'notas', rotulo: 'Avaliação Notas' },
  { id: 'conceitos', rotulo: 'Avaliação Conceitos' },
  { id: 'relatorios', rotulo: 'Relatórios' },
];
/* Vídeos do YouTube. PROVISÓRIO: todos apontam para um vídeo público de
   demonstração até a Centi enviar os links reais (trocar só o `youtube`). */
const DEMO = 'aqz-KE-bpKQ';
type Tutorial = { id: string; assunto: Assunto; titulo: string; desc: string; duracao: string; youtube: string };
const TUTORIAIS: Tutorial[] = [
  { id: 't1', assunto: 'agenda', titulo: 'Conhecendo a Agenda', desc: 'Visões de dia, semana e mês e como abrir uma aula.', duracao: '3:42', youtube: DEMO },
  { id: 't2', assunto: 'agenda', titulo: 'Lançando a frequência', desc: 'Chamada da turma, faltas e justificativas.', duracao: '4:15', youtube: DEMO },
  { id: 't3', assunto: 'agenda', titulo: 'Registrando o conteúdo ministrado', desc: 'O que foi trabalhado em cada aula.', duracao: '2:58', youtube: DEMO },
  { id: 't4', assunto: 'plano', titulo: 'Criando um plano de aula', desc: 'Objetivos, habilidades da BNCC e metodologia.', duracao: '5:20', youtube: DEMO },
  { id: 't5', assunto: 'plano', titulo: 'Copiando planos entre turmas', desc: 'Reaproveite um plano em outras aulas.', duracao: '3:05', youtube: DEMO },
  { id: 't6', assunto: 'plano', titulo: 'Enviando o plano para validação', desc: 'Acompanhe o retorno da coordenação.', duracao: '2:31', youtube: DEMO },
  { id: 't7', assunto: 'notas', titulo: 'Lançando notas do bimestre', desc: 'Avaliações, médias e recuperação.', duracao: '4:48', youtube: DEMO },
  { id: 't8', assunto: 'notas', titulo: 'Replicar, limpar e desfazer notas', desc: 'Atalhos para lançar mais rápido.', duracao: '3:12', youtube: DEMO },
  { id: 't9', assunto: 'conceitos', titulo: 'Avaliação por conceitos', desc: 'S, AV, ED e ONA na Educação Infantil.', duracao: '4:02', youtube: DEMO },
  { id: 't10', assunto: 'conceitos', titulo: 'Filtrando crianças com avaliação pendente', desc: 'Encontre quem ainda falta avaliar.', duracao: '1:56', youtube: DEMO },
  { id: 't11', assunto: 'relatorios', titulo: 'Emitindo relatórios', desc: 'Parâmetros, filtro de turma e impressão.', duracao: '3:37', youtube: DEMO },
  { id: 't12', assunto: 'relatorios', titulo: 'Relatórios da Educação Integrativa', desc: 'PEI, relatório pedagógico, parecer e AEE.', duracao: '5:09', youtube: DEMO },
];
const ICONE_ASSUNTO: Record<Assunto, Parameters<typeof Icon>[0]['name']> = {
  agenda: 'nav-agenda', plano: 'nav-planejamentos', notas: 'nav-avaliacoes', conceitos: 'nav-avaliacoes', relatorios: 'nav-relatorios',
};
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function TutoriaisPage() {
  const [busca, setBusca] = useState('');
  const [assunto, setAssunto] = useState<Assunto | 'todos'>('todos');
  const [vendo, setVendo] = useState<Tutorial | null>(null);
  const q = norm(busca.trim());
  const daBusca = useMemo(() => TUTORIAIS.filter(t => !q || norm(`${t.titulo} ${t.desc}`).includes(q)), [q]);
  const lista = daBusca.filter(t => assunto === 'todos' || t.assunto === assunto);
  const conta = (a: Assunto | 'todos') => daBusca.filter(t => a === 'todos' || t.assunto === a).length;
  const nomeAssunto = (a: Assunto) => ASSUNTOS.find(x => x.id === a)!.rotulo;

  /* Animação da grade (FLIP): quem sai apaga em fade no lugar onde estava,
     quem fica desliza da posição antiga para a nova (de lado, na diagonal
     ou na vertical, conforme o caminho) e quem entra aparece em fade. */
  const grade = useRef<HTMLUListElement>(null);
  const posicoes = useRef(new Map<string, { x: number; y: number; w: number; h: number }>());
  const anterior = useRef<string[]>(lista.map(t => t.id));
  const [saindo, setSaindo] = useState<{ t: Tutorial; r: { x: number; y: number; w: number; h: number } }[]>([]);
  const chave = lista.map(t => t.id).join(',');
  useLayoutEffect(() => {
    const ul = grade.current; if (!ul) return;
    const base = ul.getBoundingClientRect();
    const novas = new Map<string, { x: number; y: number; w: number; h: number }>();
    ul.querySelectorAll<HTMLLIElement>(':scope > li[data-id]').forEach(li => {
      const r = li.getBoundingClientRect();
      novas.set(li.dataset.id!, { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
    });
    const antes = anterior.current, velhas = posicoes.current;
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calmo && antes.join(',') !== chave) {
      const sairam = antes.filter(id => !novas.has(id) && velhas.has(id));
      if (sairam.length) setSaindo(sa => [...sa.filter(x => !sairam.includes(x.t.id) && !novas.has(x.t.id)), ...sairam.map(id => ({ t: TUTORIAIS.find(t => t.id === id)!, r: velhas.get(id)! }))]);
      let n = 0;
      ul.querySelectorAll<HTMLLIElement>(':scope > li[data-id]').forEach(li => {
        const id = li.dataset.id!, v = velhas.get(id), nv = novas.get(id)!;
        if (v && antes.includes(id)) {
          const dx = v.x - nv.x, dy = v.y - nv.y;
          if (dx || dy) li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22,.8,.24,1)' });
        } else {
          li.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 140 + n++ * 45, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' });
        }
      });
    }
    posicoes.current = novas;
    anterior.current = chave ? chave.split(',') : [];
  }, [chave]);

  const cartao = (t: Tutorial, fantasma = false) => (
    <button type="button" className="pp-tut__card" tabIndex={fantasma ? -1 : undefined} onClick={() => setVendo(t)} aria-label={`Assistir: ${t.titulo} (${t.duracao})`}>
      <span className={`pp-tut__capa is-${t.assunto}`}>
        <Icon name={ICONE_ASSUNTO[t.assunto]} size={64} className="pp-tut__marca" />
        <span className="pp-tut__capatxt"><small>{nomeAssunto(t.assunto)}</small>{t.titulo}</span>
        <span className="pp-tut__play" aria-hidden><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg></span>
        <span className="pp-tut__dur">{t.duracao}</span>
      </span>
      <span className="pp-tut__info">
        <b>{t.titulo}</b>
        <small>{t.desc}</small>
      </span>
    </button>
  );

  return (
    <div className="pp-page pp-rel pp-conta">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Tutoriais</h1>
          <p className="pp-page__subtitle">Vídeos curtos que mostram, passo a passo, como usar o Portal da Educação.</p>
        </div>
      </div>
      <div className="pp-panel pp-rel__box">
        <div className="pp-tut__barra">
          <div className="pp-tut__busca"><SearchField value={busca} onChange={setBusca} placeholder="Buscar tutorial..." label="Buscar tutorial" /></div>
          <div className="pp-alertas__chips pp-tut__chips" role="radiogroup" aria-label="Assunto">
            {ASSUNTOS.map(a => (
              <button key={a.id} type="button" role="radio" aria-checked={assunto === a.id} className={assunto === a.id ? 'is-on' : ''} onClick={() => setAssunto(a.id)}>
                {a.rotulo} <small>{conta(a.id)}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="pp-rel__corpo">
          <ul ref={grade} className="pp-tut__grade">
            {lista.map(t => <li key={t.id} data-id={t.id}>{cartao(t)}</li>)}
            {saindo.map(({ t, r }) => (
              <li key={`sai-${t.id}`} className="pp-tut__sai" aria-hidden style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                onAnimationEnd={() => setSaindo(sa => sa.filter(x => x.t.id !== t.id))}>{cartao(t, true)}</li>
            ))}
          </ul>
          {!lista.length && (
            <div className="pp-tut__vazio">
              <p>Nenhum tutorial encontrado{busca ? <> para “{busca}”</> : null}{assunto !== 'todos' ? <> em {nomeAssunto(assunto)}</> : null}.</p>
              <Button variant="secondary" size="sm" onClick={() => { setBusca(''); setAssunto('todos'); }}>Limpar busca e filtro</Button>
            </div>
          )}
        </div>
      </div>

      {vendo && (
        <Modal open onClose={() => setVendo(null)} title={vendo.titulo} subtitle={`${nomeAssunto(vendo.assunto)} · ${vendo.duracao}`} width={880} bodyClass="pp-tut__modal">
          <div className="pp-tut__video">
            <iframe src={`https://www.youtube-nocookie.com/embed/${vendo.youtube}?autoplay=1&rel=0&modestbranding=1`} title={vendo.titulo}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================= Notificações
   Caixa de entrada: uma linha por mensagem (não lida em negrito, com bolinha),
   caixa de seleção para marcar como lida/não lida ou excluir (com confirmação).
   Clicar na linha abre a mensagem numa modal e ela passa a lida. */
export function NotificacoesPage() {
  const { itens, naoLidas, abrir, marcar, marcarTodas, excluir } = useNotificacoes();
  const [filtro, setFiltro] = useState<'todas' | 'naolidas'>('todas');
  const [sel, setSel] = useState<string[]>([]);
  const lista = itens.filter(x => filtro === 'todas' || !x.lida);
  const selVis = sel.filter(id => lista.some(x => x.id === id)); // só o que está na lista conta
  const tudo = lista.length > 0 && selVis.length === lista.length;
  const algum = selVis.length > 0 && !tudo;
  const alternar = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const selNaoLidas = selVis.filter(id => !itens.find(x => x.id === id)?.lida).length;

  return (
    <div className="pp-page pp-rel pp-conta">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Notificações</h1>
          <p className="pp-page__subtitle">Avisos da coordenação, da secretaria e do Portal da Educação.</p>
        </div>
      </div>
      <div className="pp-panel pp-rel__box">
        <div className="pp-caixa__barra">
          <label className={`pp-chk pp-caixa__todas ${tudo ? 'is-on' : ''} ${algum ? 'is-meio' : ''}`} title={tudo ? 'Desmarcar todas' : 'Selecionar todas'}>
            <input type="checkbox" checked={tudo} disabled={!lista.length} aria-label="Selecionar todas as notificações exibidas"
              ref={el => { if (el) el.indeterminate = algum; }}
              onChange={() => setSel(tudo ? [] : lista.map(x => x.id))} />
            <span className="pp-chk__box" aria-hidden>{algum ? <i /> : <Icon name="check" size={9} />}</span>
          </label>
          {selVis.length ? (
            <div className="pp-caixa__acoes">
              <span className="pp-caixa__nsel">{selVis.length} {selVis.length === 1 ? 'selecionada' : 'selecionadas'}</span>
              {selNaoLidas > 0
                ? <Button variant="secondary" size="sm" icon="check" onClick={() => { marcar(selVis, true); setSel([]); }}>Marcar como lida</Button>
                : <Button variant="secondary" size="sm" onClick={() => { marcar(selVis, false); setSel([]); }}>Marcar como não lida</Button>}
              <Button variant="secondary" size="sm" icon="lixeira" className="pp-caixa__excluir" onClick={() => excluir(selVis, () => setSel([]))}>Excluir</Button>
            </div>
          ) : (
            <div className="pp-alertas__chips pp-caixa__filtro" role="radiogroup" aria-label="Mostrar">
              <button type="button" role="radio" aria-checked={filtro === 'todas'} className={filtro === 'todas' ? 'is-on' : ''} onClick={() => setFiltro('todas')}>Todas <small>{itens.length}</small></button>
              <button type="button" role="radio" aria-checked={filtro === 'naolidas'} className={filtro === 'naolidas' ? 'is-on' : ''} onClick={() => setFiltro('naolidas')}>Não lidas <small>{naoLidas}</small></button>
            </div>
          )}
          <div className="pp-caixa__dir">
            <span className="pp-caixa__cont"><b>{itens.length}</b> {itens.length === 1 ? 'mensagem' : 'mensagens'} · <b>{naoLidas}</b> não {naoLidas === 1 ? 'lida' : 'lidas'}</span>
            <button type="button" className="pp-caixa__link" disabled={!naoLidas} onClick={marcarTodas}>Marcar todas como lidas</button>
          </div>
        </div>
        <div className="pp-rel__corpo">
          {lista.length ? (
            <ul className="pp-caixa__lista">
              {lista.map(n => {
                const on = sel.includes(n.id);
                return (
                  <li key={n.id} className={`${n.lida ? '' : 'is-unread'} ${on ? 'is-sel' : ''}`}>
                    <label className={`pp-chk pp-caixa__chk ${on ? 'is-on' : ''}`}>
                      <input type="checkbox" checked={on} onChange={() => alternar(n.id)} aria-label={`Selecionar: ${n.titulo}`} />
                      <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                    </label>
                    <button type="button" className="pp-caixa__msg" onClick={() => abrir(n.id)} aria-label={`${n.lida ? '' : 'Não lida. '}${n.titulo}, de ${n.de}, ${n.data}`}>
                      <i className="pp-caixa__ponto" aria-hidden />
                      <span className="pp-caixa__de">{n.de}</span>
                      <span className="pp-caixa__txt"><b>{n.titulo}</b><span> — {n.texto}</span></span>
                      <span className="pp-caixa__data" title={n.data}>{n.quando}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="pp-tut__vazio">
              <p>{filtro === 'naolidas' && itens.length ? 'Nenhuma notificação não lida.' : 'Nenhuma notificação.'}</p>
              {filtro === 'naolidas' && itens.length > 0 && <Button variant="secondary" size="sm" onClick={() => setFiltro('todas')}>Ver todas</Button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
