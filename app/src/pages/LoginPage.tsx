import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Modal } from '../components/overlays';
import { Segmented } from '../components/controls';
import logo from '../assets/logo-portal-hor.svg';
import banner from '../assets/login/banner-exemplo.jpg';
import bannerCenticast from '../assets/login/banner-centicast.png';
import fundo from '../assets/login/login-fundo.jpg';
import logoCenti from '../assets/logo-centi.svg';

/* =====================================================================
   Login do Portal da Educação — mesmo desenho do login do Zarpi:
   cartão branco + banner de eventos colados num bloco, que inclina em 3D
   com o mouse; fundo com cena 3D de educação.
   Usuário da Centi (e-mail @centi.com.br): aparece o campo “Professor”,
   para entrar no ambiente de um professor específico.
   ===================================================================== */

/** quem é da Centi entra “como” um professor */
export const ehUsuarioCenti = (u: string) => /@centi\.com\.br\s*$/i.test(u.trim()) || /^centi[.\-_]/i.test(u.trim());

/* fundo: banners fora da proporção do espaço (371 × 536) aparecem inteiros, com o restante preenchido nesta cor */
const BANNERS: { src: string; alt: string; href: string; fundo?: string }[] = [
  { src: bannerCenticast, alt: 'CentiCast: Ano letivo 2027 – planejamento e organização da rede de ensino, com Pâmela Souza, 10/12/26 às 14 horas', href: 'https://www.centi.com.br' },
  { src: banner, alt: 'Banner de exemplo 2', href: 'https://www.centi.com.br' },
  { src: banner, alt: 'Banner de exemplo 3', href: 'https://www.centi.com.br' },
];
const PROPORCAO_BANNER = 371 / 536;
const TEMPO_BANNER = 6000;

/** E-mail cadastrado (protótipo): o próprio usuário, se for e-mail; senão um endereço fictício. */
export const emailDoUsuario = (u: string) => (u.includes('@') ? u.trim() : `${u.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}@gmail.com`);
/** Mostra só a 1ª e a última letra antes do @: i********r@gmail.com */
export function mascararEmail(email: string) {
  const [nome, dom] = email.split('@');
  const m = nome.length <= 2 ? nome[0] + '*'.repeat(Math.max(1, nome.length - 1)) : nome[0] + '*'.repeat(nome.length - 2) + nome[nome.length - 1];
  return `${m}@${dom}`;
}

const IconeGoogle = () => (
  <span className="g"><svg viewBox="0 0 13 14" aria-hidden><path fill="#fff" d="M6.68 13.98C5.44 13.97 4.31 13.66 3.28 13.03 2.26 12.4 1.46 11.55.87 10.48.29 9.41 0 8.23 0 6.95 0 5.67.29 4.46.87 3.41 1.46 2.34 2.26 1.510 3.28.91 4.31.3 5.44 0 6.69 0c.98 0 1.87.17 2.69.5.81.34 1.5.86 2.08 1.55L10.15 3.47C9.64 2.93 9.11 2.54 8.56 2.3 8.03 2.07 7.41 1.95 6.72 1.95c-.88 0-1.68.21-2.39.62-.71.41-1.27 1-1.69 1.76-.41.77-.61 1.64-.61 2.65 0 1 .2 1.86.61 2.63.42.77.97 1.36 1.69 1.8.71.42 1.51.64 2.39.64.79 0 1.49-.14 2.11-.43.62-.29 1.13-.72 1.52-1.3.39-.58.61-1.28.69-2.12H6.65V6.27h6.26c.06.41.09.78.09 1.12 0 1.3-.26 2.47-.78 3.48-.53 1-1.270 1.78-2.24 2.33-.95.55-2.06.82-3.31.8Z" /></svg></span>
);

