import { useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@portal/components/Icon';
import { Button, IconButton, RadioGroup, SearchField, Segmented, Select, Switch, TextField } from '@portal/components/controls';
import { LessonCard, LessonSummaryCard, StatusRow } from '@portal/components/LessonCard';
import { iconData, type IconName } from '@portal/lib/icons';
import { addDays, gerarAulas, startOfWeek, statusDaAula, TODAY, type Aula } from '@portal/lib/agenda';
import { AgendaBar, YearView } from '@portal/pages/AgendaPage';
import { ArvorePlano, MatrizPainel, StatusValidacao } from '@portal/pages/PlanejamentosPage';
import { PageTabs, type Aba } from '@portal/components/layout';
import { ContextoModal, ContextoPagina, type Contexto } from '@portal/components/contexto';
import { cadeia, matrizDa, ordenar, subarvore } from '@portal/lib/planejamento';
import { useToast } from '@portal/components/overlays';
import logoPortal from '@portal/assets/logo-portal.svg';
import logoSimbolo from '@portal/assets/logo-portal-simbolo.svg';
import logoCenti from '@portal/assets/logo-centi.svg';

export const SECOES: [string, string][] = [
  ['marca', 'Marca'], ['cores', 'Cores'], ['tipografia', 'Tipografia'], ['medidas', 'Raios e espaços'], ['icones', 'Ícones'],
  ['campos', 'Campos de texto'], ['selects', 'Selects'], ['botoes', 'Botões'], ['menu', 'Menu lateral'], ['abas', 'Abas e contexto'], ['aula', 'Card de aula'], ['visoes', 'Visões da agenda'], ['planejamentos', 'Planejamentos'], ['feedback', 'Controles e feedback'],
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
    ['--pp-nav-slot', '#eef7dc', 'Fundo da fenda'], ['--pp-nav-slot-hover', '#e4f1c8', 'Subitem · hover'], ['--pp-nav-slot-active', '#d9eab0', 'Subitem ativo'],
  ] },
  { grupo: 'Semânticas', itens: [
    ['--pp-success', '#5ed200', 'Concluído'], ['--pp-danger', '#fb2f2f', 'Pendente'], ['--pp-reject', '#8e44d6', 'Plano rejeitado'], ['--pp-reject-text', '#5b2a91', 'Texto rejeitado'], ['--pp-reject-border', '#c9a8ee', 'Borda rejeitado'], ['--pp-reject-bg', '#f5eefd', 'Fundo rejeitado'], ['--pp-now', '#32c0a3', 'Aula agora'], ['--pp-now-text', '#95ffe9', 'Texto sobre "agora"'], ['--pp-now-accent', '#d2ff12', 'Marcador sobre "agora"'],
  ] },
];

