import { useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@portal/components/Icon';
import { Button, IconButton, RadioGroup, SearchField, Segmented, Select, Switch, TextField } from '@portal/components/controls';
import { LessonCard, LessonSummaryCard, StatusRow } from '@portal/components/LessonCard';
import { iconData, type IconName } from '@portal/lib/icons';
import { addDays, gerarAulas, startOfWeek, statusDaAula, TODAY, type Aula } from '@portal/lib/agenda';
import { AgendaBar, YearView } from '@portal/pages/AgendaPage';
import { BibliotecaPage, Miniatura, TipoSelo } from '@portal/pages/BibliotecaPage';
import { InicioPage } from '@portal/pages/InicioPage';
import { ARQUIVOS_INICIAIS, TIPOS, type TipoArq } from '@portal/lib/biblioteca';
import { ArvorePlano, MatrizPainel, StatusValidacao } from '@portal/pages/PlanejamentosPage';
import { PageTabs, type Aba } from '@portal/components/layout';
import { ContextoModal, ContextoPagina, type Contexto } from '@portal/components/contexto';
import { cadeia, matrizDa, ordenar, subarvore } from '@portal/lib/planejamento';
import { useToast } from '@portal/components/overlays';
import { CampoNota } from '@portal/components/CampoNota';
import { FaltasBtn, FiltroAlunos, FiltroSituacao, Legenda, LegendaConceitos, LegendaDescritiva, MediaChip, Situacao, type Filtro } from '@portal/pages/NotasPage';
import { EditorRico } from '@portal/components/Descritiva';
import { DiagChip } from '@portal/pages/AntropometriaPage';
import { DIAGNOSTICOS } from '@portal/lib/antropometria';
import { CampoConceito, Pilula } from '@portal/components/CampoConceito';
import { SITUACOES, type Situacao as Sit } from '@portal/data/mock';
import { CONCEITO_INFANTIL, NUMERICA } from '@portal/lib/notas';
import { alunosDaTurma } from '@portal/data/mock';
import logoVert from '@portal/assets/logo-portal-vert.svg';
import logoSimbolo from '@portal/assets/logo-portal-simbolo.svg';
import logoCenti from '@portal/assets/logo-centi.svg';
import logoHor from '@portal/assets/logo-portal-hor.svg';
import fundoLogin from '@portal/assets/login/login-fundo.jpg';
import { RelatorioPage } from '@portal/pages/RelatorioPage';
import { AlterarSenhaPage, MeusDadosPage, NotificacoesPage, TutoriaisPage } from '@portal/pages/ContaPages';
import { NotificacoesProvider } from '@portal/lib/notificacoes';
import { EscolhaPerfil } from '@portal/components/EscolhaPerfil';
import { RELATORIOS } from '@portal/lib/relatorios';

export const SECOES: [string, string][] = [
  ['marca', 'Marca'], ['cores', 'Cores'], ['tipografia', 'Tipografia'], ['medidas', 'Raios e espaços'], ['icones', 'Ícones'],
  ['campos', 'Campos de texto'], ['selects', 'Selects'], ['botoes', 'Botões'], ['menu', 'Menu lateral'], ['abas', 'Abas e contexto'], ['inicio', 'Início'], ['aula', 'Card de aula'], ['visoes', 'Visões da agenda'], ['planejamentos', 'Planejamentos'], ['notas', 'Notas e conceitos'], ['antropometria', 'Antropometria'], ['relatorios', 'Relatórios'], ['biblioteca', 'Acervo Digital'], ['conta', 'Conta'], ['login', 'Login'], ['feedback', 'Controles e feedback'],
];

const CORES: { grupo: string; nota?: string; itens: [string, string, string][] }[] = [
  { grupo: 'Marca · oliva / lima', nota: 'Cor primária: brand-600 (#9dbb1d). Usada em ícones, chevrons e realces.', itens: [
    ['--pp-brand-900', '#5d6725', 'Logo (escuro)'], ['--pp-brand-700', '#8ba81d', 'Texto do menu ativo'], ['--pp-brand-600', '#9dbb1d', 'Primária · ícones'],
    ['--pp-brand-500', '#a1c518', 'Botão sólido · aula futura'], ['--pp-brand-400', '#bbe851', 'Filete de destaque'], ['--pp-brand-300', '#cce851', 'Apoio'],
    ['--pp-brand-200', '#c2e558', 'Borda em foco'], ['--pp-brand-100', '#efffd3', 'Fundo do menu ativo'], ['--pp-brand-75', '#f5ffd3', 'Botão-ícone suave'], ['--pp-brand-50', '#f7fdf1', 'Fundo do conteúdo'],
  ] },
  { grupo: 'Verdes de apoio', nota: 'Paleta da artboard Guidelines. Reservada para gráficos, selos e estados de sucesso.', itens: [
    ['--pp-green-700', '#60a81d', ''], ['--pp-green-600', '#7cbb1d', ''], ['--pp-green-500', '#58bb44', ''], ['--pp-green-450', '#78d23d', ''],
    ['--pp-green-400', '#8be851', ''], ['--pp-green-350', '#9be931', ''], ['--pp-green-300', '#c1ff1c', ''], ['--pp-green-100', '#dfffd3', ''],
  ] },
  { grupo: 'Neutros', itens: [
    ['--pp-neutral-900', '#3f4138', 'Texto principal'], ['--pp-neutral-700', '#76796b', 'Texto do menu'], ['--pp-neutral-600', '#747474', 'Texto secundário'],
    ['--pp-neutral-500', '#929487', 'Placeholder da busca'], ['--pp-neutral-450', '#9b9e90', 'Ícone neutro'], ['--pp-neutral-300', '#d0d2c3', ''],
    ['--pp-neutral-250', '#d5d6d2', 'Borda de campo'], ['--pp-neutral-200', '#e2e5db', 'Divisor / painel'], ['--pp-neutral-150', '#edf0e8', 'Aula realizada'], ['--pp-neutral-100', '#f6f6f6', 'Filtro · fim de semana'],
  ] },
  { grupo: 'Submenu (fenda)', nota: 'Propostos para o submenu aberto. Não existem no Figma.', itens: [
    ['--pp-nav-slot', '#eef7dc', 'Fundo da fenda'], ['--pp-nav-slot-hover', '#e4f1c8', 'Subitem · hover'], ['--pp-nav-slot-active', '#d9eab0', 'Subitem ativo'], ['--pp-nav-slot-line', '#cfe39c', 'Linha vertical do submenu'],
  ] },
  { grupo: 'Semânticas', itens: [
    ['--pp-success', '#5ed200', 'Concluído'], ['--pp-danger', '#fb2f2f', 'Pendente'], ['--pp-reject', '#8e44d6', 'Plano rejeitado'], ['--pp-reject-text', '#5b2a91', 'Texto rejeitado'], ['--pp-reject-border', '#c9a8ee', 'Borda rejeitado'], ['--pp-reject-bg', '#f5eefd', 'Fundo rejeitado'], ['--pp-now', '#32c0a3', 'Aula agora'], ['--pp-now-text', '#95ffe9', 'Texto sobre "agora"'], ['--pp-now-accent', '#d2ff12', 'Marcador sobre "agora"'],
  ] },
];

const TIPO: [string, string, number, number, string][] = [
  ['Número do dia', '20', 20, 700, '14'],
  ['Título da página', '16', 16, 700, 'Agenda'],
  ['Menu / campo', '14', 14, 700, 'Planejamentos'],
  ['Corpo pequeno', '12', 12, 400, 'Suas aulas, presença e conteúdos.'],
  ['Cabeçalho do calendário', '12', 12, 600, 'SEGUNDA'],
  ['Título do card', '12', 12, 700, 'Matemática'],
  ['Rótulo de status', '11', 11, 400, 'Plano:'],
  ['Meta', '10', 10, 400, '2ª Aula | 07:50 · 5º ANO C'],
  ['Legal', '9', 9, 400, '2026 © Centi Soluções.'],
];

function Section({ id, title, children, intro }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="pp-ds__section">
      <h2>{title}</h2>
      {intro && <p className="pp-ds__intro">{intro}</p>}
      {children}
    </section>
  );
}
const Derived = () => <span className="pp-ds__derived" title="Não existe no Figma. Proposto para completar o componente.">derivado</span>;
const Spec = ({ children }: { children: ReactNode }) => <p className="pp-ds__spec">{children}</p>;