export const OlhoFechado = () => (
  <svg viewBox="0 0 16 16" aria-hidden><path fill="currentColor" d="M.21.21C.5-.07.96-.07 1.24.21l14.55 14.55c.28.28.28.74 0 1.03-.29.28-.75.28-1.03 0l-2.9-2.9c-.92.47-1.92.77-2.95.88-1.22.13-2.46 0-3.62-.39-1.16-.39-2.230-1.02-3.12-1.86C1.27 10.68.57 9.66.1 8.53v-.02a1.5 1.5 0 0 1 0-1.02l.01-.02C.69 6.05 1.65 4.81 2.87 3.9L.21 1.24c-.28-.28-.28-.74 0-1.03Zm3.7 4.73C2.82 5.7 1.970 6.76 1.46 8c.38.93.96 1.77 1.7 2.46.74.69 1.63 1.22 2.59 1.54.97.32 1.99.43 3 .32.7-.07 1.38-.25 2.02-.52l-1.29-1.3c-.46.27-.97.41-1.51.41a2.9 2.9 0 0 1-2.03-.85 2.9 2.9 0 0 1-.85-2.03c0-.54.14-1.06.4-1.51L3.91 4.94Zm3.08-2.7c1.85-.22 3.73.17 5.34 1.12 1.5.88 2.7 2.21 3.43 3.79l.14.32.01.02c.12.33.12.69 0 1.02v.02c-.29.71-.68 1.37-1.15 1.98-.24.32-.7.37-1.02.13-.32-.25-.37-.71-.13-1.02.39-.5.7-1.04.94-1.62a6.6 6.6 0 0 0-2.95-3.39 6.6 6.6 0 0 0-4.43-.92c-.39.04-.76-.24-.8-.64-.05-.4.23-.76.63-.81ZM6.6 7.620c-.04.13-.06.26-.05.39 0 .38.15.75.42 1.02.27.27.64.42 1.02.42.13.01.26-.01.39-.05L6.6 7.62Z" /></svg>
);
export const OlhoAberto = () => (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" /></svg>
);

