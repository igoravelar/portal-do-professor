import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Button, IconButton, SearchField, Segmented, Select, TextField, useClickOutside } from '../components/controls';
import { Modal, useToast } from '../components/overlays';
import { TODAY, addDays, toISO } from '../lib/agenda';
import {
  ACEITOS, ARQUIVOS_INICIAIS, EU, PASTAS_INICIAIS, TIPOS, USUARIOS, dataFmt, dominio, novoLink, tamanhoFmt, tipoDoArquivo, usuarioPorNome,
  type Acesso, type Arquivo, type Compartilhamento, type Pasta, type TipoArq, type Usuario,
} from '../lib/biblioteca';

type Visao = 'grade' | 'lista';
type Ordem = { campo: 'nome' | 'modificado'; asc: boolean };
type Alvo = { kind: 'pasta'; item: Pasta } | { kind: 'arquivo'; item: Arquivo };

const PERIODOS = [
  { value: 'todos', label: 'Qualquer data' }, { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' }, { value: 'ano', label: 'Este ano' },
];

/** Biblioteca de documentos e links para os professores: pastas, miniaturas ou lista, busca, filtros e links de compartilhamento. */
/** `arquivoInicial`: nome de um arquivo para abrir já na pasta dele, com a prévia aberta (vindo de uma notificação). */
export function BibliotecaPage({ arquivoInicial }: { arquivoInicial?: string } = {}) {
  const inicial = arquivoInicial ? ARQUIVOS_INICIAIS.find(x => x.nome === arquivoInicial) ?? null : null;
  const toast = useToast();
  const [pastas, setPastas] = useState<Pasta[]>(PASTAS_INICIAIS);
  const [arquivos, setArquivos] = useState<Arquivo[]>(ARQUIVOS_INICIAIS);
  const [atual, setAtual] = useState<string | null>(inicial?.pastaId ?? null);
  const [visao, setVisao] = useState<Visao>(() => { try { return (localStorage.getItem('pp-bib-visao') as Visao) || 'grade'; } catch { return 'grade'; } });
  useEffect(() => { try { localStorage.setItem('pp-bib-visao', visao); } catch { /* sem armazenamento */ } }, [visao]);
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<TipoArq | 'todos'>('todos');
  const [autor, setAutor] = useState('todos');
  const [periodo, setPeriodo] = useState('todos');
  const [ordem, setOrdem] = useState<Ordem>({ campo: 'nome', asc: true });
  const [adicionando, setAdicionando] = useState(false);
  const [criandoPasta, setCriandoPasta] = useState(false);
  const [compartilhando, setCompartilhando] = useState<Alvo | null>(null);
  const [vendo, setVendo] = useState<Arquivo | null>(inicial);
  const [excluindo, setExcluindo] = useState<Arquivo | null>(null);

  const filtrando = !!busca.trim() || tipo !== 'todos' || autor !== 'todos' || periodo !== 'todos';
  const pastaAtual = pastas.find(p => p.id === atual) ?? null;
  const trilha = useMemo(() => { const t: Pasta[] = []; for (let p = pastaAtual; p; p = pastas.find(x => x.id === p!.paiId) ?? null) t.unshift(p); return t; }, [pastaAtual, pastas]);
  const nomePasta = (id: string | null) => (id ? pastas.find(p => p.id === id)?.nome ?? '' : 'Acervo Digital');
  const autores = useMemo(() => [...new Set([...pastas, ...arquivos].map(x => x.autor))].sort(), [pastas, arquivos]);

  const ordenar = <T extends { nome: string; modificado: string }>(l: T[]) => [...l].sort((x, y) => {
    const r = ordem.campo === 'nome' ? x.nome.localeCompare(y.nome, 'pt-BR', { numeric: true }) : x.modificado.localeCompare(y.modificado);
    return ordem.asc ? r : -r;
  });
  const passaData = (iso: string) => periodo === 'todos' ? true
    : periodo === 'ano' ? iso.startsWith(String(TODAY.getFullYear()))
    : iso >= toISO(addDays(TODAY, -Number(periodo)));
  const q = busca.trim().toLowerCase();
  // com busca ou filtro, procura na biblioteca toda (como o Drive); sem filtro, mostra a pasta aberta
  const pastasVis = ordenar(pastas.filter(p => filtrando
    ? tipo === 'todos' && (!q || p.nome.toLowerCase().includes(q)) && (autor === 'todos' || p.autor === autor) && passaData(p.modificado)
    : p.paiId === atual));
  const arqsVis = ordenar(arquivos.filter(a => filtrando
    ? (!q || a.nome.toLowerCase().includes(q) || (a.url && dominio(a.url).includes(q))) && (tipo === 'todos' || a.tipo === tipo) && (autor === 'todos' || a.autor === autor) && passaData(a.modificado)
    : a.pastaId === atual));
  const contagem = (id: string) => arquivos.filter(a => a.pastaId === id).length + pastas.filter(p => p.paiId === id).length;

  const abrirPasta = (id: string | null) => { setAtual(id); setBusca(''); setTipo('todos'); setAutor('todos'); setPeriodo('todos'); };
  const limparFiltros = () => { setBusca(''); setTipo('todos'); setAutor('todos'); setPeriodo('todos'); };

  /* ---------- ações */
  const baixar = (a: Arquivo) => {
    if (a.tipo === 'link') { window.open(a.url, '_blank', 'noopener,noreferrer'); return; }
    if (a.arquivo) { const u = URL.createObjectURL(a.arquivo); const el = document.createElement('a'); el.href = u; el.download = a.nome; el.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); return; }
    toast(`Download de “${a.nome}” iniciado (protótipo).`, 'info');
  };
  const copiar = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast('Link copiado.'); } catch { toast(`Copie o link: ${url}`, 'info'); }
  };
  const salvarLink = (alvo: Alvo, link: Compartilhamento | undefined) => {
    if (alvo.kind === 'pasta') setPastas(ps => ps.map(p => (p.id === alvo.item.id ? { ...p, link } : p)));
    else setArquivos(as => as.map(a => (a.id === alvo.item.id ? { ...a, link } : a)));
    setCompartilhando(c => (c ? ({ ...c, item: { ...c.item, link } } as Alvo) : c));
  };
  const excluir = (a: Arquivo) => {
    setArquivos(as => as.filter(x => x.id !== a.id));
    if (a.src) URL.revokeObjectURL(a.src);
    setExcluindo(null); setVendo(null);
    toast(`“${a.nome}” foi excluído.`);
  };
  const adicionar = (novos: Arquivo[]) => {
    setArquivos(as => [...novos, ...as]);
    setAdicionando(false);
    toast(novos.length === 1 ? `“${novos[0].nome}” foi adicionado.` : `${novos.length} itens foram adicionados.`);
  };
  const criarPasta = (nome: string) => {
    setPastas(ps => [...ps, { id: `p${Date.now()}`, nome, paiId: atual, autor: EU, modificado: toISO(TODAY) }]);
    setCriandoPasta(false);
    toast(`Pasta “${nome}” criada.`);
  };

  const menuArquivo = (a: Arquivo): MenuItem[] => [
    { icon: 'olho', label: 'Abrir', on: () => setVendo(a) },
    { icon: 'compartilhar', label: 'Compartilhar', on: () => setCompartilhando({ kind: 'arquivo', item: a }) },
    ...(a.link ? [{ icon: 'link' as const, label: 'Copiar link', on: () => copiar(a.link!.url) }] : []),
    a.tipo === 'link' ? { icon: 'abrir-fora' as const, label: 'Abrir o site', on: () => baixar(a) } : { icon: 'baixar' as const, label: 'Baixar', on: () => baixar(a) },
    ...(a.autor === EU ? [{ icon: 'lixeira' as const, label: 'Excluir', on: () => setExcluindo(a), perigo: true }] : []),
  ];
  const menuPasta = (p: Pasta): MenuItem[] => [
    { icon: 'pasta', label: 'Abrir', on: () => abrirPasta(p.id) },
    { icon: 'compartilhar', label: 'Compartilhar', on: () => setCompartilhando({ kind: 'pasta', item: p }) },
    ...(p.link ? [{ icon: 'link' as const, label: 'Copiar link', on: () => copiar(p.link!.url) }] : []),
  ];

  const vazio = pastasVis.length === 0 && arqsVis.length === 0;
  const setaOrdem = (c: Ordem['campo']) => (ordem.campo === c ? (ordem.asc ? '↑' : '↓') : '');
  const trocarOrdem = (c: Ordem['campo']) => setOrdem(o => (o.campo === c ? { campo: c, asc: !o.asc } : { campo: c, asc: c === 'nome' }));

  return (
    <div className="pp-page pp-bib">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Acervo Digital</h1>
          <p className="pp-page__subtitle">Documentos, apresentações, planilhas, imagens e links da rede.</p>
        </div>
        <div className="pp-bib__acoes">
          <Button variant="secondary" icon="pasta-nova" onClick={() => setCriandoPasta(true)}>Nova pasta</Button>
          <Button icon="plus" onClick={() => setAdicionando(true)}>Adicionar</Button>
        </div>
      </div>

      <div className="pp-panel pp-bib__painel">
        <div className="pp-bib__barra">
          <div className="pp-bib__busca"><SearchField value={busca} onChange={setBusca} placeholder="Buscar no Acervo Digital..." label="Buscar no Acervo Digital" /></div>
          <Select label="Tipo" placeholder="Tipo" width={168} value={tipo} onChange={v => setTipo(v as TipoArq | 'todos')}
            options={[{ value: 'todos', label: 'Todos os tipos' }, ...(Object.keys(TIPOS) as TipoArq[]).map(k => ({ value: k, label: TIPOS[k].plural }))]} />
          <Select label="Autor" placeholder="Pessoas" width={196} value={autor} onChange={setAutor}
            options={[{ value: 'todos', label: 'Todas as pessoas' }, ...autores.map(x => ({ value: x, label: x === EU ? `${x} (você)` : x }))]} />
          <Select label="Modificado" placeholder="Modificado" width={156} value={periodo} onChange={setPeriodo} options={PERIODOS} />
          <span className="pp-bib__espaco" />
          <div className="pp-toggle-pair" role="group" aria-label="Modo de exibição">
            <IconButton variant="toggle" icon="grade" label="Miniaturas" pressed={visao === 'grade'} disabled={visao === 'grade'} onClick={() => setVisao('grade')} className="pp-toggle-pair__a" />
            <IconButton variant="toggle" icon="linhas" label="Lista" pressed={visao === 'lista'} disabled={visao === 'lista'} onClick={() => setVisao('lista')} className="pp-toggle-pair__b" />
          </div>
        </div>

        <div className="pp-bib__sub">
          {filtrando ? (
            <p className="pp-bib__trilha"><b>{pastasVis.length + arqsVis.length}</b>&nbsp;{pastasVis.length + arqsVis.length === 1 ? 'resultado' : 'resultados'} em todo o Acervo Digital
              <button type="button" className="pp-bib__limpar" onClick={limparFiltros}>Limpar busca e filtros</button></p>
          ) : (
            <nav className="pp-bib__trilha" aria-label="Pastas">
              <button type="button" onClick={() => abrirPasta(null)} className={!atual ? 'is-atual' : ''}>Acervo Digital</button>
              {trilha.map(p => <span key={p.id}><i aria-hidden>›</i><button type="button" onClick={() => abrirPasta(p.id)} className={p.id === atual ? 'is-atual' : ''}>{p.nome}</button></span>)}
            </nav>
          )}
          {visao === 'grade' && !vazio && (
            <button type="button" className="pp-bib__ordem" onClick={() => trocarOrdem(ordem.campo)} title="Inverter a ordem">
              {ordem.campo === 'nome' ? 'Nome' : 'Modificado'} <b>{ordem.asc ? '↑' : '↓'}</b>
            </button>
          )}
        </div>

        <div className="pp-bib__area">
          {vazio ? (
            <div className="pp-empty">
              <Icon name={filtrando ? 'search' : 'pasta'} size={28} />
              <h3>{filtrando ? 'Nada encontrado' : 'Esta pasta está vazia'}</h3>
              <p>{filtrando ? 'Tente outras palavras ou limpe os filtros.' : 'Adicione arquivos, imagens ou links de sites para os professores.'}</p>
              {filtrando ? <Button variant="secondary" onClick={limparFiltros}>Limpar busca e filtros</Button> : <Button icon="plus" onClick={() => setAdicionando(true)}>Adicionar</Button>}
            </div>
          ) : visao === 'grade' ? (
            <>
              {pastasVis.length > 0 && (
                <section aria-label="Pastas">
                  <h2 className="pp-bib__h">Pastas</h2>
                  <ul className="pp-bib__pastas">
                    {pastasVis.map(p => (
                      <li key={p.id} className="pp-bib__pasta" onDoubleClick={() => abrirPasta(p.id)}>
                        <button type="button" className="pp-bib__pasta-abrir" onClick={() => abrirPasta(p.id)} aria-label={`Abrir a pasta ${p.nome}`}>
                          <Icon name="pasta" size={20} className="pp-bib__pasta-ic" />
                          <span className="pp-bib__pasta-nome"><b>{p.nome}</b><small>{filtrando && p.paiId ? `em ${nomePasta(p.paiId)} · ` : ''}{contagem(p.id)} {contagem(p.id) === 1 ? 'item' : 'itens'}</small></span>
                        </button>
                        {p.link && <span className="pp-bib__compart" title="Compartilhada por link"><Icon name="link" size={12} /></span>}
                        <Mais itens={menuPasta(p)} rotulo={p.nome} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {arqsVis.length > 0 && (
                <section aria-label="Arquivos">
                  <h2 className="pp-bib__h">Arquivos</h2>
                  <ul className="pp-bib__grade">
                    {arqsVis.map(a => (
                      <li key={a.id} className="pp-bib__card">
                        <div className="pp-bib__card-top">
                          <TipoSelo tipo={a.tipo} />
                          <button type="button" className="pp-bib__card-nome" onClick={() => setVendo(a)} title={a.nome}>{a.nome}</button>
                          {a.link && <span className="pp-bib__compart" title="Compartilhado por link"><Icon name="link" size={12} /></span>}
                          <Mais itens={menuArquivo(a)} rotulo={a.nome} />
                        </div>
                        <button type="button" className="pp-bib__thumb" onClick={() => setVendo(a)} aria-label={`Abrir ${a.nome}`}><Miniatura a={a} /></button>
                        {filtrando && <small className="pp-bib__onde"><Icon name="pasta" size={11} />{nomePasta(a.pastaId)}</small>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <table className="pp-bib__tabela">
              <thead>
                <tr>
                  <th><button type="button" onClick={() => trocarOrdem('nome')}>Nome {setaOrdem('nome')}</button></th>
                  <th className="is-autor">Autor</th>
                  <th><button type="button" onClick={() => trocarOrdem('modificado')}>Modificado {setaOrdem('modificado')}</button></th>
                  <th className="is-tam">Tamanho</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {pastasVis.map(p => (
                  <tr key={p.id} onDoubleClick={() => abrirPasta(p.id)}>
                    <td><div className="pp-bib__lcel"><button type="button" className="pp-bib__lnome" onClick={() => abrirPasta(p.id)}><Icon name="pasta" size={18} className="pp-bib__pasta-ic" /><span className="pp-bib__ltxt">{p.nome}{filtrando && <small>{nomePasta(p.paiId)}</small>}</span></button>{p.link && <span className="pp-bib__compart" title="Compartilhada por link"><Icon name="link" size={12} /></span>}</div></td>
                    <td className="is-autor">{p.autor === EU ? 'Você' : p.autor}</td>
                    <td>{dataFmt(p.modificado)}</td>
                    <td className="is-tam">—</td>
                    <td className="is-acoes"><IconButton variant="plain" icon="compartilhar" label="Compartilhar" onClick={() => setCompartilhando({ kind: 'pasta', item: p })} /><Mais itens={menuPasta(p)} rotulo={p.nome} /></td>
                  </tr>
                ))}
                {arqsVis.map(a => (
                  <tr key={a.id} onDoubleClick={() => setVendo(a)}>
                    <td><div className="pp-bib__lcel"><button type="button" className="pp-bib__lnome" onClick={() => setVendo(a)}><TipoSelo tipo={a.tipo} /><span className="pp-bib__ltxt">{a.nome}{(filtrando || a.tipo === 'link') && <small>{a.tipo === 'link' ? dominio(a.url!) : nomePasta(a.pastaId)}</small>}</span></button>{a.link && <span className="pp-bib__compart" title="Compartilhado por link"><Icon name="link" size={12} /></span>}</div></td>
                    <td className="is-autor">{a.autor === EU ? 'Você' : a.autor}</td>
                    <td>{dataFmt(a.modificado)}</td>
                    <td className="is-tam">{tamanhoFmt(a.tamanho)}</td>
                    <td className="is-acoes"><IconButton variant="plain" icon="compartilhar" label="Compartilhar" onClick={() => setCompartilhando({ kind: 'arquivo', item: a })} /><Mais itens={menuArquivo(a)} rotulo={a.nome} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {vendo && <Visualizar a={vendo} pasta={nomePasta(vendo.pastaId)} onClose={() => setVendo(null)} onBaixar={() => baixar(vendo)}
        onCompartilhar={() => { setCompartilhando({ kind: 'arquivo', item: vendo }); setVendo(null); }} onExcluir={vendo.autor === EU ? () => setExcluindo(vendo) : undefined} />}
      {compartilhando && <Compartilhar alvo={compartilhando} onClose={() => setCompartilhando(null)} onSalvar={l => salvarLink(compartilhando, l)} onCopiar={copiar} />}
      {adicionando && <Adicionar pastas={pastas} atual={atual} onClose={() => setAdicionando(false)} onAdicionar={adicionar} />}
      {criandoPasta && <NovaPasta onClose={() => setCriandoPasta(false)} onCriar={criarPasta} onde={nomePasta(atual)} />}
      {excluindo && (
        <Modal open onClose={() => setExcluindo(null)} title="Excluir do Acervo Digital?" width={460}
          footer={<><Button variant="secondary" size="sm" onClick={() => setExcluindo(null)}>Voltar</Button><Button variant="danger" size="sm" icon="lixeira" onClick={() => excluir(excluindo)}>Excluir</Button></>}>
          <p className="pp-plan__modal-txt">“{excluindo.nome}” sai do Acervo Digital para todos os professores{excluindo.link ? ' e o link de compartilhamento deixa de funcionar' : ''}.</p>
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- peças */
export function TipoSelo({ tipo }: { tipo: TipoArq }) {
  return <span className={`pp-tiposelo pp-tiposelo--${tipo}`} title={TIPOS[tipo].rotulo} aria-label={TIPOS[tipo].rotulo}>{tipo === 'link' ? <Icon name="link" size={11} /> : TIPOS[tipo].sigla}</span>;
}

type MenuItem = { icon: Parameters<typeof Icon>[0]['name']; label: string; on: () => void; perigo?: boolean };
function Mais({ itens, rotulo }: { itens: MenuItem[]; rotulo: string }) {
  const [aberto, setAberto] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [box], []);
  useClickOutside(refs, () => setAberto(false), aberto);
  return (
    <div className="pp-bib__mais" ref={box} onKeyDown={e => { if (e.key === 'Escape') setAberto(false); }}>
      <IconButton variant="plain" icon="dots" label={`Mais ações: ${rotulo}`} onClick={e => { e.stopPropagation(); setAberto(o => !o); }} />
      {aberto && (
        <div className="pp-menu pp-bib__menu" role="menu">
          {itens.map(i => (
            <button key={i.label} type="button" role="menuitem" className={i.perigo ? 'is-perigo' : ''} onClick={() => { setAberto(false); i.on(); }}>
              <Icon name={i.icon} size={14} />{i.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Miniatura desenhada por tipo (protótipo: não há arquivo real, exceto imagens enviadas nesta sessão). */
export function Miniatura({ a, grande }: { a: Arquivo; grande?: boolean }) {
  const s = a.seed;
  if (a.tipo === 'img') {
    if (a.src) return <img className="pp-mini pp-mini--foto" src={a.src} alt="" />;
    const pal = [['#cfe8f6', '#f7c873', '#8cc63f', '#4e8f2f'], ['#fde3c8', '#f29f58', '#e2a3c7', '#9a5ba8'], ['#e4f0d8', '#ffd84d', '#6fbfa8', '#2f7f6d'], ['#dfe6fb', '#ffcf5c', '#7aa3e8', '#3d5fb3']][s % 4];
    return (
      <svg className="pp-mini pp-mini--img" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="160" height="110" fill={pal[0]} />
        <circle cx={40 + (s % 5) * 18} cy="30" r="13" fill={pal[1]} />
        <path d={`M0 ${78 - (s % 3) * 6} Q40 ${50 + (s % 4) * 5} 80 72 T160 ${62 + (s % 5) * 3} V110 H0Z`} fill={pal[2]} />
        <path d="M0 92 Q50 74 100 90 T160 86 V110 H0Z" fill={pal[3]} />
      </svg>
    );
  }
  if (a.tipo === 'link') {
    const dom = dominio(a.url ?? '');
    const cores = ['#2f7f6d', '#3d5fb3', '#c2410c', '#7c3aed', '#0e7490'];
    return (
      <div className="pp-mini pp-mini--link">
        <span className="pp-mini__fav" style={{ background: cores[s % cores.length] }}>{dom.replace(/^pt\./, '').charAt(0).toUpperCase()}</span>
        <b>{a.nome}</b>
        <small>{dom}</small>
        {grande && <a className="pp-btn pp-btn--secondary pp-btn--sm" href={a.url} target="_blank" rel="noopener noreferrer"><Icon name="abrir-fora" size={13} />Abrir o site</a>}
      </div>
    );
  }
  if (a.tipo === 'xls') {
    return (
      <div className="pp-mini pp-mini--pagina pp-mini--xls" aria-hidden>
        <div className="pp-mini__grid">
          {Array.from({ length: 48 }, (_, i) => <i key={i} className={i < 6 ? 'is-cab' : (i * 7 + s) % 11 === 0 ? 'is-cor' : (i % 6 === 0 ? 'is-col' : '')} />)}
        </div>
      </div>
    );
  }
  if (a.tipo === 'ppt') {
    return (
      <div className="pp-mini pp-mini--slide" aria-hidden>
        <div className="pp-mini__sl">
          <b /><i /><i /><i className="is-curta" />
          <span className="pp-mini__fig" style={{ background: ['#f6b26b', '#9fc5e8', '#b6d7a8'][s % 3] }} />
        </div>
      </div>
    );
  }
  // doc e pdf: página com título e linhas
  return (
    <div className={`pp-mini pp-mini--pagina pp-mini--${a.tipo}`} aria-hidden>
      <div className="pp-mini__folha">
        <b /><i className="is-sub" />
        {Array.from({ length: 9 }, (_, i) => <i key={i} className={(i + s) % 4 === 3 ? 'is-curta' : ''} />)}
      </div>
    </div>
  );
}

function Visualizar({ a, pasta, onClose, onBaixar, onCompartilhar, onExcluir }: { a: Arquivo; pasta: string; onClose: () => void; onBaixar: () => void; onCompartilhar: () => void; onExcluir?: () => void }) {
  return (
    <Modal open onClose={onClose} title={a.nome} subtitle={`${TIPOS[a.tipo].rotulo} · ${pasta}`} width={760} bodyClass="pp-bib__ver"
      footer={<>
        {onExcluir && <Button variant="ghost" size="sm" icon="lixeira" onClick={onExcluir}>Excluir</Button>}
        <span style={{ flex: 1 }} />
        <Button variant="secondary" size="sm" icon="compartilhar" onClick={onCompartilhar}>Compartilhar</Button>
        <Button size="sm" icon={a.tipo === 'link' ? 'abrir-fora' : 'baixar'} onClick={onBaixar}>{a.tipo === 'link' ? 'Abrir o site' : 'Baixar'}</Button>
      </>}>
      <div className="pp-bib__ver-prev"><Miniatura a={a} grande /></div>
      <dl className="pp-bib__ver-dados">
        <div><dt>Autor</dt><dd>{a.autor === EU ? `${a.autor} (você)` : a.autor}</dd></div>
        <div><dt>Modificado</dt><dd>{dataFmt(a.modificado)}</dd></div>
        {a.tipo === 'link' ? <div><dt>Endereço</dt><dd className="is-url">{a.url}</dd></div> : <div><dt>Tamanho</dt><dd>{tamanhoFmt(a.tamanho)}</dd></div>}
        <div><dt>Compartilhamento</dt><dd>{a.link ? (a.link.acesso === 'publico' ? 'Qualquer pessoa com o link' : a.link.acesso === 'rede' ? 'Alunos pelo Portal do Aluno' : `${a.link.pessoas.length} ${a.link.pessoas.length === 1 ? 'pessoa' : 'pessoas'} com acesso`) : 'Só no Acervo Digital'}</dd></div>
      </dl>
    </Modal>
  );
}

const TAMANHO_MAX = 5 * 1024 * 1024; // limite por arquivo enviado
const ACESSOS: { value: Acesso; label: string }[] = [{ value: 'restrito', label: 'Restrito' }, { value: 'rede', label: 'Portal do Aluno' }, { value: 'publico', label: 'Qualquer pessoa' }];
const iniciais = (n: string) => n.replace(/^Prof(\.ª|\.)?\s+/, '').split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();

function Compartilhar({ alvo, onClose, onSalvar, onCopiar }: { alvo: Alvo; onClose: () => void; onSalvar: (l: Compartilhamento | undefined) => void; onCopiar: (u: string) => void }) {
  const link = alvo.item.link;
  const dono = usuarioPorNome(alvo.item.autor);
  const [acesso, setAcesso] = useState<Acesso>(link?.acesso ?? 'restrito');
  const [pessoas, setPessoas] = useState<string[]>(link?.pessoas ?? []);
  const [busca, setBusca] = useState('');
  const [ativo, setAtivo] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const q = busca.trim().toLowerCase();
  const sugestoes = q ? USUARIOS.filter(u => u.id !== dono?.id && !pessoas.includes(u.id) && (u.nome.toLowerCase().includes(q) || u.email.includes(q))).slice(0, 6) : [];
  const incluir = (u: Usuario) => { setPessoas(p => [...p, u.id]); setBusca(''); setAtivo(0); campo.current?.focus(); };
  const mudou = !link || acesso !== link.acesso || pessoas.join() !== link.pessoas.join();
  const semNinguem = acesso === 'restrito' && pessoas.length === 0;
  const criar = () => { const l = novoLink(acesso, pessoas); onSalvar(l); onCopiar(l.url); };
  const lista = [...(dono ? [dono] : []), ...pessoas.map(id => USUARIOS.find(u => u.id === id)!).filter(Boolean)];
  return (
    <Modal open onClose={onClose} title={`Compartilhar ${alvo.kind === 'pasta' ? 'a pasta' : ''} “${alvo.item.nome}”`} width={560}
      footer={link ? <>
        <Button variant="ghost" size="sm" onClick={() => onSalvar(undefined)}>Desativar link</Button>
        <span style={{ flex: 1 }} />
        <Button variant="secondary" size="sm" onClick={onClose}>Fechar</Button>
        <Button size="sm" icon="salvar" disabled={!mudou || semNinguem} onClick={() => onSalvar({ ...link, acesso, pessoas })}>Salvar alterações</Button>
      </> : <>
        <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
        <Button size="sm" icon="link" disabled={semNinguem} onClick={criar}>Criar e copiar link</Button>
      </>}>
      <div className="pp-bib__share">
        {link && (
          <div className="pp-bib__share-link">
            <Icon name="link" size={14} />
            <input readOnly value={link.url} aria-label="Link de compartilhamento" onFocus={e => e.currentTarget.select()} />
            <Button variant="secondary" size="sm" icon="replicar" onClick={() => onCopiar(link.url)}>Copiar</Button>
          </div>
        )}
        <div className="pp-bib__pessoas-busca">
          <div className="pp-search">
            <input ref={campo} className="pp-search__input" placeholder="Adicionar pessoas: nome ou e-mail" aria-label="Adicionar pessoas por nome ou e-mail"
              role="combobox" aria-expanded={sugestoes.length > 0} aria-autocomplete="list" value={busca}
              onChange={e => { setBusca(e.target.value); setAtivo(0); }}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo(i => Math.min(sugestoes.length - 1, i + 1)); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(i => Math.max(0, i - 1)); }
                else if (e.key === 'Enter' && sugestoes[ativo]) { e.preventDefault(); incluir(sugestoes[ativo]); }
                else if (e.key === 'Escape' && busca) { e.stopPropagation(); setBusca(''); }
              }} />
            <Icon name="search" size={14} className="pp-search__icon" />
          </div>
          {q && (
            <ul className="pp-menu pp-bib__sugestoes" role="listbox" aria-label="Usuários encontrados">
              {sugestoes.length === 0 && <li className="pp-bib__sug-vazio">Nenhum usuário encontrado.</li>}
              {sugestoes.map((u, i) => (
                <li key={u.id} role="option" aria-selected={i === ativo}>
                  <button type="button" className={i === ativo ? 'is-ativo' : ''} onMouseEnter={() => setAtivo(i)} onMouseDown={e => e.preventDefault()} onClick={() => incluir(u)}>
                    <span className="pp-bib__avatar" aria-hidden>{iniciais(u.nome)}</span>
                    <span className="pp-bib__pessoa-txt"><b>{u.nome}</b><small>{u.email} · {u.papel}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <section className="pp-bib__pessoas" aria-label="Pessoas com acesso">
          <h3 className="pp-bib__campo-tit">Pessoas com acesso</h3>
          <ul>
            {lista.map(u => (
              <li key={u.id}>
                <span className="pp-bib__avatar" aria-hidden>{iniciais(u.nome)}</span>
                <span className="pp-bib__pessoa-txt"><b>{u.nome}{u.nome === EU ? ' (você)' : ''}</b><small>{u.email}</small></span>
                {u.id === dono?.id ? <small className="pp-bib__pessoa-dono">Quem enviou</small>
                  : <IconButton variant="plain" icon="plus" label={`Remover ${u.nome}`} className="pp-bib__tirar" onClick={() => setPessoas(p => p.filter(x => x !== u.id))} />}
              </li>
            ))}
          </ul>
          {pessoas.length === 0 && <p className="pp-note">Ninguém adicionado ainda. Busque acima pelo nome ou e-mail.</p>}
        </section>
        <section className="pp-bib__acesso" aria-label="Quem pode abrir o link">
          <h3 className="pp-bib__campo-tit">Quem pode abrir o link</h3>
          <Segmented label="Quem pode abrir o link" value={acesso} onChange={setAcesso} options={ACESSOS} />
          <p className="pp-note">{acesso === 'publico' ? 'Qualquer pessoa com o link vê e baixa, inclusive alunos e famílias.' : acesso === 'rede' ? 'Os alunos abrem o link no Portal do Aluno, entrando com a própria conta.' : semNinguem ? 'Adicione ao menos uma pessoa para criar o link.' : 'Só as pessoas da lista abrem o link, entrando com a própria conta.'}{alvo.kind === 'pasta' ? ' O link vale para tudo o que estiver na pasta.' : ''}</p>
        </section>
      </div>
    </Modal>
  );
}
function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return <div className="pp-bib__campo"><span>{rotulo}</span>{children}</div>;
}

function Adicionar({ pastas, atual, onClose, onAdicionar }: { pastas: Pasta[]; atual: string | null; onClose: () => void; onAdicionar: (a: Arquivo[]) => void }) {
  const [modo, setModo] = useState<'arquivo' | 'link'>('arquivo');
  const [destino, setDestino] = useState<string>(atual ?? 'raiz');
  const [arqs, setArqs] = useState<File[]>([]);
  const [recusados, setRecusados] = useState<string[]>([]);
  const [grandes, setGrandes] = useState<string[]>([]);
  const [sobre, setSobre] = useState(false);
  const [url, setUrl] = useState('');
  const [titulo, setTitulo] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const receber = (fs: FileList | null) => {
    if (!fs) return;
    const lista = [...fs];
    setArqs(a => [...a, ...lista.filter(f => tipoDoArquivo(f) && f.size <= TAMANHO_MAX)]);
    setRecusados(lista.filter(f => !tipoDoArquivo(f)).map(f => f.name));
    setGrandes(lista.filter(f => tipoDoArquivo(f) && f.size > TAMANHO_MAX).map(f => `${f.name} (${tamanhoFmt(f.size)})`));
  };
  const soltar = (e: DragEvent) => { e.preventDefault(); setSobre(false); receber(e.dataTransfer.files); };
  const urlOk = (() => { try { const u = new URL(url.trim().match(/^https?:\/\//) ? url.trim() : `https://${url.trim()}`); return u.hostname.includes('.') ? u.href : null; } catch { return null; } })();
  const pastaId = destino === 'raiz' ? null : destino;
  const hoje = toISO(TODAY);
  const confirmar = () => {
    if (modo === 'link') {
      if (!urlOk) return;
      onAdicionar([{ id: `a${Date.now()}`, nome: titulo.trim() || dominio(urlOk), tipo: 'link', pastaId, autor: EU, modificado: hoje, url: urlOk, seed: Date.now() % 97 }]);
    } else {
      onAdicionar(arqs.map((f, i) => {
        const tipo = tipoDoArquivo(f)!;
        return { id: `a${Date.now()}-${i}`, nome: f.name, tipo, pastaId, autor: EU, modificado: hoje, tamanho: f.size, arquivo: f, src: tipo === 'img' ? URL.createObjectURL(f) : undefined, seed: (Date.now() + i) % 97 };
      }));
    }
  };
  const caminho = (p: Pasta): string => (p.paiId ? `${caminho(pastas.find(x => x.id === p.paiId)!)} › ${p.nome}` : p.nome);
  return (
    <Modal open onClose={onClose} title="Adicionar ao Acervo Digital" width={560}
      footer={<>
        <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
        <Button size="sm" icon="plus" disabled={modo === 'link' ? !urlOk : arqs.length === 0} onClick={confirmar}>
          {modo === 'link' ? 'Adicionar link' : arqs.length > 1 ? `Adicionar ${arqs.length} arquivos` : 'Adicionar arquivo'}
        </Button>
      </>}>
      <div className="pp-bib__add">
        <Segmented label="O que adicionar" value={modo} onChange={setModo} options={[{ value: 'arquivo', label: 'Arquivo ou imagem' }, { value: 'link', label: 'Link de site' }]} />
        {modo === 'arquivo' ? (
          <>
            <label className={`pp-bib__drop ${sobre ? 'is-sobre' : ''}`} onDragOver={e => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={soltar}>
              <input ref={input} type="file" multiple accept={ACEITOS} hidden onChange={e => { receber(e.target.files); e.target.value = ''; }} />
              <Icon name="enviar" size={22} />
              <b>Arraste os arquivos aqui ou <u>escolha no computador</u></b>
              <small>Documentos (DOC, DOCX), apresentações (PPT, PPTX), planilhas (XLS, XLSX), PDF e imagens (JPG, PNG)</small>
              <small className="pp-bib__drop-max">Tamanho máximo: <b>5 MB</b> por arquivo</small>
            </label>
            {recusados.length > 0 && <p className="pp-bib__erro">Formato não aceito: {recusados.join(', ')}.</p>}
            {grandes.length > 0 && <p className="pp-bib__erro">Acima de 5 MB: {grandes.join(', ')}.</p>}
            {arqs.length > 0 && (
              <ul className="pp-bib__fila">
                {arqs.map((f, i) => (
                  <li key={i}>
                    <TipoSelo tipo={tipoDoArquivo(f)!} /><span className="pp-bib__fnome">{f.name}</span><small>{tamanhoFmt(f.size)}</small>
                    <IconButton variant="plain" icon="plus" label={`Remover ${f.name}`} className="pp-bib__tirar" onClick={() => setArqs(a => a.filter((_, j) => j !== i))} />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <TextField label="Endereço do site" placeholder="https://..." value={url} onChange={setUrl} hint={url && !urlOk ? 'Confira o endereço: ele precisa ter um domínio, como novaescola.org.br.' : undefined} />
            <TextField label="Título (opcional)" placeholder={urlOk ? dominio(urlOk) : 'Como o link vai aparecer no Acervo Digital'} value={titulo} onChange={setTitulo} />
          </>
        )}
        <Campo rotulo="Salvar em">
          <Select up label="Pasta de destino" placeholder="Pasta" width={320} value={destino} onChange={setDestino}
            options={[{ value: 'raiz', label: 'Acervo Digital (início)' }, ...pastas.map(p => ({ value: p.id, label: caminho(p) })).sort((x, y) => x.label.localeCompare(y.label, 'pt-BR'))]} />
        </Campo>
      </div>
    </Modal>
  );
}

function NovaPasta({ onClose, onCriar, onde }: { onClose: () => void; onCriar: (nome: string) => void; onde: string }) {
  const [nome, setNome] = useState('');
  return (
    <Modal open onClose={onClose} title="Nova pasta" subtitle={`Dentro de: ${onde}`} width={440}
      footer={<><Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button><Button size="sm" icon="pasta-nova" disabled={!nome.trim()} onClick={() => onCriar(nome.trim())}>Criar pasta</Button></>}>
      <TextField label="Nome da pasta" placeholder="Ex.: Ciências – 5º ano" value={nome} onChange={setNome} />
    </Modal>
  );
}