export function DesignSystemPage() {
  const toast = useToast();
  const [sel, setSel] = useState<string | undefined>('5c');
  const [txt, setTxt] = useState('');
  const [escolaDemo, setEscolaDemo] = useState<string | undefined>('ml');
  const [descDemo, setDescDemo] = useState('<p>Ana compreende o valor posicional dos números até a unidade de milhar.</p><ul><li><b>Avançou</b> no cálculo mental.</li><li>Precisa de apoio na subtração com reagrupamento.</li></ul>');
  const [filtro, setFiltro] = useState('');
  const [sw, setSw] = useState(true);
  const [seg, setSeg] = useState<'p' | 'f'>('p');
  const [radio, setRadio] = useState<'sel' | 'tudo'>('sel');
  const [pressed, setPressed] = useState<'a' | 'b'>('b');
  const [espAberto, setEspAberto] = useState(true);
  const [relAtivo, setRelAtivo] = useState('rel-diario');
  const [subAberto, setSubAberto] = useState(true);
  const [subAtivo, setSubAtivo] = useState('notas');
  const [ano, setAno] = useState(TODAY.getFullYear());
  const matrizDemo = useMemo(() => matrizDa('ml', '5c', 'mat').matriz!, []);
  const [topicosDemo, setTopicosDemo] = useState<string[]>(() => cadeia(matrizDemo, 'b5-3-1-EF05MA14'));
  const [recolhidosDemo, setRecolhidosDemo] = useState<Set<string>>(new Set());
  const [notasDemo, setNotasDemo] = useState<(number | null)[][]>([[85, 90, null], [45, 55, 60], [100, null, null]]);
  const [filtroDemo, setFiltroDemo] = useState<Filtro[]>([]);
  const [sitDemo, setSitDemo] = useState<Sit[]>([]);
  const [concDemo, setConcDemo] = useState<(number | null)[]>([1, 2, null]);
  const avsDemo = NUMERICA.avaliacoes;
  const alunosDemo = alunosDaTurma('5c');
  const aulaFake = (plano: Aula['plano']) => ({ id: 'x', data: '2026-11-24', ordem: 1, plano } as Aula);
  const [abasDemo, setAbasDemo] = useState<Aba[]>([
    { id: 'a1', rota: 'agenda', n: 1 }, { id: 'p1', rota: 'planejamentos', n: 1 }, { id: 'p2', rota: 'planejamentos', n: 2 },
    { id: 'n1', rota: 'notas', n: 1 }, { id: 'r1', rota: 'relatorios', n: 1 }, { id: 'x1', rota: 'biblioteca', n: 1 },
  ]);
  const [abaAtiva, setAbaAtiva] = useState('p2');
  const fecharDemo = (id: string) => { const i = abasDemo.findIndex(a => a.id === id); const r = abasDemo.filter(a => a.id !== id); setAbasDemo(r); if (abaAtiva === id) setAbaAtiva(r[i]?.id ?? r[i - 1]?.id ?? 'inicio'); };
  const [ctxDemo, setCtxDemo] = useState<Contexto>({ ano: '2026', unidadeId: 'ml', turmaId: '5c', disciplinaId: 'mat', periodoId: 'b4' });
  const [ctxAberto, setCtxAberto] = useState(false);
  const aulasAno = useMemo(() => gerarAulas(new Date(ano, 0, 1), new Date(ano, 11, 31)), [ano]);
  const pendAno = useMemo(() => aulasAno.reduce((n, a) => n + statusDaAula(a).pendencias, 0), [aulasAno]);
  const s = startOfWeek(TODAY);
  const exemplos = gerarAulas(addDays(s, 1), addDays(s, 4));
  const pick = (dia: number, hora: string) => exemplos.find(a => new Date(a.data + 'T00:00').getDay() === dia && a.inicio === hora && a.turmaId === '5c')!;
  const cards: [string, Aula][] = [['Realizada', pick(2, '07:50')], ['Realizada com pendências', pick(2, '07:00')], ['Agora', pick(4, '07:00')], ['Futura', pick(4, '07:50')]];
  const open = (_: Aula, aba?: string) => toast(`Abriria o painel da aula${aba ? ` na aba “${aba}”` : ''}.`, 'info');

  return (
    <div className="pp-ds">
      <header className="pp-ds__hero">
        <h1>Design System</h1>
        <p>Tokens e componentes do Portal da Educação, extraídos das artboards <b>Guidelines</b> e <b>Agenda1</b> do arquivo Portal Prof.fig. Os componentes desta página são os mesmos usados no Portal. Itens com o selo <Derived /> foram propostos para completar estados que ainda não existem no Figma.</p>
      </header>

      <Section id="marca" title="Marca">
        <div className="pp-ds__brand">
          <figure><div className="pp-ds__brand-box"><img src={logoHor} alt="Portal da Educação, versão horizontal" style={{ height: 30 }} /></div><figcaption><b>Logo horizontal</b><small>Menu lateral aberto · altura 30px · login · largura 240px</small></figcaption></figure>
          <figure><div className="pp-ds__brand-box"><img src={logoVert} alt="Portal da Educação, versão vertical" style={{ height: 72 }} /></div><figcaption><b>Logo vertical</b><small>Espaços quadrados ou estreitos · materiais impressos</small></figcaption></figure>
          <figure><div className="pp-ds__brand-box"><img src={logoSimbolo} alt="Portal da Educação, símbolo" style={{ height: 30 }} /></div><figcaption><b>Símbolo</b><small>Menu lateral recolhido · altura 30px · favicon</small></figcaption></figure>
          <figure><div className="pp-ds__brand-box"><img src={logoCenti} alt="Centi" style={{ height: 16 }} /></div><figcaption><b>Assinatura Centi</b><small>Rodapé (rola com a página) · altura 16px</small></figcaption></figure>
        </div>
      </Section>

      <Section id="cores" title="Cores">
        {CORES.map(g => (
          <div key={g.grupo} className="pp-ds__group">
            <h3>{g.grupo}</h3>
            {g.nota && <Spec>{g.nota}</Spec>}
            <div className="pp-ds__swatches">
              {g.itens.map(([tk, hex, uso]) => (
                <button type="button" key={tk} className="pp-swatch" onClick={() => { navigator.clipboard?.writeText(`var(${tk})`); toast(`Copiado: var(${tk})`, 'info'); }} title="Clique para copiar o token">
                  <span className="pp-swatch__chip" style={{ background: hex }} />
                  <b>{hex}</b>
                  <code>{tk}</code>
                  {uso && <small>{uso}</small>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section id="tipografia" title="Tipografia" intro="Família única: Open Sans (400, 600, 700). Altura de linha 100% nos rótulos de interface; 1.4 em textos corridos.">
        <table className="pp-ds__type">
          <tbody>
            {TIPO.map(([nome, tam, px, w, ex]) => (
              <tr key={nome}><td>{nome}</td><td><code>{tam}px · {w}</code></td><td style={{ fontSize: px, fontWeight: w }}>{ex}</td></tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="medidas" title="Raios, espaços e alturas">
        <div className="pp-ds__row">
          {[['xs', 4, 'Selects, botões-ícone, linhas de status'], ['sm', 6, 'Campos, card de aula'], ['md', 8, 'Item de menu'], ['lg', 10, 'Painéis']].map(([k, r, uso]) => (
            <div key={k as string} className="pp-ds__radius"><span style={{ borderRadius: r as number }} /><b>--pp-radius-{k} · {r}px</b><small>{uso}</small></div>
          ))}
        </div>
        <Spec>Espaçamento em base 4 (<code>--pp-space-1…8</code> = 4, 8, 12, 16, 20, 24, 32). Alturas: controles 34px, campos 40px, item de menu 38px, barra do topo 54px, menu lateral 220px (60px recolhido). Medidas compactas para caber bem em 1280×720, resolução de boa parte dos professores. <b>Moldura das telas</b> (<code>--pp-page-gap</code> = 15px): mesma distância do topo até o título, do título até o container, nas laterais e na base.</Spec>
      </Section>

      <Section id="icones" title="Ícones" intro="Vetores originais do Figma, monocromáticos (herdam a cor do texto). Tamanho base 14–16px.">
        <div className="pp-ds__icons">
          {(Object.keys(iconData) as IconName[]).map(n => (
            <div key={n} className="pp-ds__icon"><Icon name={n} size={18} /><code>{n}</code></div>
          ))}
        </div>
      </Section>

      <Section id="campos" title="Campos de texto">
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__demo" style={{ width: 250 }}>
            <TextField label="Título do Campo" value={txt} onChange={setTxt} />
            <Spec>Altura 40 · raio 6 · borda <code>#c5c7c0</code>. Em foco: borda <code>brand-200</code> + anel externo de 3px <code>#f5ffd5</code>. Placeholder em cinza claro <code>#bababa</code>. Clique para ver o foco.</Spec>
          </div>
          <div className="pp-ds__demo" style={{ width: 250 }}>
            <TextField label="Desabilitado" value="Somente leitura" onChange={() => {}} disabled />
            <Spec>Desabilitado <Derived /></Spec>
          </div>
          <div className="pp-ds__demo" style={{ width: 229 }}>
            <SearchField value={filtro} onChange={setFiltro} />
            <Spec>Campo de filtro: fundo <code>neutral-100</code>, raio 6, ícone de busca. Ao digitar, o ícone vira “limpar”.</Spec>
          </div>
        </div>
      </Section>

      <Section id="selects" title="Selects">
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__demo">
            <Select label="Turma" accent icon="ctx-turma" placeholder="Selecione Turma..." width={203} value={sel} onChange={setSel}
              options={[{ value: '5c', label: '5º ANO C - Matutino' }, { value: '5a', label: '5º ANO A - Matutino' }, { value: '8a', label: '8º ANO A - Vespertino' }]} />
            <Spec>Contexto (com filete lima de 3px e ícone). Teclado: ↓ abre, ↑↓ navega, Enter escolhe, Esc fecha. Posição: abre para baixo; se a lista não couber até o rodapé da área visível (página, modal ou drawer) e houver mais espaço acima, abre para cima sozinha, parando a 15px do topo da área.</Spec>
          </div>
          <div className="pp-ds__demo">
            <Select label="Disciplina" placeholder="Selecione a Disciplina..." width={200} value={undefined} onChange={() => {}} options={[{ value: 'mat', label: 'Matemática' }, { value: 'cie', label: 'Ciências' }]} />
            <Spec>Simples, com placeholder (<code>#747474</code>).</Spec>
          </div>
          <div className="pp-ds__demo">
            <Select label="Turma" accent icon="ctx-turma" placeholder="Selecione Turma..." width={203} value={undefined} onChange={() => {}} options={[]} disabled />
            <Spec>Desabilitado até escolher o nível anterior <Derived /></Spec>
          </div>
        </div>
      </Section>

      <Section id="botoes" title="Botões">
        <h3>Botões-ícone (Figma)</h3>
        <div className="pp-ds__row">
          <div className="pp-ds__demo pp-ds__demo--center"><IconButton variant="solid" icon="swap" label="Trocar turma" /><Spec>Sólido 34px</Spec></div>
          <div className="pp-ds__demo pp-ds__demo--center"><IconButton variant="soft" shape="round" icon="bell" label="Notificações" badge /><Spec>Suave redondo + aviso</Spec></div>
          <div className="pp-ds__demo pp-ds__demo--center"><IconButton variant="soft" shape="round" icon="dots" label="Mais" /><Spec>Mais opções</Spec></div>
          <div className="pp-ds__demo pp-ds__demo--center">
            <div className="pp-toggle-pair">
              <IconButton variant="toggle" icon="home" label="Uma escola" pressed={pressed === 'a'} disabled={pressed === 'a'} onClick={() => setPressed('a')} className="pp-toggle-pair__a" />
              <IconButton variant="toggle" icon="home-user" label="Várias escolas" pressed={pressed === 'b'} disabled={pressed === 'b'} onClick={() => setPressed('b')} className="pp-toggle-pair__b" />
            </div>
            <Spec>Par de alternância: <b>cinza</b> = opção marcada (desabilitada); <b>verde-claro</b> = disponível para clique</Spec>
          </div>
          <div className="pp-ds__demo pp-ds__demo--center"><span style={{ display: 'flex', gap: 8 }}><IconButton variant="mini" icon="pencil" label="Editar" /><IconButton variant="mini" icon="plus" label="Adicionar" /></span><Spec>Mini 18px (ação da linha)</Spec></div>
        </div>
        <Spec>
          <b>Hover de todos os botões com ícone</b> <Derived />: shape verde-escuro <code>--pp-hover-bg</code> (<code>brand-700</code>) com ícone verde-claro <code>--pp-hover-fg</code> (<code>brand-100</code>). Passe o mouse nos exemplos acima.
          Os botões suaves (notificações e opções do usuário) têm contorno de 1px <code>brand-500</code>, igual ao botão de alternância disponível.
        </Spec>
        <h3>Botões com texto <Derived /></h3>
        <div className="pp-ds__row">
          <Button>Salvar chamada</Button>
          <Button variant="secondary">Ir para o plano</Button>
          <Button variant="ghost">Cancelar</Button>
          <Button variant="danger">Excluir</Button>
          <Button size="sm" variant="secondary">Pequeno</Button>
        </div>
        <Spec>Derivados do botão sólido do Figma: altura 40 (32 no pequeno, usado nas barras de ações e janelas), raio 6, Open Sans Bold 14 (12 no pequeno).</Spec>
        <h3>Desabilitado</h3>
        <div className="pp-ds__row">
          <Button disabled>Salvar</Button>
          <Button variant="secondary" disabled>Cancelar</Button>
          <Button size="sm" disabled>Salvar</Button>
          <Button size="sm" variant="secondary" icon="calendar" disabled>Replicar</Button>
        </div>
        <Spec>Padrão único para todas as variantes: fundo <code>neutral-125</code>, borda <code>neutral-200</code>, texto e ícone <code>neutral-450</code>, sem transparência e cursor “não permitido”. Substitui a opacidade de 45% usada antes.</Spec>
      </Section>

      <Section id="menu" title="Menu lateral">
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__navdemo">
            <button type="button" className="pp-nav__item"><Icon name="nav-planejamentos" size={15} className="pp-nav__icon" /><span className="pp-nav__label">Planejamentos</span></button>
            <button type="button" className="pp-nav__item is-active"><Icon name="nav-agenda" size={15} className="pp-nav__icon" /><span className="pp-nav__label">Agenda</span></button>
            <button type="button" className="pp-nav__item is-parent-open"><Icon name="nav-avaliacoes" size={15} className="pp-nav__icon" /><span className="pp-nav__label">Avaliações</span><Icon name="chevron-down" size={9} className="pp-nav__chev is-open" /></button>
          </div>
          <Spec>A marca no topo do menu (logo inteira ou só o símbolo, com o menu recolhido) é um link que abre este Design System numa nova aba; no hover fica 80% opaca. Item: 38px, raio 8, padding lateral 12, ícone 15px a 12px do texto, texto Bold 13 <code>neutral-700</code>, ícone <code>brand-600</code>. Subitem: 32px, SemiBold 12, alinhado ao texto do pai. Ativo: fundo <code>brand-100</code>, filete de 4×18px <code>brand-400</code>, texto <code>brand-700</code>. Grupo aberto: mesmo fundo, seta girada. Passe o mouse para ver o hover <Derived />.</Spec>
        </div>
        <h3>Submenu em fenda <Derived /></h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__subdemo">
            <ul className="pp-nav">
              <li>
                <button type="button" className={`pp-nav__item ${subAberto ? 'is-parent-open' : 'is-active'}`} aria-expanded={subAberto} onClick={() => setSubAberto(o => !o)}>
                  <Icon name="nav-avaliacoes" size={15} className="pp-nav__icon" /><span className="pp-nav__label">Avaliações</span>
                  <Icon name="chevron-down" size={9} className={`pp-nav__chev ${subAberto ? 'is-open' : ''}`} />
                </button>
                <div className={`pp-nav__slot ${subAberto ? 'is-open' : ''}`} aria-hidden={!subAberto}>
                  <div className="pp-nav__slot-inner">
                    <ul className="pp-nav__sub" aria-label="Submenu Avaliações">
                      {[['notas', 'Notas e conceitos'], ['antropometria', 'Antropometria']].map(([k, l]) => (
                        <li key={k}><button type="button" tabIndex={subAberto ? undefined : -1} className={`pp-nav__subitem ${subAtivo === k ? 'is-active' : ''}`} onClick={() => setSubAtivo(k)}>{l}</button></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
              <li><button type="button" className="pp-nav__item"><Icon name="nav-relatorios" size={15} className="pp-nav__icon" /><span className="pp-nav__label">Relatórios</span></button></li>
            </ul>
          </div>
          <Spec>
            Clique em <b>Avaliações</b> para abrir e fechar. O submenu abre uma <b>fenda</b> entre o item-pai e o seguinte: faixa <code>nav-slot</code> de borda a borda do menu, sem sombra.
            Uma linha vertical de 2px <code>nav-slot-line</code> (<code>#cfe39c</code>, um tom acima do fundo da fenda), alinhada ao centro do ícone do pai, fica recuada 18px do topo e da base da fenda.
            Subitens: 38px, Semibold 13, texto alinhado aos títulos do menu; hover <code>nav-slot-hover</code>, ativo <code>nav-slot-active</code> com texto <code>brand-900</code> (a linha passa por cima do destaque).
            Animação: altura e opacidade em <code>--pp-dur-slow</code> (280ms) com <code>--pp-ease</code>; a seta gira junto. Com “reduzir movimento” ativo, abre sem animação. Fechado, os subitens saem da ordem do Tab.
          </Spec>
        </div>
        <h3>Submenu em grupos e submenu interno (Relatórios) <Derived /></h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__subdemo pp-ds__subdemo--rel">
            <ul className="pp-nav">
              <li>
                <button type="button" className="pp-nav__item is-parent-open" aria-expanded><Icon name="nav-relatorios" size={15} className="pp-nav__icon" /><span className="pp-nav__label">Relatórios</span><Icon name="chevron-down" size={9} className="pp-nav__chev is-open" /></button>
                <div className="pp-nav__slot is-open">
                  <div className="pp-nav__slot-inner">
                    <ul className="pp-nav__sub" aria-label="Submenu Relatórios (exemplo)">
                      {RELATORIOS.filter(r => !r.especial).map((r, i, arr) => (
                        <li key={r.key} className={i > 0 && r.grupo !== arr[i - 1].grupo ? 'has-divisor' : undefined}>
                          <button type="button" className={`pp-nav__subitem ${relAtivo === r.key ? 'is-active' : ''}`} onClick={() => setRelAtivo(r.key)}>{r.menu}</button>
                        </li>
                      ))}
                      <li className="pp-nav__subgrupo has-divisor">
                        <button type="button" aria-expanded={espAberto} className={`pp-nav__subitem pp-nav__subpai ${espAberto ? 'is-open' : ''}`} onClick={() => setEspAberto(o => !o)}>
                          <span>Educação Integrativa</span><Icon name="chevron-down" size={8} className={`pp-nav__chev ${espAberto ? 'is-open' : ''}`} />
                        </button>
                        <div className={`pp-nav__slot2 ${espAberto ? 'is-open' : ''}`}>
                          <div className="pp-nav__slot-inner">
                            <ul className="pp-nav__sub2">
                              {RELATORIOS.filter(r => r.especial).map(r => <li key={r.key}><button type="button" tabIndex={espAberto ? undefined : -1} className={`pp-nav__subitem is-nivel2 ${relAtivo === r.key ? 'is-active' : ''}`} onClick={() => setRelAtivo(r.key)}>{r.menu}</button></li>)}
                            </ul>
                          </div>
                        </div>
                      </li>
                    </ul>
                  </div>
                </div>
              </li>
            </ul>
          </div>
          <Spec>
            Submenus longos são divididos em <b>grupos sem título</b> (no Relatórios: diário e planejamento · avaliações e atividades · Educação Integrativa), separados por um filete horizontal cinza de 1px (<code>rgba(63,65,56,.13)</code>) que começa 4px antes do texto e vai até a borda direita, com 5px de respiro acima e abaixo. O filtro do menu também procura pelo nome do grupo (“planejamento” mostra os quatro relatórios do primeiro grupo).
            <b> Submenu interno</b> (Relatórios › Educação Integrativa): um subitem com seta abre, na mesma fenda, a lista de segundo nível com recuo maior (texto a 54px, 30px de altura, Semibold 11,5) e uma linha vertical própria de 2px <code>nav-slot-line</code>, alinhada à esquerda do texto do subitem-pai (o “E” de Educação Integrativa). Abre e fecha com a mesma animação de altura.
            Só um submenu do menu fica aberto por vez: abrir Relatórios fecha Avaliações e vice-versa. Nomes longos no menu são encurtados (o título completo fica na tela) e, se ainda faltar espaço, terminam em reticências.
          </Spec>
        </div>
        <h3>Menu do usuário <Derived /></h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__usermenu">
            <div className="pp-menu" role="menu" aria-label="Exemplo do menu do usuário">
              <button role="menuitem" type="button"><Icon name="menu-dados" size={16} />Meus dados</button>
              <button role="menuitem" type="button"><Icon name="menu-senha" size={16} />Alterar senha</button>
              <button role="menuitem" type="button"><Icon name="menu-tutoriais" size={16} />Tutoriais</button>
              <hr />
              <button role="menuitem" type="button"><Icon name="menu-sair" size={16} />Sair</button>
            </div>
            <IconButton variant="soft" shape="round" icon="dots" label="Mais opções da conta" pressed />
          </div>
          <Spec>
            Abre acima do botão de três pontos no rodapé do menu lateral (contorno <code>brand-500</code>). Janela branca, raio 8, borda <code>border</code>, sombra <code>shadow-pop</code>, padding 6. Ocupa a largura da barra lateral com <b>12px de margem dos dois lados</b> (recolhida: largura mínima 180, a 8px da esquerda).
            Animação: ao abrir, sobe 8px em fade (180ms, desaceleração); ao fechar, faz o movimento inverso, descendo 8px enquanto some (140ms). Com “reduzir movimento” ativo, aparece e some sem animação.
            Opções: 13px, texto <code>text</code>, ícone 16px <code>icon</code> com 10px de espaço; hover <code>brand-75</code>. <b>Sair</b> usa a mesma cor das demais, separado por um filete.
            Ícones: <code>menu-dados</code>, <code>menu-senha</code>, <code>menu-tutoriais</code>, <code>menu-sair</code>. Fecha ao escolher uma opção ou clicar fora.
          </Spec>
        </div>
        <h3>Recolher e expandir</h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__collapse-demo">
            <div className="pp-ds__collapse-open">
              <img src={logoHor} alt="" style={{ height: 30 }} />
              <IconButton variant="plain" icon="sidebar-collapse" iconSize={16} label="Recolher menu" className="pp-sidebar__collapse" />
            </div>
            <small>Aberto · 220px</small>
          </div>
          <div className="pp-ds__collapse-demo">
            <div className="pp-ds__collapse-closed">
              <img src={logoSimbolo} alt="" style={{ height: 26 }} />
              <IconButton variant="plain" icon="sidebar-collapse" iconSize={16} label="Expandir menu" className="pp-sidebar__collapse is-expand" />
              <Icon name="nav-inicio" size={16} className="pp-nav__icon" />
              <span className="pp-ds__collapse-active"><Icon name="nav-agenda" size={16} className="pp-nav__icon" /></span>
              <Icon name="nav-planejamentos" size={16} className="pp-nav__icon" />
            </div>
            <small>Recolhido · 60px</small>
          </div>
          <Spec>Logo com 30px de altura (símbolo 26px). O ícone <code>sidebar-collapse</code> (16px, de <code>_arquivos/ico-recolher-menu.svg</code>) fica ao lado do logo. Recolhido, o logo vira o símbolo, o ícone é espelhado (seta para a direita) e desce para o lugar do campo de filtro. Os itens mostram só o ícone, com o nome no tooltip.<br /><b>Rolagem:</b> o logo e o filtro ficam fixos no alto e o bloco do usuário (instituição + cartão de 66px, avatar 34px) fica preso no rodapé da faixa; só a lista de itens rola quando falta altura.</Spec>
        </div>
      </Section>

      <Section id="abas" title="Abas e contexto" intro={<>A topbar não tem mais filtros: ela mostra as <b>páginas abertas</b> em abas. Os filtros ficam no topo de cada tela que precisa deles. <Derived /></>}>
        <h3>Abas de páginas (topbar)</h3>
        <div className="pp-ds__tabsdemo">
          <PageTabs abas={abasDemo} ativa={abaAtiva} onIr={setAbaAtiva} onFechar={fecharDemo}
            onFecharTodas={() => { setAbasDemo([]); setAbaAtiva('inicio'); }} />
        </div>
        <span className="pp-ds__caption">Interativo: clique nas abas, feche, use as setas e o botão de janela.</span>
        <Spec>
          <b>Cada clique no menu abre uma nova aba</b>, mesmo que a tela já esteja aberta — a segunda vira “Planejamentos 2”. Assim o professor compara ou copia entre dois planos. Cada aba guarda o seu contexto e o que estava fazendo.
          <b> Início</b> (casinha, 36×32px) fica fixo à esquerda e nunca fecha. Aba: 32px de altura, padding 0 4 0 11, ícone 13px + 7px + nome SemiBold 12 (até 180px) + × de 20px (12px antes, 6px depois). Setas 30×32px, botão de janela 36×32px, sino 30px; gap de 6px no grupo e 12px até o sino. Barra do topo: 54px, padding 0 16, fixa no alto ao rolar a página.
          <b> Abas coladas</b>: só os cantos que não encostam em outra aba são arredondados (raio 6). Início sozinho tem os 4 cantos redondos; com abas à direita, os da direita ficam retos. A última aba tem os cantos da direita redondos; as do meio, todos retos.
          Normal: branca, borda <code>neutral-250</code>, ícone <code>neutral-450</code>. Hover: borda <code>brand-500</code>, texto <code>brand-700</code>, × num quadrado <code>brand-75</code>. Ativa: fundo <code>brand-500</code>, texto branco, × num quadrado <code>brand-75</code>.
          Fechar a aba ativa leva para a vizinha da direita (ou da esquerda; sem abas, Início). <b>Alterações não salvas</b>: fechar uma aba (ou “Fechar todas as abas”) com algo alterado mostra a tela e abre a modal <b>Salvar as alterações?</b> (ícone de disquete amarelo, quantas alterações e onde; aviso em caixa cinza de que serão perdidas), com <b>Voltar</b>, <b>Não salvar e fechar</b> e <b>Sim, salvar e fechar</b> — este desabilitado, com o motivo, quando há algo a conferir. Recarregar ou fechar o navegador com algo não salvo usa o aviso padrão do navegador. A fila rola na horizontal; as <b>sombras em degradê branco</b> (44px) aparecem só nas pontas da fila quando há abas escondidas daquele lado — não cobrem Início, setas nem o botão de janela.
          <b> Setas</b> (← →): rolam a fila para o lado indicado. Com clique, botão verde-claro (<code>brand-75</code>, borda <code>brand-300</code>); sem clique, o padrão de desabilitado cinza. <b>Botão de janela</b>: lista todas as páginas abertas (a ativa em verde, com × de borda verde; hover da linha <code>brand-75</code>) e, no rodapé, “Fechar todas as abas”.
        </Spec>

        <h3>Contexto da tela</h3>
        <div className="pp-ds__row">
          <ContextoPagina ctx={ctxDemo} onTrocar={() => setCtxAberto(true)} />
        </div>
        <div className="pp-ds__row">
          <div style={{ paddingBottom: 56 }}><ContextoPagina ctx={{ ano: '2026', periodoId: 'b4' }} onTrocar={() => setCtxAberto(true)} dica={"Clique aqui para escolher\nescola, turma e disciplina."} /></div>
        </div>
        <ContextoModal open={ctxAberto} ctx={ctxDemo} onClose={() => setCtxAberto(false)} onAplicar={setCtxDemo} />
        <Spec>
          Fica no topo das telas que precisam de filtro (à direita do título). Sempre numa linha só, ao lado do título: o que não cabe vira reticências. Enquanto falta algum filtro, um balão escuro abaixo do botão ⇄ diz “Clique aqui para escolher / escola, turma e disciplina.” (duas linhas). O balão só informa: não é clicável e fica atrás de janelas suspensas, como a lista de abas.
          A janela de escolha abre <b>só sobre a área dos containers</b>, com véu preto 50%, como a escolha de escola da Agenda. Mostra a sequência <b>Ano › Escola › Turma › Disciplina › Período</b> (rótulo 10px em caixa alta, valor Bold 13; escola abreviada como “EM”), com filete lima à esquerda — vermelho quando falta algo.
          O botão ⇄ (sólido <code>brand-500</code>, hover verde-escuro) fica colado à direita da caixa, quadrado e na mesma altura (48px), só com os cantos da direita arredondados. Ele abre a janela <b>“Onde você quer trabalhar?”</b>: selects de Ano letivo, Período, Escola, Turma e Disciplina (cada um habilita o seguinte) e, abaixo de “Suas turmas” (com uma linha até a borda direita dos campos), atalhos com as turmas do professor. “Aplicar” só habilita com tudo escolhido. <b>Filtro dos atalhos</b>: ao abrir, todas as turmas aparecem; quando o usuário mexe em alguma combo (Escola, Turma, Disciplina…), os cartões que não combinam somem (fade de 170ms) e os restantes deslizam para o canto superior esquerdo (FLIP, 320ms; sem animação com “reduzir movimento”). Ao lado do título aparecem “3 de 6” e “Ver todas”. <b>Encaixe</b>: só o título, sem texto de apoio; largura 680px; campos em duas linhas (Ano · Período · Escola em 1fr/1fr/2fr; Turma · Disciplina meio a meio). A janela nunca passa do container (mesma moldura de 15px em volta): título, campos e a barra de ações ficam fixos e só a lista “Suas turmas” rola. Quando o filtro muda a quantidade de cartões, a altura da janela encolhe ou cresce com animação (280ms), sempre centralizada.
        </Spec>
      </Section>

      <Section id="inicio" title="Início" intro={<>Painel do professor ao entrar no Portal (aba fixa da casinha). Reúne a aula do momento, a programação, o calendário do mês, os alertas de alunos e as entregas do bimestre. A documentação do sistema atual não define esta tela; as regras abaixo são da proposta. <Derived /></>}>
        <div className="pp-ds__reltela" style={{ height: 900 }}>
          <InicioPage aulasEntre={gerarAulas} onOpen={a => toast(`Abriria o painel da aula de ${a.data}.`, 'info')} abrir={k => toast(`Abriria a tela ${k}.`, 'info')} />
        </div>
        <Spec>
          <b>Aula em destaque</b> (carrossel): a aula em andamento; se não houver, a próxima (em fim de semana ou feriado, a do próximo dia útil). As setas voltam pelas aulas anteriores (até 20) e “Voltar para agora” retorna. Fundo verde-água na aula em andamento (<code>now</code>) e oliva nas demais.
          Três atalhos abrem o painel da aula na aba certa: <b>Frequência</b>, <b>Conteúdo ministrado</b> e <b>Plano de aula</b>. São botões em alto relevo (contorno claro contínuo de 1px nos quatro lados e um shape mais escuro por trás, deslocado 5px para baixo; afundam no clique). Topo da tela: saudação à esquerda e a data/resumo à direita, na mesma linha de base. Abaixo do título, data · escola · tema separados por bullet. Cada um mostra o estado (✓ verde em dia, ! vermelho pendente em cartão branco, ! âmbar plano rejeitado) e, ao lado das setas, o total de pendências da aula.
          <b> Programação de hoje</b>: reuniões, eventos, formações, prazos e feriados do dia, por horário (os que já passaram ficam esmaecidos); sem nada hoje, mostra a próxima data com programação. O link “Agenda →” abre a Agenda.
          <b> Calendário do mês</b>: hoje em verde, dias com aula em cinza claro, pontos coloridos por tipo de programação (reunião azul, evento laranja, formação roxo, prazo vermelho, feriado cinza); clicar num dia lista a programação dele abaixo. Título com mês e ano (sem “de”); setas trocam o mês e o link “Agenda →” fica ao lado delas. Evento usa laranja-claro (#f5a524) e prazo vermelho (#e5383b), para não se confundirem.
          <b> Alertas de alunos</b>: botão de filtro (funil) à direita do contador abre escola e turma num popover; com filtro ativo, o botão ganha marcador e uma linha mostra o filtro com “Limpar”. Chips Todos · Faltas · Notas com contagem. Faltas: frequência no bimestre abaixo de 85% (selo vermelho cheio abaixo de 75%) ou 3 faltas seguidas. Notas: média parcial do bimestre abaixo de 6,0 (vermelho cheio abaixo de 4,5). Mostra 6 e expande; clicar abre Notas e conceitos já na turma, disciplina e bimestre do aluno.
          <b> Entregas do bimestre</b>: botão de filtro (escola, turma e período; padrão: bimestre atual) no lugar do aviso de prazo; barra “N de M Dias Letivos” (dias úteis sem feriado) em verde-água (<code>now</code>), com tooltip “Faltam N dias para o encerramento” e as datas do bimestre; e uma barra por entrega (chamadas, conteúdo, planos até 7 dias à frente, notas N1 e N2), com a parte em atraso hachurada em vermelho e selos de atraso, planos devolvidos e prazo. Os quatro blocos ficam em grade 2×2 com linhas separadoras cinza claro; cada um mostra só o percentual e a quantidade (ex.: 225 de 259) aparece num tooltip ao passar o mouse na barra. Cada linha abre a tela correspondente.
        </Spec>
      </Section>

      <Section id="aula" title="Card de aula" intro="Componente central da Agenda. A posição vertical e a altura seguem o horário (3,4px por minuto; 50 min = 170px). A grade vai das 06:00 às 23:00; horas sem nenhuma aula na semana ficam compactas (80px, menos da metade de 204px).">
        <div className="pp-ds__cards">
          {cards.map(([nome, a]) => a && (
            <div key={nome} className="pp-ds__carddemo">
              <LessonCard aula={a} onOpen={open} style={{ position: 'relative', height: 170, width: 144 }} />
              <small>{nome}</small>
            </div>
          ))}
        </div>
        <Spec>Primeira linha: nº da aula e horário de início – fim. Respiro de 5px entre o card e as linhas da grade (topo, base e laterais); entre aulas consecutivas, 5px.</Spec>
        <Spec><b>Realizada</b>: fundo <code>neutral-150</code>, borda <code>neutral-275</code>. <b>Agora</b>: fundo <code>now</code> (#32c0a3), textos claros. <b>Futura</b>: fundo branco, borda <code>brand-500</code>, linhas com borda.</Spec>
        <h3>Linha de status</h3>
        <div className="pp-ds__row" style={{ maxWidth: 560 }}>
          <div style={{ width: 124 }}><StatusRow icon="row-plano" label="Plano:" acao="plano" status={{ estado: 'pendente', acao: 'adicionar' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-plano" label="Plano:" acao="plano" status={{ estado: 'ok', acao: 'editar', plano: 'criado' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-plano" label="Plano:" acao="plano" status={{ estado: 'ok', acao: 'editar', plano: 'validado' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-plano" label="Plano:" acao="plano" status={{ estado: 'ok', acao: 'editar', plano: 'rejeitado' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-conteudo" label="Cont.:" acao="conteúdo" status={{ estado: 'pendente', acao: 'adicionar' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-faltas" label="Faltas:" acao="chamada" status={{ estado: 'ok', valor: '04', acao: 'editar' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-faltas" label="Faltas:" acao="chamada" status={{ estado: 'pendente', valor: '00', acao: 'adicionar' }} onAction={() => {}} /></div>
          <div style={{ width: 124 }}><StatusRow icon="row-conteudo" label="Cont.:" acao="conteúdo" bordered status={{ estado: 'vazio', acao: 'adicionar' }} onAction={() => {}} /></div>
        </div>
        <Spec>
          <b>Plano de aula</b>: ? vermelho = nenhum plano · ✓ cinza = plano criado (aguardando o coordenador) · ✓✓ verde = plano validado pelo coordenador (ícone <code>_arquivos/ico-check-duplo.svg</code>, 19×12, na mesma cor verde do check) · ✓✓ roxo (<code>--pp-reject</code>) = plano rejeitado pelo coordenador; a gaveta da aula mostra a observação dele. Editar um plano validado ou rejeitado volta para “criado”.
          <br /><b>Hover da linha</b>: a linha inteira fica <code>brand-100</code> e o botão da linha entra no hover ao mesmo tempo; clicar em qualquer ponto da linha abre a aba correspondente.
        </Spec>
        <Spec>✓ verde = concluído · ? vermelho = pendente · número verde = chamada feita (quantidade de faltas) · “00” vermelho = chamada não feita · lápis = editar · + = lançar.</Spec>
        <h3>Painel da aula (drawer)</h3>
        <Spec>
          Abre ao clicar num card da agenda (560px). Cabeçalho: situação (chip), <b>Disciplina · Turma</b> e, numa única linha, ícone <code>bookmark</code> + “1ª aula · 07:00–07:50 · dia” e ícone <code>ctx-unidade</code> + escola (“Escola Municipal” vira “EM”; corta com reticências se faltar espaço). Abas: Plano de aula · Conteúdo ministrado · Chamada.
          <b> Plano de aula é só leitura</b>, em cascata: os tópicos da Matriz nível a nível (rótulo do nível em caixa-alta, código da habilidade em selo <code>brand-75</code>, filete <code>brand-200</code> marcando cada nível abaixo); depois o <b>Detalhamento da aula</b> com o título e o texto de cada campo preenchido. Barra de ações do rodapé: à esquerda, a situação da validação (criado / validado / rejeitado); à direita, Cancelar e <b>Editar plano</b> (primário, ícone lápis) no lugar do Salvar. Sem plano: estado vazio e o botão vira <b>Criar plano</b>.
          Editar/Criar plano fecha o painel e abre uma nova aba de <b>Planejamentos</b> já na escola, turma, disciplina, período e aula clicados.
        </Spec>
      </Section>

      <Section id="visoes" title="Visões da agenda" intro="A agenda tem três visões: Semana (padrão), Mês e Ano. Não há visão Dia.">
        <h3>Uma escola × várias escolas</h3>
        <div className="pp-ds__cards">
          {cards.slice(1).map(([nome, a]) => a && (
            <div key={nome} className="pp-ds__carddemo">
              <LessonSummaryCard aula={a} onOpen={open} style={{ position: 'relative', height: 170, width: 144 }} />
              <small>{nome}</small>
            </div>
          ))}
        </div>
        <Spec>
          <b>Várias escolas</b> (casa com pessoa, padrão): mostra as aulas de todas as escolas do professor em <b>cards resumidos</b>: escola, nº da aula, início – fim, disciplina e turma. Mesmas cores de estado; ponto vermelho = pendência. Clicar abre o painel da aula.
          <br /><b>Uma escola</b> (casa): antes de mostrar as aulas, a agenda fica vazia sob um véu preto 50% com a janela suspensa <b>“Escolha a escola:”</b> (select de uma escola só). Escolhida a escola, a janela some e as aulas aparecem em <b>cards completos</b> dia após dia, subindo 12px com fade (360ms, 90ms entre colunas). A mesma montagem acontece ao voltar para <b>várias escolas</b>. A escola escolhida também preenche o seletor do topo, e vice-versa. No rodapé, a escola aparece numa <b>badge verde-clara</b> (fundo <code>brand-75</code>, contorno <code>brand-500</code>, texto e ícone <code>brand-600</code>, como o botão de alternância) com o ícone de troca (⇄) à direita do nome; clicar nela reabre a janela para trocar de escola (fecha com ×, Esc ou clique fora).
        </Spec>
        <h3>Mês</h3>
        <Spec>
          Cada aula vira um chip com início e turma, nas cores de estado. <b>Pendência</b>: filete vermelho de 3px no lado <b>direito</b> do chip (e ponto vermelho ao lado do número do dia).
          <b> Tooltip</b> <Derived /> ao passar o mouse (ou focar com o teclado): escola, nº da aula, início – fim, selo do estado (Realizada / Agora / Próxima), disciplina, turma e turno, situação de Plano, Conteúdo e Faltas, e o total de pendências.
          272px de largura, fundo branco, sombra <code>shadow-pop</code>; abre abaixo do chip, ou acima quando não cabe. Clicar no chip abre o painel da aula.
        </Spec>
        <h3>Ano <Derived /></h3>
        <div className="pp-ds__row" style={{ marginBottom: 10 }}>
          <div className="pp-datenav" role="group" aria-label="Ano do exemplo">
            <button type="button" className="pp-datenav__btn" aria-label="Ano anterior" onClick={() => setAno(a => a - 1)}>‹</button>
            <span className="pp-datenav__label">Ano de {ano}</span>
            <button type="button" className="pp-datenav__btn" aria-label="Próximo ano" onClick={() => setAno(a => a + 1)}>›</button>
          </div>
        </div>
        <div className="pp-panel pp-ds__yeardemo">
          <YearView year={ano} aulas={aulasAno}
            onPickDay={d => toast(`Abriria a semana de ${d.toLocaleDateString('pt-BR')}.`, 'info')}
            onPickMonth={d => toast(`Abriria a visão Mês de ${d.toLocaleDateString('pt-BR', { month: 'long' })}.`, 'info')} />
          <AgendaBar tag="Todas as minhas turmas" aulas={aulasAno.length} pendencias={pendAno} comPendencia />
        </div>
        <Spec>
          12 meses em miniatura (grade automática, mínimo 232px por mês; 2 por linha no celular). Cada dia com aula usa as cores da legenda:
          <b> realizada</b> <code>neutral-150</code>, <b>hoje / agora</b> <code>now</code>, <b>próxima</b> borda <code>brand-500</code>. Ponto vermelho de 5px = dia com pendência.
          Cabeçalho do mês: nome (abre a visão Mês), total de aulas e contador de pendências. O mês atual tem borda <code>brand-400</code>.
          Clicar num dia abre a <b>semana</b> daquele dia. As setas da navegação avançam de ano em ano.
        </Spec>
        <h3>Barra de rodapé da agenda</h3>
        <div className="pp-panel pp-ds__bardemo">
          <AgendaBar aulas={17} pendencias={11} comPendencia />
        </div>
        <small className="pp-ds__caption">Várias escolas</small>
        <div className="pp-panel pp-ds__bardemo">
          <AgendaBar aulas={15} pendencias={10} comPendencia={false} />
        </div>
        <small className="pp-ds__caption">Uma escola</small>
        <Spec>
          Sempre fixa no rodapé do painel da agenda, em qualquer visão (Semana, Mês, Ano) e estado (várias escolas, uma escola ou nenhuma escola escolhida); o conteúdo rola acima dela. Fundo branco, filete superior <code>neutral-200</code>, mínimo 48px.
          Esquerda: total de aulas (a escola agora fica na combo do topo) e pendências (ou “Tudo em dia”). Direita: <b>Legenda:</b> seguida das cores; o item “Com pendência” aparece nas visões Mês e Ano e na Semana em “várias escolas” (onde o card resumido usa o ponto vermelho).
          No celular, a legenda desce para a linha de baixo.
        </Spec>
        <h3>Combo da escola</h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__demo pp-ds__demo--center">
            <Select label="Escola" icon="ctx-unidade" width={212} value={escolaDemo} placeholder="Selecione a escola..." onChange={setEscolaDemo}
              options={[{ value: 'ml', label: 'EM Monteiro Lobato' }, { value: 'pf', label: 'EM Paulo Freire' }, { value: 'cc', label: 'EM Cora Coralina' }]} />
            <Spec>Uma escola · habilitada</Spec>
          </div>
          <div className="pp-ds__demo pp-ds__demo--center">
            <Select label="Escola" icon="ctx-unidade" width={212} disabled value={undefined} placeholder="Todas as minhas escolas" onChange={() => {}} options={[]} />
            <Spec>Várias escolas · desabilitada</Spec>
          </div>
          <Spec>
            Fica no topo da Agenda, entre a combo de visualização (Semana · Mês · Ano) e o par de botões <b>Uma escola / Várias escolas</b>. Mesmo componente da combo da semana, 212px, com o ícone <code>ctx-unidade</code>; “Escola Municipal” vira “EM”.
            <b> Uma escola:</b> habilitada, mostra a escola escolhida; trocar de escola revela as aulas dia a dia. Sem escola escolhida, mostra “Selecione a escola...” e a janela <b>“Escolha a escola:”</b> continua sobre a agenda escurecida.
            <b> Várias escolas:</b> desabilitada, com “Todas as minhas escolas” no box.
            A partir de 1024px o título e as ferramentas ficam na mesma linha (o subtítulo quebra antes de as ferramentas descerem).
          </Spec>
        </div>
      </Section>

      <Section id="planejamentos" title="Planejamentos" intro={<>Tela de montar o plano de cada aula. À esquerda, a <b>Matriz Curricular</b> da escola (nunca “Biblioteca”); à direita, o <b>Plano da aula</b>: árvore dos tópicos escolhidos (60%) e campos de texto da escola (40%). <Derived /></>}>
        <h3>Matriz Curricular + árvore do plano</h3>
        <div className="pp-panel pp-ds__plandemo">
          <MatrizPainel matriz={matrizDemo} selecionados={topicosDemo} chave="ds" travado={false}
            onAdicionar={id => setTopicosDemo(t => ordenar(matrizDemo, new Set([...t, ...cadeia(matrizDemo, id)])))} />
          <section className="pp-planbox pp-ds__planbox">
            <ArvorePlano matriz={matrizDemo} topicos={topicosDemo} recente={null} recolhidos={recolhidosDemo} setRecolhidos={setRecolhidosDemo} travado={false}
              onRemover={id => { const fora = new Set(subarvore(matrizDemo, id)); setTopicosDemo(t => t.filter(x => !fora.has(x))); }}
              onSoltar={id => setTopicosDemo(t => ordenar(matrizDemo, new Set([...t, ...cadeia(matrizDemo, id)])))} />
          </section>
        </div>
        <span className="pp-ds__caption">Demo com a BNCC · Matemática · 5º ano. Clique ou arraste um tópico para a árvore; use o combo ou os botões de nível.</span>
        <Spec>
          <b>Topo da coluna Matriz</b>, de cima para baixo: (1) combo de nível (raio 6, igual à busca), com a caixinha cinza “N1…N5” (a mesma da árvore) e o nome do nível — a lista mostra quantos tópicos de cada nível estão no plano; (2) busca compacta (34px, texto 12px); (3) “Níveis:” com um botão por nível — ativo <code>brand-75</code> + borda e sublinhado <code>brand-500</code>, só aparecem os níveis que a matriz da escola tem (BNCC tem 3, DCGO ampliado tem 4); (4) radios “Mostrar apenas selecionados” (padrão) e “Mostrar tudo”. O combo e os botões ficam sincronizados; o professor pode começar por qualquer nível.
          <b> Grupos</b>: do nível 2 em diante, os tópicos vêm agrupados pelo tópico-pai, com uma linha <code>neutral-200</code> entre os grupos e o nome do pai em cinza acima. Com “Mostrar apenas selecionados”, só aparecem os filhos dos tópicos do nível anterior que estão no plano (sem nenhum, a lista explica e sugere “Mostrar tudo”). No nível 1 os radios ficam desabilitados, pois não há nível anterior.
          <b> Card da Matriz</b>: texto inteiro, código em selo <code>brand-75</code>, alça de arrastar à esquerda e botão + à direita (hover: shape verde-escuro, ícone verde-claro). Já no plano: fundo <code>neutral-100</code>, texto apagado e ✓ verde.
          <b> Árvore</b>: adicionar um tópico traz junto toda a cadeia de pais. Nível 1 em <code>brand-75</code> com selo N1 sólido; demais brancos, ligados por linhas <code>neutral-300</code> de 1,5px. A seta abre e fecha os subtópicos (“Recolher tudo” deixa só o nível 1, com a contagem do que está oculto). O × remove o tópico e todos os seus subtópicos. Ao arrastar um tópico, um véu preto translúcido (45%, 55% com o card sobre a área) cobre toda a coluna de Tópicos, por cima dos cards já incluídos, com contorno tracejado <code>brand-500</code> e a instrução “Solte aqui para adicionar ao plano” no centro, numa caixa justa ao texto.
        </Spec>

        <h3>Status do plano</h3>
        <div className="pp-ds__row">
          <StatusValidacao aula={aulaFake({ tema: '', objetivos: '', metodologia: '', validado: true })} />
          <StatusValidacao aula={aulaFake({ tema: '', objetivos: '', metodologia: '', validado: false })} />
          <StatusValidacao aula={aulaFake({ tema: '', objetivos: '', metodologia: '', validado: false, rejeicao: { obs: 'Faltou indicar como a aprendizagem será verificada. Inclua uma atividade de avaliação e o critério de correção.', por: 'Márcia Andrade (Coordenação Pedagógica)', em: '2026-11-23' } })} />
          <StatusValidacao aula={aulaFake(null)} />
          <span className="pp-plan__dirty"><i aria-hidden />Alterações não salvas</span>
        </div>
        <Spec>Uma badge só, no estilo das badges da Agenda, à esquerda do rodapé de ações. <b>Plano validado</b>: badge verde (<code>brand-75</code>, borda <code>brand-500</code>) com o check duplo verde (<code>ico-check-duplo.svg</code>). <b>Plano não validado</b>: badge toda cinza (<code>neutral-125</code>) com um check cinza. Sem plano salvo — ou plano salvo sem nenhum tópico da Matriz — : badge cinza “Sem plano” (nunca “validado” com o plano vazio). Com Matriz, o <b>Salvar</b> só habilita depois de incluir ao menos um tópico; salvo, a badge passa a “Plano não validado”. Salvar um plano validado o devolve para “não validado”, e a tela avisa antes. <b>Plano rejeitado</b>: badge roxa (<code>--pp-reject-bg</code>, borda <code>--pp-reject-border</code>, texto <code>--pp-reject-text</code>) com o check duplo roxo e, à direita do texto, um ícone de olho que indica que ela é clicável (a badge inteira é um botão): abre uma modal com a observação do coordenador (quem e quando, campo somente leitura). Salvar o plano corrigido o devolve para “não validado”. No calendário do seletor de aula, as datas com plano rejeitado ganham um ponto roxo.</Spec>

        <h3>Barra de ações</h3>
        <div className="pp-panel pp-plan__actions">
          <Button variant="secondary" size="sm">Limpar</Button>
          <Button variant="secondary" size="sm" disabled>Cancelar</Button>
          <Button variant="secondary" size="sm" icon="calendar">Replicar</Button>
          <Button size="sm" disabled>Salvar</Button>
          <span className="pp-plan__sep" aria-hidden />
          <Button size="sm" icon="plus">Nova aula</Button>
        </div>
        <Spec>
          Rodapé do mesmo bloco dos containers (Matriz e Plano da aula ficam num único painel, separados por linhas), com os botões compactos alinhados à direita. <b>Barra de ações (rodapé dos containers)</b>: padding 8px 8px 8px 12px — o último botão fica a 8px da borda direita, do topo e da base (barra de 45px); botões de 28px, padding 0 10, texto Bold 11px, gap 6px entre botões; <b>todo botão leva ícone de 12px à esquerda</b>: <code>limpar</code> (borracha), <code>desfazer</code> (Cancelar), <code>replicar</code>/<code>calendar</code>, <code>imprimir</code>, <code>salvar</code> (disquete), <code>plus</code> (Nova aula). Legenda à esquerda em 10,5px. <b>Salvar</b> e <b>Nova aula</b> em verde escuro (primário), Nova aula sempre na extrema direita após um divisor; Limpar, Cancelar e Replicar no botão verde-claro (secundário). <b>Limpar</b> pede confirmação e salva o plano com todos os tópicos e campos limpos (a aula volta para “Sem plano”). Ao trocar de aula, de contexto ou criar uma aula com alterações não salvas, a modal <b>Descartar alterações?</b> oferece, da esquerda para a direita: <b>Voltar</b> e <b>Descartar e continuar</b> (verde-claro) e <b>Salvar e continuar</b> (verde, desabilitado se o plano ainda não pode ser salvo).
          Salvar só habilita com alterações; Replicar só com o plano salvo. <b>Replicar</b> abre um calendário com as próximas aulas da turma/disciplina para marcar (dias que já têm plano mostram um ponto amarelo e um aviso de substituição).
          <b> Nova aula</b> cria uma aula fora da grade (sem modulação): data dentro do período e horário, com checagem de choque com outras aulas da turma.
        </Spec>

        <h3>Fluxo e estados da tela</h3>
        <Spec>
          1) Sem ano letivo, escola e turma (botão ⇄ do topo da tela), os containers ficam apagados e uma janela central mostra os 3 passos. 2) Com a turma, pede a disciplina. 3) Com a disciplina, abre a próxima aula; setas e o select “Escolher aula” trocam de aula (avisando se há alterações não salvas).
          <b>Topo da tela</b>: título, a sequência de contexto (Ano › Escola › Turma › Disciplina › Período, com reticências se faltar espaço) com o botão ⇄ colado à direita da caixa (mesma altura de 48px, quadrado, só os cantos da direita arredondados) e, depois de um espaço, o seletor de aula. Não há mais barra separada para a data.
          <b> Rodapé do bloco</b>: badge de status do plano à esquerda (e o aviso de alterações não salvas); botões de ação à direita.
          <b> Colunas ajustáveis</b>: as duas linhas verticais (Matriz | Tópicos | Detalhamento) podem ser arrastadas — no hover aparecem em <code>brand-500</code> com uma alça no meio. Limites: Matriz 260–560px, Detalhamento 240–560px e Tópicos nunca menor que 320px. Começam em 30% / resto / 28% da largura; duplo clique volta ao padrão; ← → no teclado ajustam de 24 em 24px. Em telas estreitas (colunas empilhadas) as linhas somem.
          <b> Seletor de aula</b>: setas ‹ › passam de aula em aula; o botão do meio mostra a data resumida (“26 Nov (Qui) · 2ª aula”) e abre um calendário. Estados dos dias: <b>com aula</b> = fundo verde-claro e borda verde (ponto vermelho = data sem nenhum plano salvo, sem considerar a validação); <b>dia aberto</b> (o da aula atual ou o dia de várias aulas clicado) = preenchido no verde-azulado da aula em andamento (<code>--pp-now</code>); <b>dia útil sem aula</b> = caixa branca com contorno cinza; <b>feriado em dia útil</b> = caixa cinza-clara desabilitada; <b>fim de semana</b> = só o número apagado. Não há aula em feriados. A modal <b>Nova aula</b> usa o mesmo calendário no campo Data: dias disponíveis em caixa branca com contorno cinza; dias em que não dá para criar aula (fim de semana, feriado ou fora do período) em caixa cinza desabilitada, com o motivo ao passar o mouse; o dia escolhido no verde-azulado. Dia com mais de uma aula mostra, abaixo do calendário, “Escolha a aula:” com uma linha à frente e a lista das aulas.
          A Matriz vem do ERP Centi e quase sempre já está configurada no início do ano letivo. No caso raro de ainda não estar, o container mostra “Matriz não configurada” e orienta a falar com a coordenação; os campos continuam disponíveis.
          Cada escola configura a matriz (BNCC, DCGO ou nenhuma) e os campos de texto. Sem matriz, o container da Matriz some e os campos ocupam a largura toda, em duas colunas.
        </Spec>
      </Section>

      <Section id="notas" title="Notas e conceitos" intro={<>Grade de notas da turma por bimestre (N1, N2, N3, Média e Faltas) ou por ano (médias dos bimestres, R.S, M.A, R.F e Média final). Cenário desta etapa: escola com notas numéricas de 0,0 a 10,0 e média 6,0. <Derived /></>}>
        <h3>Campo de nota</h3>
        <div className="pp-ds__notas">
          <table className="pp-grid" data-grade>
            <thead><tr><th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-sit">Situação</th>{avsDemo.map(a => <th key={a.id} className="is-nota"><b>{a.sigla}</b><small>{a.nome}</small></th>)}<th className="is-media"><b>Média</b><small>do bimestre</small></th><th className="is-faltas"><b>Faltas</b><small>no bimestre</small></th></tr></thead>
            <tbody>
              {notasDemo.map((linha, l) => {
                const vs = linha.filter((v): v is number => v != null);
                const m = vs.length ? Math.round(vs.reduce((a, b) => a + b, 0) / vs.length) : null;
                const al = l === 2 ? alunosDemo[26] : alunosDemo[l];
                return (
                  <tr key={l} className={al.situacao !== 'Cursando' ? 'is-saida' : ''}>
                    <td className="is-num">{String(al.numero).padStart(2, '0')}</td><td className="is-nome">{al.nome}</td><td className="is-sit"><Situacao sit={al.situacao} desde={al.desde} /></td>
                    {linha.map((v, c) => (
                      <td key={c} className="is-nota">
                        <CampoNota valor={v} rotulo={`N${c + 1}`} linha={l} col={c} baixa={v != null && v < 60} travado={al.situacao !== 'Cursando'}
                          onMudar={x => setNotasDemo(n => n.map((r, i) => (i === l ? r.map((y, j) => (j === c ? x : y)) : r)))}
                          onReplicar={() => toast('Abriria o menu Replicar: alunos sem nota, todos os alunos ou escolher alunos.', 'info')} />
                      </td>
                    ))}
                    <td className="is-media"><MediaChip m={m} minima={60} parcial={vs.length && vs.length < 3 ? `Média parcial: ${vs.length} de 3 notas` : undefined} /></td>
                    <td className="is-faltas"><FaltasBtn n={l === 1 ? 4 : 0} titulo="Ver as faltas do aluno no bimestre" onClick={() => toast('Abriria a lista de faltas do aluno no período.', 'info')} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Spec>
          <b>Campo</b>: 112×32, raio 6, borda <code>neutral-250</code>, texto Semibold 14 com números tabulares; sempre com vírgula e 1 casa decimal (a nota é guardada em décimos: 7,5 = 75). <b>Clique</b> seleciona todo o texto (seleção em lima <code>#d6f07a</code>); digitar com tudo selecionado troca o valor. Com o texto selecionado, um <b>novo clique</b> ou uma seta (← → Home End) solta a seleção e põe o cursor à direita do último número; outro clique volta a selecionar tudo.
          <b> Digitação</b> “de calculadora”: 7 → 0,7 · 75 → 7,5 · 100 → 10,0. A vírgula fixa a parte inteira: “8,” → 8,0 e “8,5” → 8,5. Backspace apaga o último dígito; Delete limpa. Colar “7.5”, “7,5” ou “8” também funciona. Valor fora da faixa ou letra: a tecla é recusada, o campo treme e um balão escuro explica (“Nota máxima: 10,0”).
          <b> Teclado</b>: Enter e ↓ descem para o aluno de baixo (Shift+Enter e ↑ sobem); sem seleção, ← → vão para a avaliação ao lado; Esc devolve o valor que o campo tinha ao receber o foco.
          <b> Hover</b>: com nota lançada, aparecem à direita (20px cada) o ícone <b>Replicar</b> e a <b>Lixeira</b>; a lixeira fica vermelha no hover e apaga a nota. <b>Abaixo da média</b>: texto <code>#d12424</code> sobre <code>--pp-danger-bg</code>. <b>Alterada e não salva</b>: ponto âmbar no canto superior esquerdo. <b>Somente consulta</b> (bimestre fechado ou aluno transferido): sem caixa, só o número.
        </Spec>
        <h3>Média, faltas e situação</h3>
        <div className="pp-ds__row">
          <MediaChip m={82} minima={60} /><MediaChip m={48} minima={60} /><MediaChip m={75} minima={60} parcial="Média parcial" /><MediaChip m={null} minima={60} />
          <MediaChip m={70} minima={60} direta /><MediaChip m={78} minima={60} forte /><MediaChip m={52} minima={60} forte />
          <FaltasBtn n={3} titulo="Ver faltas" onClick={() => {}} /><FaltasBtn n={0} titulo="Ver faltas" onClick={() => {}} />
          {SITUACOES.map(x => <Situacao key={x} sit={x} />)}
        </div>
        <Spec>
          <b>Média</b>: pílula de 26px, Bold 13. Verde-claro (<code>brand-100</code>, texto <code>brand-900</code>) a partir de 6,0; vermelha (<code>--pp-danger-bg</code>, texto <code>#d12424</code>) abaixo. <b>Parcial</b> (faltam avaliações): só o contorno. <b>MD</b> = média lançada direto, sem notas. <b>Média final</b>: pílula cheia (verde <code>brand-500</code> ou vermelha). Na visão anual, as médias dos bimestres são clicáveis e abrem aquele bimestre.
          <b> Faltas</b>: pílula com contorno, número com 2 dígitos e seta; abre a lista de faltas do aluno no período (cada falta abre a chamada da aula). <b>Aula prevista e não ministrada</b>: ligar a chave pede confirmação numa modal (ícone de alerta vermelho). Se a chamada tem faltas, o texto avisa quantas serão apagadas e o botão vira “Apagar N faltas e continuar” (estilo perigo); sem faltas, “Marcar como não ministrada”. Esc fecha só a modal, não o drawer. <b>Situação</b>: as 14 situações do ERP (Cursando, Transferido, Trancado, Aprovado, Aproveitamento, Reprovado, Reprovado por Falta, Aprovado c/ progressão, Cancelado, Aprovado pelo conselho, Desistente, Promoção Automática, Reclassificado, Sem movimentação — as duas “Aprovado com progressão” do sistema atual viraram uma). O filtro no título da coluna usa caixas de marcação: as situações marcadas se somam (aparece quem está em qualquer uma delas, ex.: Cursando + Transferido), “Todas as situações” limpa; não gera chips na barra — o rodapé da janela mostra quantos alunos ficaram (“25 de 27 alunos”, numa linha) e o ponto vermelho no título indica filtro ativo. Quatro cores: <b>Cursando</b> verde (único que aceita lançamentos); <b>saiu da turma</b> (Transferido, Trancado, Cancelado, Desistente, Sem movimentação) cinza, com o nome riscado e a data no tooltip; <b>resultado positivo</b> (Aprovado e variações, Promoção Automática, Reclassificado) azul-esverdeado; <b>reprovado</b> vermelho. No ano em curso vale a situação do cadastro; num ano encerrado, o resultado final. O título da coluna Situação tem um filtro (funil) com todas as situações e a contagem de cada uma; as que não têm alunos ficam desabilitadas.
        </Spec>
        <h3>Barra do topo da grid e legenda</h3>
        <div className="pp-ds__row" style={{ alignItems: 'flex-start' }}>
          <div style={{ width: 280 }}><SearchField size="sm" value="" onChange={() => {}} placeholder="Buscar aluno pelo nome ou número..." /></div>
          <FiltroAlunos filtro={filtroDemo} setFiltro={setFiltroDemo} contagem={f => ({ todos: 27, recuperacao: 7, atencao: 3, sem: 1, com: 26, incompletas: 20, faltas: 18 } as Record<Filtro, number>)[f]} disabled={false} />
          <FiltroSituacao valor={sitDemo} onChange={setSitDemo} contagem={x => (x === 'todas' ? 27 : x === 'Cursando' ? 24 : ['Transferido', 'Desistente', 'Trancado'].includes(x) ? 1 : 0)} />
          <div className="pp-toggle-pair"><button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-toggle-pair__a pp-vtoggle" aria-pressed disabled>Bimestre</button><button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-toggle-pair__b pp-vtoggle" aria-pressed={false}>Anual</button></div>
        </div>
        <div className="pp-ds__row"><Legenda visao="bimestre" avs={avsDemo} pronto /></div>
        <Spec>
          <b>Topo da tela</b>: só o contexto (Ano › Escola › Turma › Disciplina › Período) com o botão ⇄. <b>Topo da grid</b>: busca por nome ou número, botão <b>Filtrar alunos</b> (Todos, Em recuperação, Sem notas, Com notas, Notas incompletas, Com faltas, com caixas de marcação e a contagem de cada um; <b>os critérios marcados se combinam</b> — aparecem só os alunos que atendem a todos; “Sem” e “Com” se excluem (marcar um desmarca o outro); “Todos os alunos” limpa a seleção e a janela fica aberta para marcar vários; ponto vermelho quando há filtro ativo e um chip removível para cada critério), contagem “x de y alunos” e, à direita, o par <b>Bimestre | Anual</b> (mesmo padrão do par de escolas da Agenda) com o select do bimestre (visão por bimestre) ou do ano letivo (visão anual). O select de bimestre e o Período do topo são o mesmo filtro.
          <b> Respiro das células</b>: 10px à esquerda e à direita em todas as colunas (Nº centralizado), para o conteúdo ficar à mesma distância das duas linhas verticais. <b>Barra do topo da grid</b>: padding 8px 8px 8px 12px, campos e botões de 30px.<b> Conceitos</b>: Nº e Nome congelados à esquerda; Avaliados e Faltas congelados à direita (Avaliados encostada em Faltas, mesmo se a largura mudar), com os itens rolando por trás e a linha cinza à esquerda de Avaliados sempre visível. <b>Balão do progresso</b>: ao passar o mouse na barra de Avaliados abre na hora um balão verde (<code>brand-900</code>, texto branco 11px, raio 6) acima da barra, com seta apontando para ela, dizendo o que falta: “Falta avaliar os itens 2, 4, 5 e 6” (bimestre), a lista por bimestre (visão anual) ou os bimestres sem avaliação descritiva.
          <b> Grid</b>: zebrada (<code>#f6f8f1</code> nas linhas pares), sem linhas horizontais e com divisórias verticais suaves (<code>#e4e8dd</code>) entre as colunas, cantos das linhas arredondados (6px), hover <code>brand-75</code>, cabeçalho fixo com sigla em Bold e descrição em 10px. Na visão anual, as colunas de recuperação (R.S, R.F) têm um leve fundo roxo. <b>Largura das colunas</b>: cada cabeçalho (exceto Nº) tem uma alça na borda direita — arrastar ajusta a largura (a linha fica verde no hover), duplo clique volta ao padrão, ←/→ com a alça em foco ajustam de 16 em 16px. A coluna não fica menor que o conteúdo (campos encolhem até 76–88px; Nome até 140px) e a largura fica guardada no navegador do professor. O número do item fica centralizado num quadrado cinza-claro (<code>neutral-150</code>). Os cabeçalhos ficam centralizados na vertical (mesmo respiro em cima e embaixo) em qualquer largura; o número do item acompanha o centro do texto, seja ele de 1 ou de 3 linhas.
          <b> Barra de ações</b>: legenda das siglas à esquerda; à direita, o aviso “x alterações não salvas · Descartar” e os botões <b>Desfazer</b>, <b>Limpar</b>, <b>Replicar</b>, <b>Imprimir</b> e <b>Salvar</b>. Desfazer volta o último preenchimento (nota, conceito, texto, replicar ou limpar), um passo por clique, até o último Salvar; digitação seguida no mesmo campo conta como um passo; desativado quando não há o que desfazer. As notas não gravam sozinhas: tudo fica em rascunho até Salvar, e trocar de turma/ano com alterações pede Voltar / Descartar e continuar / Salvar e continuar.
          <b> Replicar</b>: pelo ícone no campo, um menu oferece replicar aquela nota para os alunos sem nota naquela avaliação, para todos os alunos cursando ou escolher alunos; o botão da barra abre a janela com avaliação, nota e a lista de alunos (atalhos Sem nota / Todos / Nenhum) e avisa quantas notas serão substituídas. <b>Limpar</b> pergunta quais avaliações (todas ou uma) e vale para os alunos exibidos pela busca/filtro. Bimestre fechado: campos somente leitura e badge “Bimestre fechado”.
        </Spec>
        <h3>Avaliação por conceito (Educação Infantil)</h3>
        <div className="pp-ds__notas">
          <table className="pp-grid pp-grid--conc" data-grade>
            <thead><tr><th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-obs"><b>Obs.</b><small>descritiva</small></th>
              {CONCEITO_INFANTIL.itens.slice(0, 3).map((it, i) => <th key={it.id} className="is-item" title={it.texto}><span className="pp-item"><b>{i + 1}</b><span>{it.texto}</span></span></th>)}
              <th className="is-evol"><b>Visão anual</b><small>1º ao 4º bim.</small></th></tr></thead>
            <tbody><tr>
              <td className="is-num">01</td><td className="is-nome">Alice Moura Lima</td>
              <td className="is-obs"><button type="button" className="pp-obsbtn is-tem" aria-label="Observação"><Icon name="mensagem" size={15} /></button></td>
              {concDemo.map((v, c) => (
                <td key={c} className="is-item"><CampoConceito valor={v} conceitos={CONCEITO_INFANTIL.conceitos} rotulo={`Item ${c + 1}`} linha={0} col={c}
                  onMudar={x => setConcDemo(a => a.map((y, j) => (j === c ? x : y)))} onReplicar={() => toast('Abriria o menu Replicar do conceito.', 'info')} /></td>
              ))}
              <td><span className="pp-evol">{[3, 2, 1, null].map((v, i) => <span key={i} className="pp-evol__b"><Pilula mini c={CONCEITO_INFANTIL.conceitos.find(x => x.v === v)} /></span>)}</span></td>
            </tr></tbody>
          </table>
        </div>
        <div className="pp-ds__row"><LegendaConceitos conc={CONCEITO_INFANTIL} pronto /></div>
        <Spec>
          Usada na Educação Infantil da EM Paulo Freire (disciplina “Diário comum”). Cada coluna é um <b>item avaliado</b>: número centralizado num quadrado cinza-claro e o texto em até 3 linhas (10px); o texto completo aparece no hover. Nº e Nome ficam fixos ao rolar a grade para o lado.
          <b> Campo de conceito</b>: 118×32, mesmo contorno do campo de nota; vazio mostra “Selecione”; escolhido mostra a <b>pílula</b> do conceito — S <code>brand-100</code>/<code>brand-900</code>, AV âmbar <code>#fff6dc</code>/<code>#8a6200</code>, ED verde-azulado <code>#e6f8f4</code>/<code>#1f7a67</code>, ONA <code>--pp-danger-bg</code>/<code>#c42020</code>. Clique abre a lista (pílula + significado + tecla de atalho) e “Limpar (Selecione)”. Com o campo em foco: a letra inicial (S, A, E, O) ou 1–4 escolhem direto, Backspace/Delete limpam, ↑/↓/Enter vão para a criança de cima/baixo, ←/→ para o item ao lado, Alt+↓ abre a lista. No hover, Replicar e Lixeira, como no campo de nota.
          <b> Obs.</b>: botão 30px por criança para a observação descritiva do bimestre — tracejado com lápis quando vazio; verde com balão quando já tem texto. A janela traz contador (2000 caracteres) e a observação do bimestre anterior, que pode servir de base.
          <b> Avaliados</b>: barra de progresso dos itens avaliados (“4/6”) e a quantidade de ONA em vermelho. <b>Visão anual</b>: cada item mostra 4 mini pílulas (1º ao 4º bimestre), que mostram a evolução da criança; clicar abre aquele bimestre.
          <b> Replicar</b>: no menu do campo, também “Os outros itens desta criança” (só os vazios). Pelo botão da barra: <b>Copiar de outro bimestre</b> (itens iguais; conceito vazio na origem não apaga o destino; opção de substituir os já lançados; mostra quantos itens cada criança vai receber) ou <b>Mesmo conceito para várias crianças</b> (item, conceito e lista). Filtros próprios: Precisam de atenção (algum ONA), Sem conceitos, Itens incompletos (já começou, falta algum item), Com avaliação pendente (algum item sem conceito, inclusive quem ainda não tem nenhum), Com faltas. Educação Infantil não reprova: num ano encerrado a situação vira “Promoção Automática”.
        </Spec>
        <h3>Avaliação descritiva (EM Cora Coralina)</h3>
        <div className="pp-ds__notas">
          <table className="pp-grid pp-grid--desc">
            <thead><tr><th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-texto"><b>Avaliação descritiva</b><small>4º bimestre · clique para escrever ou ler</small></th></tr></thead>
            <tbody>
              <tr><td className="is-num">01</td><td className="is-nome">Ana Beatriz Oliveira</td><td className="is-texto">
                <button type="button" className="pp-dtxt is-tem"><span className="pp-dtxt__prev">Ana lê e interpreta tabelas e gráficos de colunas, e organizou com a turma uma pesquisa sobre o lanche preferido da escola. Relaciona décimos e centésimos ao sistema monetário.</span><span className="pp-dtxt__meta"><Icon name="pencil" size={10} /></span></button>
              </td></tr>
              <tr><td className="is-num">02</td><td className="is-nome">Bruno Henrique Santos</td><td className="is-texto">
                <button type="button" className="pp-dtxt"><span className="pp-dtxt__vazio"><Icon name="pencil" size={10} />Escrever a avaliação</span></button>
              </td></tr>
            </tbody>
          </table>
        </div>
        <div className="pp-ds__row">
          <button type="button" className="pp-dbim is-tem"><Icon name="mensagem" size={14} /><span>30 pal.</span></button>
          <button type="button" className="pp-dbim"><Icon name="pencil" size={10} /><span>Pendente</span></button>
          <LegendaDescritiva pronto visao="bimestre" escritas={14} total={27} bim="4º bimestre" />
        </div>
        <div style={{ maxWidth: 560 }}>
          <EditorRico doc="ds" autoFoco={false} valor={descDemo} onMudar={setDescDemo} max={3000} rotulo="Exemplo de avaliação descritiva" placeholder="Como o aluno se desenvolveu neste bimestre..." />
        </div>
        <Spec>
          Usada na EM Cora Coralina: <b>um único texto por aluno e bimestre</b>, sem notas (regra NT-06). <b>Visão bimestre</b>: a coluna “Avaliação descritiva” ocupa o espaço que sobra; com texto, mostra as 2 primeiras linhas e o ícone de editar (sem contador de palavras no campo — a contagem fica no editor); sem texto, botão tracejado “Escrever a avaliação”. Somente consulta (aluno fora de “Cursando” ou bimestre fechado): o texto aparece sem contorno, com ícone de olho, ou “Sem avaliação”.
          <b> Painel lateral</b> (560px): nome e situação do aluno, uma aba por bimestre (bolinha verde = tem texto, âmbar = alterado, cadeado = somente consulta), editor com <b>negrito, itálico, sublinhado, lista com marcadores, lista numerada</b> e “Limpar formatação” (atalhos ⌘/Ctrl+B, I, U), contador de palavras e de caracteres (limite 3.000; colar entra como texto puro). “Ver a avaliação do bimestre anterior” com “Usar como base” quando o texto está vazio. <b>Anterior / Próximo</b> passam para o aluno seguinte da lista exibida sem fechar o painel. O texto entra nas alterações da tela a cada digitação e é gravado no <b>Salvar</b>.
          <b> Visão anual</b>: uma pílula por bimestre — verde com balão e “N pal.” quando escrita, tracejada “Pendente” quando não — e a coluna Escritas (barra x/4). Clicar abre o painel naquele bimestre. Filtros: Sem avaliação, Com avaliação, Bimestres pendentes (só na visão anual), Com faltas. Sem Replicar; Limpar esvazia os textos dos alunos exibidos. Num ano encerrado a situação vem da frequência (Aprovado ou Reprovado por Falta).
        </Spec>
      </Section>

      <Section id="antropometria" title="Antropometria" intro={<>Lançamento de altura, peso, calçado e roupa por aluno e bimestre, com IMC, percentil e diagnóstico calculados na hora e gráfico de evolução com as datas das medições (regras AN-01 a AN-03). Habilitada para todas as turmas. <Derived /></>}>
        <h3>Diagnóstico (IMC por idade e sexo)</h3>
        <div className="pp-ds__row pp-antro">
          {DIAGNOSTICOS.map((d, i) => <DiagChip key={d.id} d={d} pct={[2, 55, 90, 92, 98][i]} />)}
        </div>
        <Spec>
          Pílula 22px com o nome e o percentil (P55). Faixas: abaixo do P3 <b>magreza</b> (âmbar), P3–P85 <b>eutrofia</b> (verde da marca), P85–P97 <b>risco de sobrepeso</b> até 5 anos ou <b>sobrepeso</b> a partir de 5 anos (laranja), acima do P97 <b>sobrepeso</b> até 5 anos ou <b>obesidade</b> (vermelho). A tabela de referência do protótipo é aproximada das curvas da OMS; o sistema real usa a oficial.
          <b> Campo de data</b>: dd/mm/aaaa digitável (as barras entram sozinhas) com botão de calendário (ícone <code>ctx-periodo</code>, o mesmo do Período). O calendário do DS escolhe uma única data: cabeçalho com mês e setas no padrão verde-claro, dias de 32px (selecionado em <code>brand-500</code>, hoje com contorno verde), dias fora do período ou no futuro apagados, rodapé com o intervalo permitido e o botão “Hoje”. Teclado: setas, PageUp/PageDown, Enter e Esc. Ao passar o mouse, o campo mostra o ícone de replicar: a data vai para os alunos sem data, para todos os cursando ou para alunos escolhidos.<b> Replicar (barra de ações)</b>: copia altura, peso, calçado e roupa de um bimestre para os bimestres seguintes que estão abertos (fechados ou que ainda não começaram aparecem desabilitados), com opção de substituir o que já foi lançado; quem não tem data no destino recebe a de hoje. Tudo vira rascunho até salvar.
          <b> Colunas congeladas</b>: Nº e Nome ficam fixos à esquerda e Evolução (ou “IMC no ano”, na visão anual) fixa à direita, com uma linha de separação; o resto rola por baixo.<b> Visão bimestre</b>: Nº, Nome, Situação, Data da medição (campo de data limitado ao bimestre e a hoje; sem data, ao lançar altura ou peso, vale a de hoje — e mudar só a data também conta como alteração), Idade na medição (“13a 5m”), Sexo, Altura (m, 2 casas: digitar 162 → 1,62), Peso (kg, 1 casa: 551 → 55,1), IMC (2 casas, colorido pela faixa), Diagnóstico + percentil, Calçado (inteiro), Roupa (até 20 caracteres) e o botão do gráfico. Os campos seguem o padrão do campo de nota: clique seleciona tudo, Enter desce, setas navegam.
          <b> Validação</b>: altura 0,50–2,20 m, peso 8,0–150,0 kg, calçado 15–48; acima do máximo a tecla é recusada com aviso; abaixo do mínimo a linha fica rosada com “Conferir” no IMC e o <b>Salvar</b> espera a correção (nada é gravado como zero).
          <b> Visão anual</b>: um cartão por bimestre com altura · peso, IMC (ponto na cor da faixa) e a data; “Sem medição” tracejado. Minigráfico do IMC no ano. Clicar num cartão abre aquele bimestre.
          <b> Gráfico de evolução</b>: janela com IMC / Altura / Peso (um eixo por vez), todas as medições do aluno (anos anteriores inclusive) no eixo de datas, faixas de referência P3/P85/P97 no IMC, ponto cheio para o ano atual, tooltip com data, bimestre, idade, valor e diagnóstico, e a tabela de medições logo abaixo. No rodapé da janela, <b>Imprimir</b> (botão verde-claro, à esquerda de Fechar) imprime só a janela: gráfico da medida escolhida e tabela, sem os botões.
        </Spec>
      </Section>

      <Section id="relatorios" title="Relatórios" intro={<>Cada relatório ganhou uma tela própria, aberta pelo submenu <b>Relatórios</b>. No sistema atual eles ficavam escondidos no botão “Imprimir” de cada aba (regras FR-10, PL-09, NT-12, AT-09 e RA-01 a RA-03). O PDF de cada um será desenhado na próxima etapa. <Derived /></>}>
        <div className="pp-ds__reltela">
          <RelatorioPage key={relAtivo} rel={(RELATORIOS.find(r => r.key === relAtivo)?.key ?? 'rel-diario')} ctx={{ ano: '2026', unidadeId: 'ml', turmaId: '5c', disciplinaId: 'mat', periodoId: 'b4' }} setCtx={() => {}} />
        </div>
        <p className="pp-ds__nota">Troque o relatório pelo exemplo de submenu em “Menu lateral”.</p>
        <Spec>
          <b>Estrutura:</b> no topo, o título padrão <b>Relatórios</b> com a frase “Escolha os parâmetros e clique em Gerar para emitir o relatório.” à esquerda e o contexto (ano, escola, turma, disciplina, período) à direita, igual em todas as telas de relatório. No container: o <b>nome do relatório</b> aberto no menu (ex.: “Plano Educacional Individualizado (PEI)”; a descrição aparece ao passar o mouse) (Bold 13, 14px × 20px) com um filete <code>border</code> de borda a borda logo abaixo, e o formulário ocupando toda a largura (sem quadro de resumo ao lado).
          <b> Linhas do formulário:</b> rótulo Regular 12 (sem negrito) numa coluna de 220px, centralizado na altura do controle e sem descrição embaixo (a explicação, quando existe, aparece ao passar o mouse no rótulo); controle à direita; sem filete entre as linhas (10px de respiro acima e abaixo de cada uma). Escolhas de 2 a 4 opções usam o seletor segmentado; 5 ou mais (tipo do plano, modelo da ficha) usam o select com uma dica por opção. Campos condicionais aparecem só quando fazem sentido (o mês só com “Um mês”; a forma do planejamento só no modelo Planejamento; disciplinas some nos tipos unificados).
          <b> Disciplinas:</b> caixinhas em pílula; se o professor leciona só uma disciplina na turma, ela vem marcada e travada. <b>Intervalo de datas</b> (Plano de aula): dois campos de data com atalhos “Esta semana”, “Este mês” e o bimestre; a data final não pode ser anterior à inicial.
          <b> Alunos:</b> lista com caixinhas, contador “Marcados X de Y” e atalhos Só cursando · Todos · Nenhum. Começa com os alunos cursando marcados.
          <b> Barra de ações:</b> só os botões, à direita, sem texto de instrução: <b>Limpar</b> (volta aos padrões; habilitado só quando algo mudou) e <b>Gerar</b> (desabilitado com filtro incompleto ou com erro; o motivo aparece ao passar o mouse). Gerar não mexe no filtro da tela.
          <b> Educação Integrativa</b> (PEI, Pedagógico, Parecer descritivo, AEE; no menu sem a palavra “Relatório”): uma <b>grade</b> com os alunos do público de cada relatório (Nº, nome com as marcações AEE · Inclusão · Deficiência · Laudo em investigação, e matrícula) e uma coluna por bimestre (no PEI, uma só, do ano). Em cada célula, um botão redondo de 30px: <b>lápis</b> (fundo <code>brand-75</code>, borda <code>brand-300</code>) quando o relatório já existe, para editar; <b>+</b> (borda tracejada) quando ainda não existe, para criar do zero. A coluna do bimestre que vai ser emitido fica destacada. A caixinha à esquerda marca quem entra na emissão; no Pedagógico e no Parecer, quem não tem o bimestre preenchido fica desabilitado.
          <b> Preenchimento</b> (painel lateral): campos definidos pelo município, na ordem configurada. Texto em <b>caixa de texto simples</b> (sem barra de formatação), com contador de 2.000 caracteres; múltipla seleção em pílulas, com opção que desmarca as outras (“Não realizou”, “Não realiza acompanhamento”); seleção única em caixinha. Pedagógico e Parecer: “Utiliza medicamentos? Se sim, qual?”, “Desenvolvimento e habilidades do estudante: habilidades escolares”, “Quais comportamentos a criança tem apresentado e quais intervenções foram realizadas?”, “Realizou triagem pela Secretaria Municipal de Educação” e “Realiza acompanhamento com multiprofissionais”. Obrigatórios têm * e, ao salvar vazios, ficam em vermelho, com a contagem no rodapé. Fechar com alterações pergunta antes.
          <b> Sem campos configurados</b> (hoje o AEE): a tela avisa numa faixa amarela logo abaixo da grade (depois da legenda), e o painel mostra um estado vazio explicando que a Secretaria ainda não configurou os campos, só com o botão Voltar.
        </Spec>
      </Section>
      <Section id="biblioteca" title="Acervo Digital" intro={<>Repositório de documentos e links para os professores (antes “Atividades Extras” e depois “Biblioteca”). Pastas, miniaturas ou lista, busca e filtros, links de compartilhamento. Arquivos fictícios. <Derived /></>}>
        <h3>Selos de tipo e miniaturas</h3>
        <div className="pp-ds__row">
          {(Object.keys(TIPOS) as TipoArq[]).map(t => {
            const a = ARQUIVOS_INICIAIS.find(x => x.tipo === t)!;
            return (
              <div key={t} className="pp-ds__demo pp-ds__demo--center" style={{ width: 190 }}>
                <div className="pp-bib__thumb" style={{ width: 170, height: 120, margin: 0 }}><Miniatura a={a} /></div>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><TipoSelo tipo={t} />{TIPOS[t].rotulo}</span>
              </div>
            );
          })}
        </div>
        <Spec>
          Selo 18px, Extra Bold 9, branco sobre a cor do tipo: DOC <code>#3f73d9</code>, PPT <code>#d9692b</code>, XLS <code>#23864f</code>, PDF <code>#d23c3c</code>, IMG <code>#8752c6</code>, LINK <code>#0e7490</code> (ícone de corrente). Cor só identifica o tipo; o selo sempre traz a sigla.
          Miniatura desenhada por tipo (página com título e linhas, planilha, slide 16:9, ilustração, cartão do site com inicial e domínio); imagens enviadas mostram a própria foto.
        </Spec>
        <h3>Tela</h3>
        <div className="pp-ds__reltela" style={{ height: 760 }}><BibliotecaPage /></div>
        <Spec>
          Topo: título “Acervo Digital” e as ações <b>Nova pasta</b> (secundário) e <b>Adicionar</b> (primário). Barra do container: busca, filtros <b>Tipo · Pessoas · Modificado</b> e o par <b>Miniaturas / Lista</b> (mesmo par de alternância da Agenda; a escolha fica salva no navegador).
          Abaixo, a trilha de pastas (Acervo Digital › pasta › subpasta) e a ordem (Nome ou Modificado, ↑↓). Com busca ou filtro, a procura vale para o Acervo Digital todo e cada resultado mostra a pasta onde está.
          <b> Miniaturas:</b> pastas em cartões compactos (ícone, nome, nº de itens, ⋯) e arquivos em cartões com selo, nome, ⋯ e miniatura de 150px. <b>Lista:</b> Nome (com o domínio nos links), Autor, Modificado, Tamanho, Compartilhar e ⋯.
          Menu ⋯: Abrir, Compartilhar, Copiar link (se já compartilhado), Baixar / Abrir o site e Excluir (só para quem enviou). Bolinha com corrente = item compartilhado por link.
          <b> Abrir</b> mostra a prévia grande com autor, data, tamanho (ou endereço) e o estado do compartilhamento. <b>Compartilhar</b>: campo para buscar usuários do sistema por nome ou e-mail (setas + Enter adicionam), lista <b>Pessoas com acesso</b> (quem enviou primeiro, demais com × para remover) e <b>Quem pode abrir o link</b> (título em negrito, separado da lista por um filete na largura do conteúdo): Restrito (só as pessoas da lista), Portal do Aluno (os alunos abrem pelo portal deles) ou Qualquer pessoa. Criar copia o link na hora; depois dá para alterar ou desativar.
          <b> Adicionar</b>: “Arquivo ou imagem” (arrastar ou escolher; DOC/DOCX, PPT/PPTX, XLS/XLSX, PDF, JPG/PNG; máximo de 1 MB por arquivo; outros formatos e arquivos maiores são recusados com aviso) ou “Link de site” (endereço e título opcional), e a pasta de destino (combo que abre para cima e para a 15px do topo do corpo da modal).
        </Spec>
      </Section>

      <Section id="conta" title="Conta" intro={<>Escolha do perfil de acesso e telas do menu ⋯ do cartão do usuário: <b>Meus dados</b>, <b>Alterar senha</b> e <b>Tutoriais</b>; e a caixa de entrada <b>Notificações</b>, aberta pelo sino. Abrem como abas, uma só de cada (clicar de novo volta para a aba aberta). Mesmo esqueleto dos Relatórios. Dados fictícios. <Derived /></>}>
        <h3>Perfis de acesso: Professor e Coordenador</h3>
        <div className="pp-ds__reltela" style={{ height: 440, position: 'relative', overflow: 'hidden', transform: 'translateZ(0)' }}><EscolhaPerfil nome="Ana" perfis={['professor', 'coordenador']} onAcessar={() => {}} /></div>
        <Spec>
          O Portal da Educação reúne dois sistemas: o <b>Portal do Professor</b> e o <b>Portal do Coordenador</b>. Quem tem <b>um perfil só</b> entra direto nele; quem é <b>Professor e Coordenador</b> vê, logo depois do login, o menu e a área de conteúdo vazios, a tela escurecida e esta <b>modal de escolha</b> (520px, não fecha por Esc nem clicando fora).
          Dois cartões lado a lado (um embaixo do outro no celular): círculo 56px <code>brand-75</code> com o ícone do perfil, nome e uma linha de descrição; borda 1,5px <code>border</code>, raio 12. Marcado: borda <code>brand-500</code>, fundo <code>brand-75</code> e o check verde no canto. <b>Acessar</b> só ativa depois de escolher (duplo clique no cartão também entra).
          <b> Trocar de perfil</b>: no menu ⋯ do usuário, acima de Meus dados, “Acessar como:” (11px, <code>text-muted</code>), o perfil atual em caixa alta (13px, negrito, <code>brand-900</code>) e o botão de <b>setas opostas</b> (32px, borda, ícone <code>brand-600</code>) que troca na hora para o outro perfil; um filete separa das demais opções. As abas abertas fecham (perguntando antes se algo não foi salvo) e um aviso confirma o perfil. Só aparece para quem tem os dois perfis.
          Protótipo: usuário <code>professor</code> entra só como Professor; usuário <code>coordenador</code> tem os dois perfis (senha qualquer). O Portal do Coordenador por enquanto tem só o Início, em construção.
        </Spec>
        <h3>Meus dados</h3>
        <div className="pp-ds__reltela" style={{ height: 760 }}><MeusDadosPage /></div>
        <Spec>
          Duas seções com título em caixa alta <code>brand-700</code>: <b>Dados pessoais</b> e <b>Dados escolares</b>. <b>Grade de 12 colunas</b> (espaço de 16px), rótulo em cima do campo (36px de altura); cada campo ocupa algumas colunas e fica ao lado do anterior até a linha encher, então desce: Nome completo 6 · Usuário 3 · CPF 3 / E-mail 6 · Telefone 3; em cada escola, Nome 4 · Turmas 5 · Disciplinas 3. Até 1100px os campos de 3 a 5 colunas viram meia linha (6); no celular, linha inteira. Texto longo termina em reticências e aparece inteiro ao passar o mouse.
          <b> Campo bloqueado</b> (só muda pelo sistema da secretaria): fundo <code>neutral-125</code>, borda <code>neutral-200</code>, texto <code>neutral-700</code> e cadeado à direita; dica ao passar o mouse. Nome completo, Nome de usuário, CPF e todos os dados escolares.
          <b> Campo aberto</b>: E-mail (validado) e Telefone (máscara (00) 00000-0000). Erro: borda avermelhada com anel e a mensagem embaixo.
          <b> Dados escolares</b>: aviso cinza com cadeado (“vêm da lotação feita pela secretaria”) e um <b>fieldset por escola</b> (legenda “Escola 1”, “Escola 2”…; borda 1px, raio 10) com Nome da escola, Turmas (com turno) e Disciplinas.
          Barra de ações: “Alterações não salvas” à esquerda; <b>Cancelar</b> (volta ao que estava salvo; desativado sem alterações) e <b>Salvar</b> (desativado sem alterações ou com erro). Fechar a aba com alterações pergunta antes, como nas outras telas.
        </Spec>
        <h3>Alterar senha</h3>
        <div className="pp-ds__reltela" style={{ height: 460 }}><AlterarSenhaPage /></div>
        <Spec>
          Senha atual (já preenchida), Nova senha e Confirmar nova senha, todos com o <b>olho</b> para mostrar/ocultar (o mesmo do login, <code>brand-600</code>, área de clique 30px).
          Regras abaixo da nova senha, marcadas em verde quando atendidas: pelo menos 8 caracteres · letras e números · diferente da senha atual. Confirmação diferente mostra “As senhas não conferem.”.
          <b>Salvar</b> só ativa com tudo certo (o motivo aparece ao passar o mouse); <b>Cancelar</b> limpa a nova senha e a confirmação.
        </Spec>
        <h3>Tutoriais</h3>
        <div className="pp-ds__reltela" style={{ height: 760 }}><TutoriaisPage /></div>
        <Spec>
          Barra do container: busca (título e descrição) e chips de assunto <b>Todos</b> (marcado ao abrir) · Agenda · Plano de Aula · Avaliação Notas · Avaliação Conceitos · Relatórios, cada um com a contagem (mesmo chip dos Alertas do Início).
          Grade de miniaturas 16:9 (mínimo 240px por coluna): capa com a cor do assunto (Agenda verde-azulado, Plano de Aula oliva, Notas âmbar, Conceitos azul, Relatórios roxo), ícone do menu em marca-d’água, assunto em caixa alta, título, botão play branco e duração; embaixo, título e descrição. Hover: a capa sobe 2px com sombra e o play cresce. <b>Animação ao filtrar ou buscar</b>: o chip marcado acende e apaga em fade (0,3s); os vídeos que saem apagam em fade no lugar onde estavam (0,26s, encolhendo a 90%), os que continuam deslizam da posição antiga para a nova (0,52s, de lado, na diagonal ou na vertical conforme o caminho) e os que entram aparecem em fade um após o outro (0,36s, 45ms de intervalo). Com “reduzir movimento” ligado no sistema, sem animação.
          Clique abre o vídeo do YouTube numa <b>modal</b> de 880px (título, assunto · duração), com o player 16:9 (<code>youtube-nocookie</code>, toca ao abrir). Os vídeos ainda são provisórios.
        </Spec>
        <h3>Notificações</h3>
        <div className="pp-ds__reltela" style={{ height: 620 }}><NotificacoesProvider onVerTodas={() => {}}><NotificacoesPage /></NotificacoesProvider></div>
        <Spec>
          <b>Sino (janela suspensa)</b>: mostra <b>só as não lidas</b>, com o contador (pílula <code>brand-500</code>) ao lado do título; à direita, o link <b>Ver todas notificações</b>, que abre a tela Notificações (aba “Notificações”, ícone do sino, uma só). Clicar numa mensagem abre direto a modal, sem abrir a tela. Sem não lidas: “Nenhuma notificação não lida.” O ponto vermelho do sino some quando tudo está lido.
          <b> Tela (caixa de entrada)</b>: barra com a caixa “selecionar todas” (traço quando só parte está marcada), chips <b>Todas · Não lidas</b> com contagem, e à direita os contadores “N mensagens · N não lidas” e o link <b>Marcar todas como lidas</b> (cinza quando não há o que marcar). Com seleção, os chips dão lugar a “N selecionadas”, <b>Marcar como lida</b> (ou <b>Marcar como não lida</b>, se todas já estão lidas) e <b>Excluir</b>.
          Uma linha por mensagem (46px): caixa de seleção · bolinha · remetente (200px) · <b>título</b> — resumo · quando (data completa ao passar o mouse). Não lida: fundo branco, bolinha <code>brand-500</code>, remetente e título em negrito e “quando” em <code>brand-700</code>; lida: fundo <code>#fafbf7</code> e texto cinza. Selecionada: <code>brand-75</code>.
          <b> Modal da mensagem</b> (560px): título, remetente · data e hora, a mensagem inteira; rodapé com Excluir (avermelha no hover) à esquerda de Fechar. Mensagem com ação (ex.: <b>documento compartilhado no Acervo Digital</b>): cartão do arquivo (ícone de pasta, nome e caminho) abaixo do texto, o <b>link do compartilhamento</b> num campo (o mesmo do Acervo) com <b>Copiar link</b> à direita, e no rodapé Excluir · <b>Abrir no Acervo Digital</b> (secundário) · <b>Fechar</b> (primário, verde, na ponta direita). Abrir no Acervo abre uma aba do Acervo já na pasta do arquivo, com a prévia aberta. Abrir marca como lida.
          <b> Excluir</b> sempre pede confirmação (“Excluir notificação?” / “Excluir N notificações?”, ícone de lixeira, aviso “Esta ação não pode ser desfeita.”, botões Cancelar e Excluir em vermelho).
        </Spec>
      </Section>

      <Section id="login" title="Login" intro={<>Tela de entrada (<code>#/login</code>; “Sair” no menu do usuário volta para ela). Mesmo desenho do login do Zarpi, nas cores e na fonte do Portal. <Derived /></>}>
        <div className="pp-ds__row pp-ds__row--top">
          <figure className="pp-ds__login-fundo"><img src={fundoLogin} alt="Fundo do login: cena 3D isométrica com livros, play de vídeo, fone de áudio, A+, capelo, lápis, prancheta e calendário ligados por fluxos, em tons suaves" /><figcaption>Fundo · <code>bg-login-portal-prof1.png</code>: cena 3D de educação em tons suaves, clareando no centro e esverdeando no canto inferior direito; <code>cover</code>, 2560px</figcaption></figure>
          <Spec>
            <b>Bloco:</b> cartão branco (400px) e banner de eventos (371 × 536, altura do cartão) colados, raio 20, sombra <code>0 8 20 rgba(0,0,0,.15)</code>; inclina em 3D com o mouse (até 8°) e um brilho <code>brand-300</code> desfocado fica atrás do canto superior esquerdo. Entra subindo 16px em fade.
            <b> Cartão:</b> logo horizontal 240px; frase entre dois filetes que vão até a borda: “Aulas, planejamentos, avaliações e relatórios em um só lugar.” (12px, <code>brand-900</code>).
            Campos de 38px, raio 6, rótulo 13 Semibold; vazio com fundo <code>#f9fbf1</code>, hover/foco <code>brand-400</code> com anel lima. Senha com olho para mostrar.
            <b> Usuário Centi:</b> o clique na logo do Portal (atalho da equipe; outro clique fecha) ou um e-mail <code>@centi.com.br</code> abre deslizando o campo <b>Professor</b>, já com o cursor nele, (selo “Acesso Centi”), obrigatório, para entrar no ambiente daquele professor.
            Erro em itálico 11px vermelho abaixo dos campos, que ficam com borda vermelha.
            <b> Ações:</b> “Lembrar acesso” e “Esqueci minha senha”; ENTRAR (41px, pílula <code>brand-600</code>, hover <code>#698005</code>) sobre a faixa <code>#ebf7b9</code> do pé do cartão; “Entrar com Google” contornado.
            <b> Banner:</b> carrossel que troca a cada 6s (pausa com o mouse), setas no hover e bolinhas. Abaixo de 860px o banner sai e o cartão fica sozinho.
            <b> Selo Centi:</b> 20px abaixo do bloco, centralizado: “Este portal está integrado ao Sistema Centi.” (10px, <code>#393f16</code>, igual aos créditos do rodapé) e, embaixo, a logo da Centi com 104px, 8px entre os dois. Cabe em 1280×720 mesmo com o campo Professor.
          </Spec>
        </div>
        <h3>Esqueci minha senha</h3>
        <Spec>
          “Esqueci minha senha” troca o login pela <b>caixa de recuperação</b> sem sair da tela: o bloco do login (cartão + banner) desliza 180px para a esquerda e some (0,45s); a caixa entra 240px pela direita e para no centro (0,5s, 0,1s depois). <b>Voltar</b> faz o caminho inverso e devolve o foco ao link.
          A caixa tem a largura do cartão de login (400px) e não traz banner: logo, título <b>RECUPERAÇÃO DE SENHA</b> entre filetes, texto pedindo um usuário válido, campo <b>Usuário</b> (já com o que foi digitado no login), botões <b>VOLTAR</b> (contorno) e <b>REDEFINIR SENHA</b> (primário) e, abaixo, <b>Entrar com Google</b> sobre a faixa verde.
          Usuário inválido: borda e mensagem em vermelho. Válido: modal pequena “E-mail enviado” com o endereço mascarado — 1ª e última letra antes do @ e o domínio inteiro (ex.: <code>i*********r@gmail.com</code>); <b>OK</b> fecha a modal e volta ao login com o usuário preenchido.
        </Spec>
      </Section>
      <Section id="feedback" title="Controles e feedback">
        <div className="pp-ds__row">
          <Switch label="Conteúdo ministrado" checked={sw} onChange={setSw} />
          <Segmented label="Frequência" value={seg} onChange={setSeg} options={[{ value: 'p', label: 'Presente' }, { value: 'f', label: 'Faltou', tone: 'danger' }]} />
          <span className="pp-tag pp-tag--ok">Tudo em dia</span>
          <span className="pp-tag pp-tag--danger">3 pendências</span>
          <span className="pp-chip pp-chip--agora">Aula em andamento</span>
          <Button variant="secondary" onClick={() => toast('Exemplo de confirmação.')}>Mostrar toast</Button>
        </div>
        <Spec>Switch, seletor Presente/Faltou, tags, chips e toast <Derived /> — usados no painel da aula.</Spec>
        <h3>Radio <Derived /></h3>
        <div className="pp-ds__row">
          <RadioGroup label="Exemplo de radio" value={radio} onChange={setRadio} options={[{ value: 'sel', label: 'Mostrar apenas selecionados' }, { value: 'tudo', label: 'Mostrar tudo' }]} />
          <RadioGroup label="Exemplo de radio desabilitado" disabled value="sel" onChange={() => {}} options={[{ value: 'sel', label: 'Desabilitado' }]} />
        </div>
        <Spec>Bolinha de 18px, fundo branco e borda 1,5px <code>neutral-300</code>; marcado: miolo <code>brand-500</code> (12px) com animação curta. Hover: borda <code>brand-500</code> e fundo <code>brand-75</code>. Foco pelo teclado com o anel de foco padrão. Desabilitado: fundo <code>neutral-125</code>, texto <code>neutral-450</code>. Texto 12px, 18px entre opções.</Spec>
      </Section>
    </div>
  );
}