export function LoginPage({ onEntrar }: { onEntrar: (usuario: string) => void }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [professor, setProfessor] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // campo Professor: clique na logo do Portal (atalho da equipe Centi) ou e-mail @centi.com.br
  const [profPelaLogo, setProfPelaLogo] = useState(false);
  const centi = profPelaLogo || ehUsuarioCenti(usuario);
  const prof = useRef<HTMLInputElement>(null);
  const alternarProf = () => {
    const abrir = !profPelaLogo;
    setProfPelaLogo(abrir); limpaErro();
    if (abrir) setTimeout(() => prof.current?.focus(), 280); // foca depois de abrir
  };

  const entrar = (e: FormEvent) => {
    e.preventDefault();
    // protótipo: qualquer usuário e senha preenchidos entram; Centi precisa indicar o professor
    if (!usuario.trim() || !senha) { setErro('Usuário e/ou senha inválidos.'); return; }
    if (centi && !professor.trim()) { setErro('Informe o professor para entrar no ambiente dele.'); return; }
    onEntrar(usuario);
  };
  const limpaErro = () => setErro(null);

  /* ---------- Esqueci minha senha: o bloco do login sai pela esquerda e a caixa de recuperação entra pela direita */
  const [modo, setModo] = useState<'login' | 'recuperar'>('login');
  const [trocou, setTrocou] = useState(false); // só anima depois da 1ª troca
  const [recUsuario, setRecUsuario] = useState('');
  const [recErro, setRecErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<string | null>(null); // e-mail mascarado da modal
  /** Via e-mail: link de redefinição no e-mail. Via sistema Centi: o Coordenador responsável redefine pelo sistema. */
  const [via, setVia] = useState<'email' | 'sistema'>('email');
  const recCampo = useRef<HTMLInputElement>(null);
  const linkEsqueci = useRef<HTMLAnchorElement>(null);
  const abrirRecuperacao = () => {
    setRecUsuario(usuario); setRecErro(null); setVia('email'); setTrocou(true); setModo('recuperar');
    setTimeout(() => recCampo.current?.focus(), 520);
  };
  const voltarAoLogin = () => { setModo('login'); setTimeout(() => linkEsqueci.current?.focus(), 520); };
  const redefinir = (e: FormEvent) => {
    e.preventDefault();
    const u = recUsuario.trim();
    // protótipo: usuário válido = ao menos 3 caracteres (e, se for e-mail, no formato nome@dominio)
    if (u.length < 3 || (u.includes('@') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u))) { setRecErro(via === 'email' ? 'Informe um usuário válido para redefinir a senha.' : 'Confirme um usuário válido para solicitar a nova senha.'); return; }
    setEnviado(mascararEmail(emailDoUsuario(u)));
  };
  const okEnviado = () => { setEnviado(null); setUsuario(recUsuario.trim()); voltarAoLogin(); };

  /* ---------- banner de eventos (carrossel) */
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const cartao = useRef<HTMLFormElement>(null);
  const [largBanner, setLargBanner] = useState(371);
  useEffect(() => {
    const el = cartao.current; if (!el) return;
    const ro = new ResizeObserver(() => setLargBanner(Math.round(el.offsetHeight * PROPORCAO_BANNER)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (pausado || BANNERS.length < 2) return;
    const t = setInterval(() => setAtual(a => (a + 1) % BANNERS.length), TEMPO_BANNER);
    return () => clearInterval(t);
  }, [pausado]);
  const passar = (p: number) => setAtual(a => (a + p + BANNERS.length) % BANNERS.length);

  /* ---------- inclinação 3D com o mouse: o centro do bloco fica fixo e só os cantos inclinam para o lado do ponteiro
     (sombra e brilho vão ao contrário). Vale para o login e para a caixa de Esqueci minha senha. */
  const conjunto = useRef<HTMLDivElement>(null);
  const recCartao = useRef<HTMLFormElement>(null);
  const brilho = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches) return;
    const alvo = { x: 0, y: 0 }, at = { x: 0, y: 0 };
    let quadro = 0;
    const desenhar = () => {
      at.x += (alvo.x - at.x) * .08; at.y += (alvo.y - at.y) * .08;
      const { x, y } = at, b = brilho.current;
      for (const c of [conjunto.current, recCartao.current]) {
        if (!c) continue;
        c.style.transform = `rotateY(${x * 8}deg) rotateX(${-y * 6}deg)`;
        c.style.boxShadow = `${-x * 14}px ${8 - y * 10}px ${20 + Math.abs(x) * 10}px rgba(0, 0, 0, .15)`;
      }
      if (b) b.style.transform = `translate3d(${-x * 26}px, ${-y * 18}px, 0)`;
      const parado = Math.abs(alvo.x - x) < .001 && Math.abs(alvo.y - y) < .001;
      quadro = parado ? 0 : requestAnimationFrame(desenhar);
    };
    const mover = (x: number, y: number) => { alvo.x = x; alvo.y = y; if (!quadro) quadro = requestAnimationFrame(desenhar); };
    const pm = (e: PointerEvent) => mover(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    const mo = (e: MouseEvent) => { if (!e.relatedTarget) mover(0, 0); };
    addEventListener('pointermove', pm); document.addEventListener('mouseout', mo);
    return () => { removeEventListener('pointermove', pm); document.removeEventListener('mouseout', mo); cancelAnimationFrame(quadro); };
  }, []);

  return (
    <div className="pp-login" style={{ backgroundImage: `url(${fundo})` }}>
      <div className="pp-login__palco">
        <div ref={brilho} className="pp-login__brilho" aria-hidden />
        <div className="pp-login__area">
        <div ref={conjunto} className={`pp-login__conjunto ${modo === 'recuperar' ? 'is-saindo' : trocou ? 'is-voltando' : ''}`} aria-hidden={modo === 'recuperar'}>
          <form ref={cartao} className={`pp-login__cartao ${erro ? 'is-invalido' : ''}`} onSubmit={entrar} autoComplete="on" noValidate>
            <button type="button" className="pp-login__marca-btn" onClick={alternarProf} aria-pressed={profPelaLogo}
              title={profPelaLogo ? 'Ocultar o campo Professor' : 'Acesso Centi: entrar no ambiente de um professor'}>
              <img className="pp-login__marca" src={logo} alt="Portal da Educação" width="240" height="58" />
            </button>

            <p className="pp-login__slogan">Aulas, planejamentos, avaliações<br />e relatórios em um só lugar.</p>

            <div className="pp-login__campo">
              <label htmlFor="lg-usuario">Usuário</label>
              <input id="lg-usuario" type="text" placeholder="Seu usuário ou e-mail ou CPF" autoComplete="username"
                value={usuario} onChange={e => { setUsuario(e.target.value); limpaErro(); }} />
            </div>

            <div className="pp-login__campo">
              <label htmlFor="lg-senha">Senha</label>
              <div className="pp-login__caixa">
                <input id="lg-senha" className="com-olho" type={verSenha ? 'text' : 'password'} placeholder="••••••••••" autoComplete="current-password"
                  value={senha} onChange={e => { setSenha(e.target.value); limpaErro(); }} />
                <button type="button" className="pp-login__olho" aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVerSenha(v => !v)}>
                  {verSenha ? <OlhoAberto /> : <OlhoFechado />}
                </button>
              </div>
            </div>

            {/* só para usuário da Centi: escolhe o professor em cujo ambiente vai entrar */}
            <div className={`pp-login__extra ${centi ? 'is-aberto' : ''}`} aria-hidden={!centi}>
              <div className="pp-login__extra-in">
                <div className="pp-login__campo">
                  <label htmlFor="lg-prof">Professor <span className="pp-login__tag">Acesso Centi</span></label>
                  <input ref={prof} id="lg-prof" type="text" placeholder="Nome, CPF ou e-mail do professor" tabIndex={centi ? 0 : -1}
                    value={professor} onChange={e => { setProfessor(e.target.value); limpaErro(); }} />
                </div>
              </div>
            </div>
            {erro && <p className="pp-login__erro" role="alert">{erro}</p>}

            <div className="pp-login__opcoes">
              <label className="pp-login__lembrar"><input type="checkbox" /> Lembrar acesso</label>
              <a ref={linkEsqueci} href="#" onClick={e => { e.preventDefault(); abrirRecuperacao(); }}>Esqueci minha senha</a>
            </div>

            <div className="pp-login__acoes">
              <button type="submit" className="pp-login__entrar">ENTRAR</button>
              <button type="button" className="pp-login__google" onClick={() => onEntrar('google')}>
                <IconeGoogle />
                Entrar com Google
              </button>
            </div>
          </form>

          <section className={`pp-login__banner ${BANNERS.length < 2 ? 'is-unico' : ''}`} style={{ width: largBanner }} aria-roledescription="carrossel" aria-label="Eventos da Centi"
            onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}>
            <div className="pp-login__trilho" style={{ transform: `translateX(${-atual * 100}%)` }}>
              {BANNERS.map((b, i) => (
                <a key={i} className={`pp-login__slide ${b.fundo ? 'is-inteiro' : ''}`} style={b.fundo ? { background: b.fundo } : undefined} href={b.href} target="_blank" rel="noopener" aria-label={b.alt} tabIndex={i === atual ? 0 : -1}>
                  <img src={b.src} alt={b.alt} width="371" height="536" />
                </a>
              ))}
            </div>
            <button type="button" className="pp-login__seta is-ant" aria-label="Banner anterior" onClick={() => passar(-1)}><svg viewBox="0 0 24 24" aria-hidden><path d="M15 6l-6 6 6 6" /></svg></button>
            <button type="button" className="pp-login__seta is-prox" aria-label="Próximo banner" onClick={() => passar(1)}><svg viewBox="0 0 24 24" aria-hidden><path d="M9 6l6 6-6 6" /></svg></button>
            <div className="pp-login__pontos">
              {BANNERS.map((_, i) => <button key={i} type="button" aria-label={`Banner ${i + 1} de ${BANNERS.length}`} aria-current={i === atual} onClick={() => setAtual(i)} />)}
            </div>
          </section>
        </div>
        {/* caixa de recuperação: sem banner, centralizada sobre o bloco do login e com a mesma base dele */}
        {trocou && (
          <div className="pp-login__rec-palco">
            <form ref={recCartao} className={`pp-login__cartao pp-login__rec ${modo === 'recuperar' ? 'is-entrando' : 'is-saindo'} ${recErro ? 'is-invalido' : ''}`}
              onSubmit={redefinir} noValidate aria-hidden={modo !== 'recuperar'}>
              <img className="pp-login__marca" src={logo} alt="Portal da Educação" width="240" height="58" />
              <h1 className="pp-login__slogan pp-login__rec-titulo">RECUPERAÇÃO DE SENHA</h1>
              <div className="pp-login__via">
                <Segmented label="Como redefinir a senha" value={via} onChange={v => { setVia(v); setRecErro(null); }}
                  options={[{ value: 'email', label: 'Via e-mail' }, { value: 'sistema', label: 'Via sistema Centi' }]} />
              </div>
              <p key={via} className="pp-login__rec-texto">{via === 'email'
                ? <>Informe um <b>usuário válido</b> do Portal. Enviaremos para o e-mail cadastrado nele um link para você redefinir a senha.</>
                : <>O <b>Coordenador responsável</b> redefinirá a sua senha pelo Sistema Centi. Você receberá um e-mail avisando quando a senha for alterada.</>}
              </p>
              <div className="pp-login__campo">
                <label htmlFor="rc-usuario">{via === 'email' ? 'Usuário' : 'Confirme seu usuário'}</label>
                <input ref={recCampo} id="rc-usuario" type="text" placeholder="Seu usuário ou e-mail ou CPF" autoComplete="username"
                  value={recUsuario} onChange={e => { setRecUsuario(e.target.value); setRecErro(null); }} />
              </div>
              {recErro && <p className="pp-login__erro" role="alert">{recErro}</p>}
              <div className="pp-login__acoes">
                <div className="pp-login__rec-botoes">
                  <button type="button" className="pp-login__voltar" onClick={voltarAoLogin}>VOLTAR</button>
                  <button type="submit" className="pp-login__entrar">{via === 'email' ? 'REDEFINIR SENHA' : 'SOLICITAR NOVA SENHA'}</button>
                </div>
                <button type="button" className="pp-login__google" onClick={() => onEntrar('google')}>
                  <IconeGoogle />
                  Entrar com Google
                </button>
              </div>
            </form>
          </div>
        )}
        </div>
        {/* Transição: acesso às versões antigas, em nova aba */}
        <p className="pp-login__antigos">
          Acessar o:{' '}
          <a href="https://hm.centi.com.br/teste/portalprofessor/#/" target="_blank" rel="noopener noreferrer">Portal do Professor Antigo</a>
          <span aria-hidden className="pp-login__sep">|</span>
          <a href="https://hm.centi.com.br/teste/portalcoordenador/#/" target="_blank" rel="noopener noreferrer">Portal do Coordenador Antigo</a>
        </p>
        <div className="pp-login__selo">
          <p>Este portal está integrado ao Sistema Centi.</p>
          <img src={logoCenti} alt="Centi" width="104" height="21" />
        </div>
      </div>
      <p className="pp-login__rodape">2026 © Centi. Todos os direitos reservados.</p>
      {enviado && (
        <Modal open onClose={okEnviado} title={via === 'email' ? 'E-mail enviado' : 'Solicitação enviada'} width={420}
          footer={<button type="button" className="pp-login__entrar pp-login__ok" onClick={okEnviado}>OK</button>}>
          {via === 'email'
            ? <p className="pp-login__enviado">Enviamos um e-mail para <b>{enviado}</b>. Abra a mensagem e clique no link do e-mail para redefinir a senha do usuário <b>{recUsuario.trim()}</b>.</p>
            : <p className="pp-login__enviado">Pedido enviado ao Coordenador responsável. Quando a senha do usuário <b>{recUsuario.trim()}</b> for redefinida, você receberá um aviso em <b>{enviado}</b>.</p>}
        </Modal>
      )}
    </div>
  );
}