const TIPO: [string, string, number, number, string][] = [
  ['Número do dia', '20', 20, 700, '14'],
  ['Título da página', '16', 16, 700, 'Agenda'],
  ['Menu / campo', '14', 14, 700, 'Planejamentos'],
  ['Corpo pequeno', '12', 12, 400, 'Acompanhe toda a grade de aulas, lance presença e conteúdos.'],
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
  const [filtro, setFiltro] = useState('');
  const [sw, setSw] = useState(true);
  const [seg, setSeg] = useState<'p' | 'f'>('p');
  const [radio, setRadio] = useState<'sel' | 'tudo'>('sel');
  const [pressed, setPressed] = useState<'a' | 'b'>('b');
  const [subAberto, setSubAberto] = useState(true);
  const [subAtivo, setSubAtivo] = useState('grade');
  const [ano, setAno] = useState(TODAY.getFullYear());
  const matrizDemo = useMemo(() => matrizDa('ml', '5c', 'mat').matriz!, []);
  const [topicosDemo, setTopicosDemo] = useState<string[]>(() => cadeia(matrizDemo, 'b5-3-1-EF05MA14'));
  const [recolhidosDemo, setRecolhidosDemo] = useState<Set<string>>(new Set());
  const aulaFake = (plano: Aula['plano']) => ({ id: 'x', data: '2026-11-24', ordem: 1, plano } as Aula);
  const [abasDemo, setAbasDemo] = useState<Aba[]>([
    { id: 'a1', rota: 'agenda', n: 1 }, { id: 'p1', rota: 'planejamentos', n: 1 }, { id: 'p2', rota: 'planejamentos', n: 2 },
    { id: 'n1', rota: 'notas', n: 1 }, { id: 'g1', rota: 'grade', n: 1 }, { id: 'r1', rota: 'relatorios', n: 1 }, { id: 'x1', rota: 'atividades', n: 1 },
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
        <p>Tokens e componentes do Portal do Professor, extraídos das artboards <b>Guidelines</b> e <b>Agenda1</b> do arquivo Portal Prof.fig. Os componentes desta página são os mesmos usados no Portal. Itens com o selo <Derived /> foram propostos para completar estados que ainda não existem no Figma.</p>
      </header>

      <Section id="marca" title="Marca">
        <div className="pp-ds__brand">
          <figure><div className="pp-ds__brand-box"><img src={logoPortal} alt="Portal do Professor, versão completa" style={{ height: 40 }} /></div><figcaption><b>Logo completo</b><small>Menu lateral aberto · altura 40px</small></figcaption></figure>
          <figure><div className="pp-ds__brand-box"><img src={logoSimbolo} alt="Portal do Professor, símbolo" style={{ height: 30 }} /></div><figcaption><b>Símbolo</b><small>Menu lateral recolhido · altura 30px · favicon</small></figcaption></figure>
          <figure><div className="pp-ds__brand-box"><img src={logoCenti} alt="Centi" style={{ height: 16 }} /></div><figcaption><b>Assinatura Centi</b><small>Rodapé · altura 16px</small></figcaption></figure>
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
        <Spec>Espaçamento em base 4 (<code>--pp-space-1…8</code> = 4, 8, 12, 16, 20, 24, 32). Alturas: controles 34px, campos 40px, item de menu 46px, barra do topo 70px, menu lateral 260px (72px recolhido).</Spec>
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
            <Spec>Contexto (com filete lima de 3px e ícone). Teclado: ↓ abre, ↑↓ navega, Enter escolhe, Esc fecha.</Spec>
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
            <button type="button" className="pp-nav__item"><Icon name="nav-planejamentos" size={16} className="pp-nav__icon" /><span className="pp-nav__label">Planejamentos</span></button>
            <button type="button" className="pp-nav__item is-active"><Icon name="nav-agenda" size={16} className="pp-nav__icon" /><span className="pp-nav__label">Agenda</span></button>
            <button type="button" className="pp-nav__item is-parent-open"><Icon name="nav-avaliacoes" size={16} className="pp-nav__icon" /><span className="pp-nav__label">Avaliações</span><Icon name="chevron-down" size={9} className="pp-nav__chev is-open" /></button>
          </div>
          <Spec>Item: 46px, raio 8, texto Bold 14 <code>neutral-700</code>, ícone <code>brand-600</code>. Ativo: fundo <code>brand-100</code>, filete de 4×20px <code>brand-400</code>, texto <code>brand-700</code>. Grupo aberto: mesmo fundo, seta girada. Passe o mouse para ver o hover <Derived />.</Spec>
        </div>
        <h3>Submenu em fenda <Derived /></h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__subdemo">
            <ul className="pp-nav">
              <li>
                <button type="button" className={`pp-nav__item ${subAberto ? 'is-parent-open' : 'is-active'}`} aria-expanded={subAberto} onClick={() => setSubAberto(o => !o)}>
                  <Icon name="nav-avaliacoes" size={16} className="pp-nav__icon" /><span className="pp-nav__label">Avaliações</span>
                  <Icon name="chevron-down" size={9} className={`pp-nav__chev ${subAberto ? 'is-open' : ''}`} />
                </button>
                <div className={`pp-nav__slot ${subAberto ? 'is-open' : ''}`} aria-hidden={!subAberto}>
                  <div className="pp-nav__slot-inner">
                    <ul className="pp-nav__sub" aria-label="Submenu Avaliações">
                      {[['notas', 'Notas e conceitos'], ['grade', 'Grade de notas'], ['antropometria', 'Antropometria']].map(([k, l]) => (
                        <li key={k}><button type="button" tabIndex={subAberto ? undefined : -1} className={`pp-nav__subitem ${subAtivo === k ? 'is-active' : ''}`} onClick={() => setSubAtivo(k)}>{l}</button></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
              <li><button type="button" className="pp-nav__item"><Icon name="nav-relatorios" size={16} className="pp-nav__icon" /><span className="pp-nav__label">Relatórios</span></button></li>
            </ul>
          </div>
          <Spec>
            Clique em <b>Avaliações</b> para abrir e fechar. O submenu abre uma <b>fenda</b> entre o item-pai e o seguinte: faixa <code>nav-slot</code> de borda a borda do menu, sem sombra.
            Uma linha vertical de 2px <code>brand-400</code>, alinhada ao centro do ícone do pai, fica recuada 18px do topo e da base da fenda.
            Subitens: 38px, Semibold 13, texto alinhado aos títulos do menu; hover <code>nav-slot-hover</code>, ativo <code>nav-slot-active</code> com texto <code>brand-900</code> (a linha passa por cima do destaque).
            Animação: altura e opacidade em <code>--pp-dur-slow</code> (280ms) com <code>--pp-ease</code>; a seta gira junto. Com “reduzir movimento” ativo, abre sem animação. Fechado, os subitens saem da ordem do Tab.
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
            Abre acima do botão de três pontos no rodapé do menu lateral (contorno <code>brand-500</code>). Janela branca, raio 8, borda <code>border</code>, sombra <code>shadow-pop</code>, padding 6, largura mínima 180.
            Opções: 13px, texto <code>text</code>, ícone 16px <code>icon</code> com 10px de espaço; hover <code>brand-75</code>. <b>Sair</b> usa a mesma cor das demais, separado por um filete.
            Ícones: <code>menu-dados</code>, <code>menu-senha</code>, <code>menu-tutoriais</code>, <code>menu-sair</code>. Fecha ao escolher uma opção ou clicar fora.
          </Spec>
        </div>
        <h3>Recolher e expandir</h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__collapse-demo">
            <div className="pp-ds__collapse-open">
              <img src={logoPortal} alt="" style={{ height: 40 }} />
              <IconButton variant="plain" icon="sidebar-collapse" iconSize={20} label="Recolher menu" className="pp-sidebar__collapse" />
            </div>
            <small>Aberto · 260px</small>
          </div>
          <div className="pp-ds__collapse-demo">
            <div className="pp-ds__collapse-closed">
              <img src={logoSimbolo} alt="" style={{ height: 30 }} />
              <IconButton variant="plain" icon="sidebar-collapse" iconSize={20} label="Expandir menu" className="pp-sidebar__collapse is-expand" />
              <Icon name="nav-inicio" size={16} className="pp-nav__icon" />
              <span className="pp-ds__collapse-active"><Icon name="nav-agenda" size={16} className="pp-nav__icon" /></span>
              <Icon name="nav-planejamentos" size={16} className="pp-nav__icon" />
            </div>
            <small>Recolhido · 72px</small>
          </div>
          <Spec>O ícone <code>sidebar-collapse</code> (20px, de <code>_arquivos/ico-recolher-menu.svg</code>) fica ao lado do logo. Recolhido, o logo vira o símbolo, o ícone é espelhado (seta para a direita) e desce para o lugar do campo de filtro. Os itens mostram só o ícone, com o nome no tooltip.</Spec>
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
          <b> Início</b> (casinha) fica fixo à esquerda e nunca fecha. Aba: 40px, ícone da seção + nome + ×.
          <b> Abas coladas</b>: só os cantos que não encostam em outra aba são arredondados (raio 6). Início sozinho tem os 4 cantos redondos; com abas à direita, os da direita ficam retos. A última aba tem os cantos da direita redondos; as do meio, todos retos.
          Normal: branca, borda <code>neutral-250</code>, ícone <code>neutral-450</code>. Hover: borda <code>brand-500</code>, texto <code>brand-700</code>, × num quadrado <code>brand-75</code>. Ativa: fundo <code>brand-500</code>, texto branco, × num quadrado <code>brand-75</code>.
          Fechar a aba ativa leva para a vizinha da direita (ou da esquerda; sem abas, Início). A fila rola na horizontal; as <b>sombras em degradê branco</b> (44px) aparecem só nas pontas da fila quando há abas escondidas daquele lado — não cobrem Início, setas nem o botão de janela.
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
          O botão ⇄ (sólido <code>brand-500</code>, hover verde-escuro) fica colado à direita da caixa, quadrado e na mesma altura (48px), só com os cantos da direita arredondados. Ele abre a janela <b>“Onde você quer trabalhar?”</b>: selects de Ano letivo, Período, Escola, Turma e Disciplina (cada um habilita o seguinte) e, abaixo de “Suas turmas” (com uma linha até a borda direita dos campos), atalhos com as turmas do professor. “Aplicar” só habilita com tudo escolhido.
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
          <AgendaBar tag="Todas as minhas escolas" aulas={17} pendencias={11} comPendencia />
        </div>
        <small className="pp-ds__caption">Várias escolas</small>
        <div className="pp-panel pp-ds__bardemo">
          <AgendaBar tag="EM Monteiro Lobato" aulas={15} pendencias={10} comPendencia={false} onTrocarEscola={() => toast('Abriria a janela “Escolha a escola:” para trocar de escola.', 'info')} />
        </div>
        <small className="pp-ds__caption">Uma escola · com a badge da escola</small>
        <Spec>
          Sempre fixa no rodapé do painel da agenda, em qualquer visão (Semana, Mês, Ano) e estado (várias escolas, uma escola ou nenhuma escola escolhida); o conteúdo rola acima dela. Fundo branco, filete superior <code>neutral-200</code>, mínimo 48px.
          Esquerda: tag do escopo, total de aulas e pendências (ou “Tudo em dia”). Direita: <b>Legenda:</b> seguida das cores; o item “Com pendência” aparece nas visões Mês e Ano e na Semana em “várias escolas” (onde o card resumido usa o ponto vermelho).
          No celular, a legenda desce para a linha de baixo.
        </Spec>
        <h3>Badge da escola</h3>
        <div className="pp-ds__row pp-ds__row--top">
          <div className="pp-ds__demo pp-ds__demo--center">
            <button type="button" className="pp-tag pp-tag--escola" onClick={() => toast('Abriria a janela “Escolha a escola:” para trocar de escola.', 'info')}>EM Monteiro Lobato<Icon name="swap" size={11} /></button>
            <Spec>Padrão · passe o mouse para o hover</Spec>
          </div>
          <div className="pp-ds__demo pp-ds__demo--center">
            <div className="pp-toggle-pair">
              <IconButton variant="toggle" icon="home" label="Uma escola" pressed disabled className="pp-toggle-pair__a" />
              <IconButton variant="toggle" icon="home-user" label="Várias escolas" className="pp-toggle-pair__b" />
            </div>
            <Spec>Referência de cor (botão disponível)</Spec>
          </div>
          <Spec>
            Aparece só no modo <b>uma escola</b>, no início da barra de rodapé, no lugar da tag de escopo. Altura 22px, raio 11px (pílula), Bold 11.
            Fundo <code>brand-75</code>, contorno <code>brand-500</code>, texto e ícone <code>brand-600</code> — o mesmo tratamento do botão de alternância disponível.
            Hover: fundo <code>brand-100</code>, texto <code>brand-700</code>. Ícone <code>swap</code> (⇄, 11px) à direita do nome; “Escola Municipal” vira “EM”.
            Clique: abre a janela <b>“Escolha a escola:”</b> sobre a agenda escurecida (preto 50%), com a escola atual já selecionada; fecha com ×, Esc ou clique fora. Escolher outra escola revela as aulas dia a dia.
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
          Rodapé do mesmo bloco dos containers (Matriz e Plano da aula ficam num único painel, separados por linhas), com os botões pequenos (32px) alinhados à direita. <b>Salvar</b> e <b>Nova aula</b> em verde escuro (primário), Nova aula sempre na extrema direita após um divisor; Limpar, Cancelar e Replicar no botão verde-claro (secundário). <b>Limpar</b> pede confirmação e salva o plano com todos os tópicos e campos limpos (a aula volta para “Sem plano”). Ao trocar de aula, de contexto ou criar uma aula com alterações não salvas, a modal <b>Descartar alterações?</b> oferece, da esquerda para a direita: <b>Voltar</b> e <b>Descartar e continuar</b> (verde-claro) e <b>Salvar e continuar</b> (verde, desabilitado se o plano ainda não pode ser salvo).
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
