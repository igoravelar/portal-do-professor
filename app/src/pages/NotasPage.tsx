import { Pcd } from '../components/Pcd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../components/Icon';
import { Button, IconButton, RadioGroup, SearchField, Select, useClickOutside } from '../components/controls';
import { Modal, useToast } from '../components/overlays';
import { ANOS_LETIVOS, ContextoModal, ContextoPagina, curtoEscola, type Contexto } from '../components/contexto';
import { CampoNota } from '../components/CampoNota';
import { CampoConceito, Pilula } from '../components/CampoConceito';
import { useColunasRedimensionaveis } from '../lib/colunas';
import { usePendencia } from '../lib/pendencias';
import { PainelDescritiva } from '../components/Descritiva';
import { alunosDaTurma, disciplinas, grupoSituacao, periodos, SITUACOES, turmas, unidades, type Aluno, type Situacao as Sit } from '../data/mock';
import { fromISO, MESES, pad, toISO, TODAY, type Aula } from '../lib/agenda';
import {
  anualDo, chave, conceitosIniciais, configNotas, datasDoPeriodo, descritivasIniciais, palavrasDe, textoDe, fmtNota, mediaBimestre, notasIniciais, periodoFechado, situacaoNoAno,
  type Anual, type Avaliacao, type ColNota, type ConfigConceito, type MediaBim,
} from '../lib/notas';

type Visao = 'bimestre' | 'ano';
export type Filtro = 'todos' | 'recuperacao' | 'atencao' | 'sem' | 'com' | 'incompletas' | 'pendentes' | 'faltas';
const FILTROS: { id: Filtro; rotulo: string; dica: string }[] = [
  { id: 'todos', rotulo: 'Todos os alunos', dica: '' },
  { id: 'recuperacao', rotulo: 'Em recuperação', dica: 'média abaixo de 6,0' },
  { id: 'sem', rotulo: 'Sem notas', dica: 'nenhuma nota lançada' },
  { id: 'com', rotulo: 'Com notas', dica: 'ao menos uma nota' },
  { id: 'incompletas', rotulo: 'Notas incompletas', dica: 'falta alguma avaliação' },
  { id: 'faltas', rotulo: 'Com faltas', dica: 'no período exibido' },
];
const FILTROS_CONC: typeof FILTROS = [ // uma linha só por opção (sem texto de apoio)
  { id: 'todos', rotulo: 'Todos os alunos', dica: '' },
  { id: 'sem', rotulo: 'Nenhum item avaliado', dica: '' },
  { id: 'incompletas', rotulo: 'Itens incompletos', dica: '' },
  { id: 'atencao', rotulo: 'Precisam de atenção (ONA)', dica: '' },
  { id: 'faltas', rotulo: 'Com faltas no período', dica: '' },
];
const FILTROS_DESC: typeof FILTROS = [
  { id: 'todos', rotulo: 'Todos os alunos', dica: '' },
  { id: 'sem', rotulo: 'Sem avaliação', dica: 'nenhum texto escrito' },
  { id: 'com', rotulo: 'Com avaliação', dica: 'texto já escrito' },
  { id: 'incompletas', rotulo: 'Bimestres pendentes', dica: 'falta a avaliação de algum bimestre' },
  { id: 'faltas', rotulo: 'Com faltas', dica: 'no período exibido' },
];
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const nomeBim = (id: string) => periodos.find(p => p.id === id)!.nome.replace('BIMESTRE', 'bimestre');

type Props = { ctx: Contexto; setCtx: (c: Contexto) => void; aulasEntre: (ini: Date, fim: Date) => Aula[]; onAbrirAula: (a: Aula) => void };

export function NotasPage({ ctx, setCtx, aulasEntre, onAbrirAula }: Props) {
  const gradeRef = useRef<HTMLDivElement>(null);
  useColunasRedimensionaveis(gradeRef);
  const toast = useToast();
  const [trocando, setTrocando] = useState(false);
  const [visaoEscolhida, setVisao] = useState<Visao>('bimestre');
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro[]>([]); // vazio = todos; marcados combinam (o aluno precisa atender a todos)
  const [sitFiltro, setSitFiltro] = useState<Sit[]>([]); // vazio = todas; marcadas somam (cursando OU transferido…)
  const [fichasSel, setFichasSel] = useState<string[]>([]); // fichas (itens) exibidas: vazio = todas
  const [orient, setOrient] = useState<'vertical' | 'horizontal'>('vertical'); // fichas: alunos em linhas (padrão) ou em colunas

  const turma = turmas.find(t => t.id === ctx.turmaId && t.unidadeId === ctx.unidadeId);
  const disc = disciplinas.find(d => d.id === ctx.disciplinaId);
  const cfg = configNotas(ctx.unidadeId, ctx.turmaId);
  const etapa: 'filtros' | 'outro' | 'pronto' = !ctx.ano || !ctx.unidadeId || !turma || !disc || !ctx.periodoId ? 'filtros' : cfg?.tipo === 'nao-prototipado' ? 'outro' : 'pronto';
  const num = cfg?.tipo === 'numerica' ? cfg : null;
  /** Escola que lança uma nota por bimestre direto na visão anual: a visão bimestral não existe. */
  const soAnual = !!num?.soAnual;
  const visao: Visao = soAnual ? 'ano' : visaoEscolhida;
  const conc = cfg?.tipo === 'conceito' ? cfg : null;
  const desc = cfg?.tipo === 'descritiva' ? cfg : null;
  const fichasVis = conc ? fichasSel.filter(id => conc.itens.some(it => it.id === id)) : [];
  const filtros = conc ? FILTROS_CONC : desc ? FILTROS_DESC.filter(f => visao === 'ano' || f.id !== 'incompletas') : FILTROS;
  const termo = conc ? 'conceito' : 'nota';
  const avs: Avaliacao[] = num?.avaliacoes ?? [];
  const minima = num?.media ?? 60;
  const ano = ctx.ano ?? '2026';
  const per = ctx.periodoId ?? 'b4';
  const fechado = periodoFechado(ano, per);
  const anoAberto = Number(ano) >= 2026;

  /* ---------- notas: lançadas (base + salvas) e rascunho (ainda não salvo) */
  const inicial = useMemo(() => (etapa !== 'pronto' ? { valores: {}, obs: {} }
    : conc ? conceitosIniciais(ano, turma!.id, disc!.id, conc.itens)
    : desc ? { valores: {}, obs: descritivasIniciais(ano, turma!.id, disc!.id) }
    : { valores: notasIniciais(ano, turma!.id, disc!.id), obs: {} }), [etapa, ano, turma, disc, conc, desc]);
  const base: Record<string, number> = inicial.valores;
  // observação descritiva por aluno e bimestre (texto livre)
  const [obsSalvas, setObsSalvas] = useState<Record<string, string>>({});
  const [obsRasc, setObsRascBruto] = useState<Record<string, string>>({});
  const lerObsSalva = (k: string) => (k in obsSalvas ? obsSalvas[k] : (inicial.obs as Record<string, string>)[k] ?? '');
  const lerObs = (k: string) => (k in obsRasc ? obsRasc[k] : lerObsSalva(k));
  const obsAlteradas = Object.keys(obsRasc).filter(k => obsRasc[k] !== lerObsSalva(k));
  const [salvos, setSalvos] = useState<Record<string, number | null>>({});
  const [rasc, setRascBruto] = useState<Record<string, number | null>>({});
  /* histórico para o Desfazer: cada preenchimento guarda o estado anterior dos rascunhos.
     Digitações seguidas no mesmo campo contam como um só preenchimento. */
  const [hist, setHist] = useState<{ r: Record<string, number | null>; o: Record<string, string> }[]>([]);
  const atual = useRef({ r: rasc, o: obsRasc }); atual.current = { r: rasc, o: obsRasc };
  const ultimoCampo = useRef<{ campo: string | null; t: number }>({ campo: null, t: 0 });
  const guardar = (campo: string | null = null) => {
    const agora = Date.now(), u = ultimoCampo.current;
    ultimoCampo.current = { campo, t: agora };
    if (campo && campo === u.campo && agora - u.t < 2000) return; // mesma digitação
    const antes = atual.current;
    setHist(h => [...h.slice(-49), antes]);
  };
  const setRasc = (f: (r: Record<string, number | null>) => Record<string, number | null>, campo: string | null = null) => { guardar(campo); setRascBruto(f); };
  const setObsRasc = (f: (r: Record<string, string>) => Record<string, string>, campo: string | null = null) => { guardar(campo); setObsRascBruto(f); };
  const desfazer = () => {
    const ant = hist[hist.length - 1]; if (!ant) return;
    setHist(h => h.slice(0, -1)); ultimoCampo.current = { campo: null, t: 0 };
    setRascBruto(ant.r); setObsRascBruto(ant.o);
  };
  /* Média do bimestre a calcular: guarda as notas com que a média de cada aluno foi calculada pela última vez
     (sem registro = as notas salvas). Se as notas atuais forem diferentes, a média some e o selo vira um botão
     verde (↻) na hora da digitação; voltando ao valor de antes (Esc ou apagando), a média de antes reaparece.
     Clicar no botão calcula; Salvar calcula todas de uma vez. Chave: bimestre|aluno. */
  const [calculadas, setCalculadas] = useState<Record<string, Record<string, number | null>>>({});
  const zerar = () => { setRascBruto({}); setObsRascBruto({}); setHist([]); setCalculadas({}); ultimoCampo.current = { campo: null, t: 0 }; };
  const lerSalvo = (k: string) => (k in salvos ? salvos[k] : base[k] ?? null);
  const ler = (k: string) => (k in rasc ? rasc[k] : lerSalvo(k));
  const alteradas = Object.keys(rasc).filter(k => rasc[k] !== lerSalvo(k));
  const nAlt = alteradas.length + obsAlteradas.length;
  const sujo = nAlt > 0;
  const descartar = zerar;
  const mudar = (k: string, v: number | null) => setRasc(r => ({ ...r, [k]: v }), k);
  const k = (alunoId: string, p: string, col: Parameters<typeof chave>[4]) => chave(ano, disc?.id ?? '', alunoId, p, col);
  const aCalcular = (alunoId: string, p: string) => {
    const foto = calculadas[`${p}|${alunoId}`];
    return avs.some(av => { const kk = k(alunoId, p, av.id); return ler(kk) !== (foto ? foto[av.id] ?? null : lerSalvo(kk)); });
  };
  const calcular = (alunoId: string, p: string) =>
    setCalculadas(c => ({ ...c, [`${p}|${alunoId}`]: Object.fromEntries(avs.map(av => [av.id, ler(k(alunoId, p, av.id))])) }));
  /* Colunas das ações (Replicar, Limpar): as avaliações do bimestre ou, só na visão anual,
     os bimestres ainda abertos (a nota de cada um fica na chave 'md' do bimestre). */
  const bimAbertos = periodos.filter(p => !periodoFechado(ano, p.id));
  const colsAcao: Avaliacao[] = soAnual ? bimAbertos.map(p => ({ id: p.id as ColNota, sigla: `${p.nome.slice(0, 2)} Bim`, nome: nomeBim(p.id), peso: 1 })) : avs;
  const kc = (alunoId: string, col: string) => (soAnual ? k(alunoId, col, 'md') : k(alunoId, per, col));
  const ondeAcao = soAnual ? `Ano letivo ${ano}` : nomeBim(per);

  const ctxChave = `${ano}|${ctx.unidadeId}|${ctx.turmaId}|${ctx.disciplinaId}`;
  useEffect(() => { zerar(); setFiltro([]); setSitFiltro([]); setBusca(''); }, [ctxChave]);

  /* ---------- confirmação ao sair com notas não salvas */
  const [confirmar, setConfirmar] = useState<null | { acao: () => void }>(null);
  const comCuidado = (acao: () => void) => (sujo ? setConfirmar({ acao }) : acao());
  const salvar = () => {
    const n = nAlt;
    setSalvos(s => { const o = { ...s }; for (const x of alteradas) o[x] = rasc[x]; return o; });
    setObsSalvas(s => { const o = { ...s }; for (const x of obsAlteradas) o[x] = obsRasc[x]; return o; });
    const medias = num && !soAnual ? alunos.filter(a => aCalcular(a.id, per)).length : 0;
    descartar(); // limpa também as médias a calcular: Salvar calcula todas
    toast(`${n} ${n === 1 ? 'alteração salva' : 'alterações salvas'}.${conc || desc ? '' : medias ? ` ${medias} ${medias === 1 ? 'média calculada' : 'médias calculadas'}.` : ' Médias atualizadas.'}`);
  };

  usePendencia({ sujo, resumo: `${nAlt} ${nAlt === 1 ? 'alteração' : 'alterações'} ${desc ? 'na avaliação descritiva' : conc ? 'nos conceitos' : 'nas notas'}`, salvar });

  /* ---------- alunos, faltas e médias */
  const alunos = useMemo(() => (turma ? alunosDaTurma(turma.id) : []), [turma]);
  const aulasAno = useMemo(() => {
    if (etapa !== 'pronto') return [];
    const a = Number(ano);
    const hoje = toISO(TODAY);
    return aulasEntre(new Date(a, 0, 1), new Date(a, 11, 31)).filter(x => x.turmaId === turma!.id && x.disciplinaId === disc!.id && x.data <= hoje && x.chamada.feita);
  }, [etapa, ano, turma, disc, aulasEntre]);
  const faltasDe = (alunoId: string, p: string | 'ano') => {
    const d = p === 'ano' ? null : datasDoPeriodo(ano, p);
    return aulasAno.filter(a => a.chamada.faltas.includes(alunoId) && (!d || (a.data >= d.inicio && a.data <= d.fim)));
  };
  const aulasDadas = (p: string | 'ano') => { const d = p === 'ano' ? null : datasDoPeriodo(ano, p); return aulasAno.filter(a => !d || (a.data >= d.inicio && a.data <= d.fim)).length; };

  type Cont = { lanc: number; total: number; ona: number };
  type Linha = { a: Aluno; sit: Sit; inativo: boolean; saiu: boolean; m: MediaBim; an: Anual; faltas: number; c: Cont; cAno: Cont; dAno: number };
  const temDesc = (alunoId: string, p: string) => !!textoDe(lerObs(k(alunoId, p, 'desc')));
  const contar = (alunoId: string, pers: string[]): Cont => {
    const r = { lanc: 0, total: 0, ona: 0 };
    if (!conc) return r;
    for (const p of pers) for (const it of conc.itens) { r.total++; const v = ler(k(alunoId, p, it.id)); if (v != null) { r.lanc++; if (v === conc.conceitos[conc.conceitos.length - 1].v) r.ona++; } }
    return r;
  };
  const dadasAno = aulasDadas('ano');
  const linhas: Linha[] = alunos.map(a => {
    const an = anualDo(ler, ano, disc?.id ?? '', a.id, avs, minima);
    const fAno = faltasDe(a.id, 'ano').length;
    const freq = dadasAno ? ((dadasAno - fAno) / dadasAno) * 100 : 100;
    const sit: Sit = conc ? (anoAberto || a.situacao !== 'Cursando' ? a.situacao : 'Promoção Automática') // Educação Infantil não reprova
      : desc ? (anoAberto || a.situacao !== 'Cursando' ? a.situacao : freq < 75 || a.numero === 17 ? 'Reprovado por Falta' : 'Aprovado') // descritiva: sem média, decide a frequência
      : situacaoNoAno(a, ano, an, freq, minima);
    return {
      a, sit, inativo: sit !== 'Cursando', saiu: grupoSituacao(sit) === 'saida', an,
      c: contar(a.id, [per]), cAno: contar(a.id, periodos.map(p => p.id)),
      dAno: desc ? periodos.filter(p => temDesc(a.id, p.id)).length : 0,
      m: mediaBimestre(ler, ano, disc?.id ?? '', a.id, per, avs),
      faltas: visao === 'ano' ? fAno : faltasDe(a.id, per).length,
    };
  });
  const passa = (l: Linha, f: Filtro) => {
    if (f === 'todos') return true;
    if (desc) {
      const n = visao === 'bimestre' ? (temDesc(l.a.id, per) ? 1 : 0) : l.dAno, total = visao === 'bimestre' ? 1 : periodos.length;
      if (f === 'sem') return n === 0;
      if (f === 'com') return n > 0;
      if (f === 'incompletas') return n > 0 && n < total;
      return l.faltas > 0;
    }
    if (conc) {
      const c = visao === 'bimestre' ? l.c : l.cAno;
      if (f === 'atencao') return c.ona > 0;
      if (f === 'sem') return c.lanc === 0;
      if (f === 'com') return c.lanc > 0;
      if (f === 'incompletas') return c.lanc > 0 && c.lanc < c.total;
      if (f === 'pendentes') return c.lanc < c.total;
      return l.faltas > 0;
    }
    if (visao === 'bimestre') {
      if (f === 'recuperacao') return l.m.valor != null && l.m.valor < minima;
      if (f === 'sem') return l.m.valor == null;
      if (f === 'com') return l.m.valor != null;
      if (f === 'incompletas') return l.m.lancadas > 0 && l.m.lancadas < l.m.total;
    } else {
      const algum = l.an.bims.some(b => b.valor != null);
      if (f === 'recuperacao') return l.an.ma != null && l.an.ma < minima;
      if (f === 'sem') return !algum;
      if (f === 'com') return algum;
      if (f === 'incompletas') return algum && !l.an.maCompleta;
    }
    return l.faltas > 0;
  };
  const q = norm(busca.trim());
  const daBusca = linhas.filter(l => !q || norm(l.a.nome).includes(q) || String(l.a.numero) === q);
  const base2 = daBusca.filter(l => !sitFiltro.length || sitFiltro.includes(l.sit));
  const contagemSit = (x: Sit | 'todas') => daBusca.filter(l => x === 'todas' || l.sit === x).length;
  const visiveis = base2.filter(l => filtro.every(f => passa(l, f)));
  const contagem = (f: Filtro) => base2.filter(l => passa(l, f)).length;
  const cursando = linhas.filter(l => l.sit === 'Cursando').map(l => l.a);

  /* ---------- replicar, limpar, faltas */
  const [pop, setPop] = useState<null | { col: string; valor: number; alunoId: string; el: HTMLElement }>(null);
  const [rep, setRep] = useState<null | { col: ColNota; valor: number | null; ids?: string[] }>(null);
  const [repConc, setRepConc] = useState<null | { modo: 'alunos' | 'bimestre'; item?: string; valor?: number | null; ids?: string[] }>(null);
  const [obsDe, setObsDe] = useState<Aluno | null>(null);
  const [descDe, setDescDe] = useState<null | { a: Aluno; p: string }>(null);
  const [limpandoDesc, setLimpandoDesc] = useState(false);
  const rotuloValor = (v: number) => (conc ? conc.conceitos.find(c => c.v === v)?.sigla ?? '' : fmtNota(v));
  const rotuloCol = (col: string) => (conc ? `item ${conc.itens.findIndex(i => i.id === col) + 1}` : colsAcao.find(x => x.id === col)?.sigla ?? col);
  const semItemNoAluno = (alunoId: string) => (conc?.itens ?? []).filter(it => ler(k(alunoId, per, it.id)) == null).map(it => it.id);
  const [limpando, setLimpando] = useState(false);
  const [vendoFaltas, setVendoFaltas] = useState<null | { a: Aluno; p: string | 'ano' }>(null);
  const replicar = (col: string, valor: number, ids: string[]) => {
    setRasc(r => { const o = { ...r }; for (const id of ids) o[kc(id, col)] = valor; return o; });
    toast(`${rotuloValor(valor)} replicad${conc ? 'o' : 'a'} em ${rotuloCol(col)} para ${ids.length} ${ids.length === 1 ? 'aluno' : 'alunos'}. Salve para confirmar.`);
  };
  const semNotaEm = (col: string) => cursando.filter(a => ler(kc(a.id, col)) == null);

  const pronto = etapa === 'pronto';
  const podeEditar = pronto && (soAnual ? bimAbertos.length > 0 : visao === 'bimestre' && !fechado);
  const escola = unidades.find(u => u.id === ctx.unidadeId);
  const irParaBimestre = (p: string) => { setVisao('bimestre'); setCtx({ ...ctx, periodoId: p }); };

  return (
    <div className="pp-page pp-notas">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Notas e conceitos</h1>
          <p className="pp-page__subtitle">{conc ? 'Avalie cada item por conceito e registre as observações de cada criança.' : desc ? 'Escreva a avaliação descritiva de cada aluno, bimestre a bimestre.' : soAnual ? 'Lance a nota de cada bimestre na visão anual e acompanhe as médias do ano.' : 'Lance as notas dos alunos por bimestre e acompanhe as médias do ano.'}</p>
        </div>
        <ContextoPagina ctx={ctx} onTrocar={() => comCuidado(() => setTrocando(true))}
          dica={trocando || etapa !== 'filtros' ? undefined : 'Clique aqui para escolher\nescola, turma e disciplina.'} />
      </div>

      <div className="pp-panel pp-notas__box">
        {/* ---------------- barra do topo da grid */}
        <div className={`pp-notas__bar ${pronto ? '' : 'is-locked'}`}>
          <div className="pp-notas__busca"><SearchField size="sm" value={busca} onChange={setBusca} placeholder="Buscar aluno pelo nome ou número..." label="Buscar aluno" /></div>
          <FiltroAlunos filtro={filtro} setFiltro={setFiltro} contagem={contagem} disabled={!pronto} opcoes={filtros}
            fichas={conc ? { itens: conc.itens, sel: fichasVis, setSel: setFichasSel } : undefined} />
          {fichasVis.length > 0 && conc && (
            <button type="button" className="pp-notas__chip" onClick={() => setFichasSel([])} aria-label="Mostrar todas as fichas">
              {fichasVis.length === 1 ? 'Ficha' : 'Fichas'} {listaE(conc.itens.flatMap((it, i) => fichasVis.includes(it.id) ? [i + 1] : []))}<span aria-hidden>×</span>
            </button>
          )}
          {filtro.map(id => (
            <button key={id} type="button" className="pp-notas__chip" onClick={() => setFiltro(filtro.filter(x => x !== id))} aria-label={`Remover filtro ${rotuloFiltro(filtros, id)}`}>
              {rotuloFiltro(filtros, id)}<span aria-hidden>×</span>
            </button>
          ))}
          <span className="pp-notas__conta" aria-live="polite">{pronto ? `${visiveis.length} de ${alunos.length} alunos` : ''}</span>
          <div className="pp-notas__visao">
            {pronto && visao === 'bimestre' && fechado && <span className="pp-tag pp-notas__fechado" title="O período de lançamento deste bimestre foi encerrado pela secretaria"><Icon name="cadeado" size={12} />Bimestre fechado</span>}
            {soAnual && pronto ? (
              <button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-vtoggle pp-vtoggle--so" aria-pressed disabled
                title="Nesta escola as notas são lançadas por bimestre direto na visão anual">Anual</button>
            ) : (
              <div className="pp-toggle-pair" role="group" aria-label="Visão">
                <button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-toggle-pair__a pp-vtoggle" aria-pressed={visao === 'bimestre'} disabled={visao === 'bimestre' || !pronto} onClick={() => setVisao('bimestre')}>Bimestre</button>
                <button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-toggle-pair__b pp-vtoggle" aria-pressed={visao === 'ano'} disabled={visao === 'ano' || !pronto} onClick={() => setVisao('ano')}>Anual</button>
              </div>
            )}
            {visao === 'bimestre'
              ? <Select label="Bimestre" icon="ctx-periodo" placeholder="Bimestre" width={176} value={per} disabled={!pronto}
                  options={periodos.map(p => ({ value: p.id, label: p.nome.replace('BIMESTRE', 'Bimestre') }))} onChange={v => setCtx({ ...ctx, periodoId: v })} />
              : <Select label="Ano letivo" icon="calendar" placeholder="Ano" width={176} value={ano} disabled={!pronto}
                  options={ANOS_LETIVOS.map(a => ({ value: a, label: `Ano letivo ${a}` }))} onChange={v => comCuidado(() => setCtx({ ...ctx, ano: v }))} />}
            {conc && (
              <div className="pp-toggle-pair" role="group" aria-label="Posição dos alunos">
                <IconButton variant="toggle" icon="alunos-linhas" label="Alunos em linhas (um embaixo do outro)" pressed={orient === 'vertical'} disabled={orient === 'vertical' || !pronto}
                  onClick={() => setOrient('vertical')} className="pp-toggle-pair__a" />
                <IconButton variant="toggle" icon="alunos-colunas" label="Alunos em colunas (um ao lado do outro)" pressed={orient === 'horizontal'} disabled={orient === 'horizontal' || !pronto}
                  onClick={() => setOrient('horizontal')} className="pp-toggle-pair__b" />
              </div>
            )}
          </div>
        </div>

        {/* ---------------- grid */}
        <div className="pp-notas__scroll" data-grade ref={gradeRef}>
          <div className="pp-notas__print" aria-hidden>
            <b>{desc ? 'Avaliação descritiva' : 'Notas'} · {visao === 'ano' ? `Ano letivo ${ano}` : `${nomeBim(per)} de ${ano}`}</b>
            <span>{escola?.nome} · {turma?.nome} · {turma?.turno} · {disc?.nome}</span>
          </div>
          {!pronto ? <GradeFantasma /> : conc ? (
            <GradeConceitos conc={conc} visao={visao} orient={orient} fichas={fichasVis} linhas={visiveis} per={per} ano={ano} podeEditar={podeEditar} fechado={fechado}
              ler={(alunoId, p, it) => ler(k(alunoId, p, it))} temObs={(alunoId, p) => !!lerObs(k(alunoId, p, 'obs')).trim()}
              alterada={(alunoId, p, it) => alteradas.includes(k(alunoId, p, it)) || (it === 'obs' && obsAlteradas.includes(k(alunoId, p, 'obs')))}
              onMudar={(alunoId, it, v) => mudar(k(alunoId, per, it), v)}
              onReplicar={(alunoId, it, v, el) => setPop({ col: it, valor: v, alunoId, el })}
              onObs={setObsDe} onFaltas={(a, p) => setVendoFaltas({ a, p })} irParaBimestre={irParaBimestre}
              filtroSit={<FiltroSituacao valor={sitFiltro} onChange={setSitFiltro} contagem={contagemSit} />} />
          ) : desc ? (
            <GradeDescritiva visao={visao} linhas={visiveis} per={per} ano={ano} podeEditar={podeEditar} fechado={fechado}
              ler={(alunoId, p) => lerObs(k(alunoId, p, 'desc'))} alterada={(alunoId, p) => obsAlteradas.includes(k(alunoId, p, 'desc'))}
              onAbrir={(a, p) => setDescDe({ a, p })} onFaltas={(a, p) => setVendoFaltas({ a, p })}
              filtroSit={<FiltroSituacao valor={sitFiltro} onChange={setSitFiltro} contagem={contagemSit} />} />
          ) : visao === 'bimestre' ? (
            <table className="pp-grid">
              <thead>
                <tr>
                  <th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-sit"><FiltroSituacao valor={sitFiltro} onChange={setSitFiltro} contagem={contagemSit} /></th>
                  {avs.map(av => <th key={av.id} className="is-nota" title={av.nome}><b>{av.sigla}</b><small>{av.nome}</small></th>)}
                  <th className="is-media"><b>Média</b><small>do bimestre</small></th>
                  <th className="is-faltas"><b>Faltas</b><small>no bimestre</small></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((l, i) => (
                  <tr key={l.a.id} className={l.saiu ? 'is-saida' : l.inativo ? 'is-inativo' : ''}>
                    <td className="is-num">{pad(l.a.numero)}</td>
                    <td className="is-nome">{l.a.nome}<Pcd id={l.a.id} /></td>
                    <td className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>
                    {avs.map((av, c) => {
                      const kk = k(l.a.id, per, av.id);
                      const v = ler(kk);
                      return (
                        <td key={av.id} className="is-nota">
                          <CampoNota valor={v} rotulo={`${av.sigla} de ${l.a.nome}`} linha={i} col={c}
                            travado={!podeEditar || l.inativo} baixa={v != null && v < minima} alterada={alteradas.includes(kk)}
                            dica={l.inativo ? `Situação “${l.sit}”: notas somente para consulta` : fechado ? 'Bimestre fechado: somente consulta' : undefined}
                            onMudar={x => mudar(kk, x)}
                            onReplicar={v != null ? el => setPop({ col: av.id, valor: v, alunoId: l.a.id, el }) : undefined} />
                        </td>
                      );
                    })}
                    <td className="is-media">{aCalcular(l.a.id, per)
                      ? <button type="button" className="pp-media is-calcular" onClick={() => calcular(l.a.id, per)}
                          title="Notas alteradas: clique para calcular a média (o Salvar calcula todas)" aria-label={`Calcular a média de ${l.a.nome}`}>
                          <Icon name="recalcular" size={14} />
                        </button>
                      : <MediaChip m={l.m.valor} minima={minima} parcial={l.m.lancadas > 0 && l.m.lancadas < l.m.total ? `Média parcial: ${l.m.lancadas} de ${l.m.total} notas lançadas` : undefined} />}</td>
                    <td className="is-faltas"><FaltasBtn n={l.faltas} onClick={() => setVendoFaltas({ a: l.a, p: per })} titulo={`Ver as faltas de ${l.a.nome} no ${nomeBim(per)}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="pp-grid pp-grid--anual">
              <thead>
                <tr>
                  <th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-sit"><FiltroSituacao valor={sitFiltro} onChange={setSitFiltro} contagem={contagemSit} /></th>
                  {periodos.slice(0, 2).map(p => <th key={p.id} className="is-nota"><b>{p.nome.slice(0, 2)} Bim</b><small>{soAnual ? 'nota' : 'média'}</small></th>)}
                  <th className="is-nota is-rec" title="Recuperação semestral"><b>R.S</b><small>recuperação</small></th>
                  {periodos.slice(2).map(p => <th key={p.id} className="is-nota"><b>{p.nome.slice(0, 2)} Bim</b><small>{soAnual ? 'nota' : 'média'}</small></th>)}
                  <th className="is-media" title="Média anual"><b>M.A</b><small>média anual</small></th>
                  <th className="is-nota is-rec" title="Recuperação final"><b>R.F</b><small>recuperação</small></th>
                  <th className="is-media is-final"><b>Média final</b><small>{anoAberto ? 'ao fim do ano' : 'resultado'}</small></th>
                  <th className="is-faltas"><b>Faltas</b><small>no ano</small></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((l, i) => {
                  const bimCel = (p: string, idx: number, c: number) => {
                    const b = l.an.bims[idx];
                    const kk = k(l.a.id, p, 'md');
                    if (soAnual) {
                      const v = ler(kk);
                      if (!l.inativo && !periodoFechado(ano, p)) return (
                        <CampoNota valor={v} rotulo={`Nota do ${nomeBim(p)} de ${l.a.nome}`} linha={i} col={c} baixa={v != null && v < minima}
                          alterada={alteradas.includes(kk)} onMudar={x => mudar(kk, x)}
                          onReplicar={v != null ? el => setPop({ col: p, valor: v, alunoId: l.a.id, el }) : undefined} />
                      );
                      return <MediaChip m={b.valor} minima={minima}
                        titulo={l.inativo ? `Situação “${l.sit}”: somente consulta` : 'Bimestre fechado: somente consulta'} />;
                    }
                    if (!l.inativo && !periodoFechado(ano, p) && b.lancadas === 0) return (
                      <CampoNota valor={ler(kk)} rotulo={`Média direta do ${nomeBim(p)} de ${l.a.nome}`} linha={i} col={c} baixa={(ler(kk) ?? 100) < minima}
                        alterada={alteradas.includes(kk)} onMudar={x => mudar(kk, x)}
                        dica="Sem notas neste bimestre: dá para lançar a média direta. Ao lançar notas no bimestre, a média passa a ser calculada." />
                    );
                    return <MediaChip m={b.valor} minima={minima} direta={b.direta} parcial={b.lancadas > 0 && b.lancadas < b.total ? `Média parcial: ${b.lancadas} de ${b.total} notas` : undefined}
                      onClick={() => irParaBimestre(p)} titulo={`Ver as notas do ${nomeBim(p)}`} />;
                  };
                  const kRs = k(l.a.id, 'ano', 'rs'), kRf = k(l.a.id, 'ano', 'rf');
                  return (
                    <tr key={l.a.id} className={l.saiu ? 'is-saida' : l.inativo ? 'is-inativo' : ''}>
                      <td className="is-num">{pad(l.a.numero)}</td>
                      <td className="is-nome">{l.a.nome}<Pcd id={l.a.id} /></td>
                      <td className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>
                      <td className="is-nota">{bimCel('b1', 0, 0)}</td>
                      <td className="is-nota">{bimCel('b2', 1, 1)}</td>
                      <td className="is-nota is-rec">
                        {anoAberto && !l.inativo && l.an.rsLiberada
                          ? <CampoNota valor={ler(kRs)} rotulo={`Recuperação semestral de ${l.a.nome}`} linha={i} col={2} alterada={alteradas.includes(kRs)} baixa={(ler(kRs) ?? 100) < minima}
                              onMudar={x => mudar(kRs, x)} dica="Substitui a menor média do 1º semestre, se for maior." />
                          : <Vazio v={l.an.rs} dica="Só para quem ficou abaixo de 6,0 no 1º ou no 2º bimestre" />}
                      </td>
                      <td className="is-nota">{bimCel('b3', 2, 3)}</td>
                      <td className="is-nota">{bimCel('b4', 3, 4)}</td>
                      <td className="is-media"><MediaChip m={l.an.ma} minima={minima} parcial={l.an.ma != null && !l.an.maCompleta ? 'Média anual parcial: o ano ainda não tem todas as notas' : undefined} /></td>
                      <td className="is-nota is-rec">
                        {anoAberto && !l.inativo && l.an.maCompleta && (l.an.ma ?? 0) < minima
                          ? <CampoNota valor={ler(kRf)} rotulo={`Recuperação final de ${l.a.nome}`} linha={i} col={5} alterada={alteradas.includes(kRf)} onMudar={x => mudar(kRf, x)} />
                          : <Vazio v={l.an.rf} dica="Liberada com a média anual completa e abaixo de 6,0" />}
                      </td>
                      <td className="is-media is-final"><MediaChip m={l.an.final} minima={minima} forte /></td>
                      <td className="is-faltas"><FaltasBtn n={l.faltas} onClick={() => setVendoFaltas({ a: l.a, p: 'ano' })} titulo={`Ver as faltas de ${l.a.nome} em ${ano}`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {pronto && visiveis.length === 0 && (
            <div className="pp-notas__vazio" role="status">
              <Icon name="search" size={18} />
              <p>Nenhum aluno encontrado{q ? ` para “${busca.trim()}”` : ''}{filtro.length ? ` em “${filtro.map(id => rotuloFiltro(filtros, id)).join(' + ')}”` : ''}.</p>
              <Button variant="secondary" size="sm" onClick={() => { setBusca(''); setFiltro([]); }}>Limpar busca e filtro</Button>
            </div>
          )}
          {etapa === 'outro' && !trocando && (
            <div className="pp-plan__gate" role="status">
              <Icon name="nav-avaliacoes" size={22} />
              <h3>Modelo de avaliação ainda não prototipado</h3>
              <p>A avaliação da {escola ? curtoEscola(escola.nome) : 'escola'} ainda não está no protótipo. Use o botão ⇄ para abrir a EM Monteiro Lobato (notas numéricas), a Educação Infantil da EM Paulo Freire (conceitos) ou a EM Cora Coralina (descritiva).</p>
            </div>
          )}
        </div>

        {/* ---------------- barra de ações */}
        <footer className="pp-notas__actions" aria-label="Ações das notas">
          {conc ? <LegendaConceitos conc={conc} pronto={pronto} />
            : desc ? <LegendaDescritiva pronto={pronto} visao={visao} escritas={cursando.filter(a => temDesc(a.id, per)).length} total={cursando.length} bim={nomeBim(per)} />
            : <Legenda visao={visao} avs={avs} pronto={pronto} soAnual={soAnual} />}
          {sujo && (
            <span className="pp-plan__dirty"><i aria-hidden />{nAlt} {nAlt === 1 ? 'alteração não salva' : 'alterações não salvas'}
              <button type="button" className="pp-notas__descartar" onClick={descartar}>Descartar</button>
            </span>
          )}
          <div className="pp-notas__btns">
            <Button variant="secondary" size="sm" icon="desfazer" disabled={!podeEditar || !hist.length} onClick={desfazer}>Desfazer</Button>
            <Button variant="secondary" size="sm" icon="limpar" disabled={!podeEditar} onClick={() => (desc ? setLimpandoDesc(true) : setLimpando(true))}>Limpar</Button>
            {!desc && <Button variant="secondary" size="sm" icon="replicar" disabled={!podeEditar} onClick={() => (conc ? setRepConc({ modo: 'bimestre' }) : setRep({ col: (colsAcao.find(av => semNotaEm(av.id).length) ?? colsAcao[0]).id, valor: null }))}>Replicar</Button>}
            <Button variant="secondary" size="sm" icon="imprimir" disabled={!pronto} onClick={() => window.print()}>Imprimir</Button>
            <Button size="sm" icon="salvar" disabled={!sujo} onClick={salvar}>Salvar</Button>
          </div>
        </footer>
        <ContextoModal dentro open={trocando} ctx={ctx} onClose={() => setTrocando(false)} onAplicar={c => setCtx(c)} />
      </div>

      {pop && (
        <ReplicarPop el={pop.el} rotuloValor={rotuloValor(pop.valor)} rotuloCol={rotuloCol(pop.col)} termo={termo}
          semNota={semNotaEm(pop.col).filter(a => a.id !== pop.alunoId).length} todos={cursando.length - 1}
          linha={conc ? semItemNoAluno(pop.alunoId).length : undefined}
          onClose={() => setPop(null)}
          onEscolher={modo => {
            const outros = (modo === 'sem' ? semNotaEm(pop.col) : cursando).filter(a => a.id !== pop.alunoId).map(a => a.id);
            const ids = semNotaEm(pop.col).filter(a => a.id !== pop.alunoId).map(a => a.id);
            if (modo === 'linha') {
              const its = semItemNoAluno(pop.alunoId);
              setRasc(r => { const o = { ...r }; for (const it of its) o[k(pop.alunoId, per, it)] = pop.valor; return o; });
              toast(`${rotuloValor(pop.valor)} aplicado em ${its.length} ${its.length === 1 ? 'item' : 'itens'} desta criança. Salve para confirmar.`);
            } else if (modo === 'escolher') {
              if (conc) setRepConc({ modo: 'alunos', item: pop.col, valor: pop.valor, ids }); else setRep({ col: pop.col as ColNota, valor: pop.valor, ids });
            } else replicar(pop.col, pop.valor, outros);
            setPop(null);
          }} />
      )}
      {rep && (
        <ReplicarModal inicial={rep} avs={colsAcao} alunos={cursando} ler={(id, col) => ler(kc(id, col))} bimestre={ondeAcao} minima={minima} rotuloCampo={soAnual ? 'Bimestre' : 'Avaliação'}
          onClose={() => setRep(null)} onConfirmar={(col, valor, ids) => { replicar(col, valor, ids); setRep(null); }} />
      )}
      {repConc && conc && (
        <ReplicarConceitosModal conc={conc} inicial={repConc} alunos={cursando} per={per} ano={ano} ler={(id, p, it) => ler(k(id, p, it))}
          onClose={() => setRepConc(null)}
          onAplicar={(mudancas, msg) => { setRasc(r => { const o = { ...r }; for (const [id, p, it, v] of mudancas) o[k(id, p, it)] = v; return o; }); setRepConc(null); toast(msg); }} />
      )}
      {obsDe && (
        <ObservacaoAlunoModal aluno={obsDe} per={per} ano={ano} somenteLeitura={!podeEditar || obsDe.situacao !== 'Cursando'}
          texto={lerObs(k(obsDe.id, per, 'obs'))} anterior={(() => { const i = periodos.findIndex(p => p.id === per); return i > 0 ? { bim: nomeBim(periodos[i - 1].id), texto: lerObs(k(obsDe.id, periodos[i - 1].id, 'obs')) } : null; })()}
          onClose={() => setObsDe(null)}
          onAplicar={t => { setObsRasc(r => ({ ...r, [k(obsDe.id, per, 'obs')]: t })); setObsDe(null); }} />
      )}
      {descDe && desc && (() => {
        const lista = visiveis.map(l => l.a).some(a => a.id === descDe.a.id) ? visiveis.map(l => l.a) : linhas.map(l => l.a);
        const linha = linhas.find(l => l.a.id === descDe.a.id)!;
        return (
          <PainelDescritiva aluno={descDe.a} alunos={lista} per={descDe.p} ano={ano} max={desc.max}
            sub={`${turma?.nome} · ${disc?.nome} · ${escola ? curtoEscola(escola.nome) : ''}`}
            situacao={<Situacao sit={linha.sit} desde={linha.sit === linha.a.situacao ? linha.a.desde : undefined} />}
            ler={(alunoId, p) => lerObs(k(alunoId, p, 'desc'))} alterada={(alunoId, p) => obsAlteradas.includes(k(alunoId, p, 'desc'))}
            bloqueio={(a, p) => {
              const sitA = linhas.find(l => l.a.id === a.id)?.sit ?? a.situacao;
              if (sitA !== 'Cursando') return { motivo: `Situação “${sitA}”: somente consulta.` };
              if (periodoFechado(ano, p)) return { motivo: 'Bimestre fechado pela secretaria: somente consulta.' };
              return null;
            }}
            onMudar={(alunoId, p, html) => setObsRasc(r => ({ ...r, [k(alunoId, p, 'desc')]: html }), k(alunoId, p, 'desc'))}
            onTrocar={(a, p) => setDescDe({ a, p })} onClose={() => setDescDe(null)} />
        );
      })()}
      {limpandoDesc && (() => {
        const alvo = visiveis.filter(l => !l.inativo && temDesc(l.a.id, per)).map(l => l.a);
        return (
          <Modal open onClose={() => setLimpandoDesc(false)} title="Limpar avaliações descritivas?" subtitle={nomeBim(per)} width={480}
            footer={<>
              <Button variant="secondary" size="sm" onClick={() => setLimpandoDesc(false)}>Voltar</Button>
              <Button variant="danger" size="sm" disabled={!alvo.length} onClick={() => {
                setObsRasc(r => { const o = { ...r }; for (const a of alvo) o[k(a.id, per, 'desc')] = ''; return o; });
                setLimpandoDesc(false); toast('Avaliações limpas. Clique em Salvar para confirmar.', 'aviso');
              }}>{alvo.length ? `Limpar ${alvo.length} ${alvo.length === 1 ? 'texto' : 'textos'}` : 'Nada para limpar'}</Button>
            </>}>
            <p className="pp-plan__modal-txt pp-avisobox">Os textos de {alvo.length} {alvo.length === 1 ? 'aluno' : 'alunos'}{visiveis.length !== linhas.length ? ' exibidos pela busca/filtro' : ''} ficam em branco no {nomeBim(per)}. Nada muda até você clicar em <b>Salvar</b> — e dá para desfazer com <b>Descartar</b>.</p>
          </Modal>
        );
      })()}
      {limpando && (
        <LimparModal termo={conc ? 'conceitos' : 'notas'} avs={conc ? conc.itens.map((it, i) => ({ id: it.id, sigla: `Item ${i + 1}`, nome: it.texto })) : colsAcao} bimestre={conc ? nomeBim(per) : ondeAcao} soAnual={soAnual} alunos={visiveis.filter(l => !l.inativo).map(l => l.a)} filtrado={visiveis.length !== linhas.length}
          lancadas={(col, ids) => ids.filter(id => ler(kc(id, col)) != null).length}
          onClose={() => setLimpando(false)}
          onConfirmar={(cols, ids) => {
            setRasc(r => { const o = { ...r }; for (const id of ids) for (const c of cols) if (ler(kc(id, c)) != null) o[kc(id, c)] = null; return o; });
            setLimpando(false);
            toast(`${conc ? 'Conceitos limpos' : 'Notas limpas'}. Clique em Salvar para confirmar.`, 'aviso');
          }} />
      )}
      {vendoFaltas && (
        <FaltasModal aluno={vendoFaltas.a} titulo={vendoFaltas.p === 'ano' ? `Ano letivo ${ano}` : `${nomeBim(vendoFaltas.p)} de ${ano}`}
          faltas={faltasDe(vendoFaltas.a.id, vendoFaltas.p)} dadas={aulasDadas(vendoFaltas.p)}
          onClose={() => setVendoFaltas(null)} onAbrir={a => { setVendoFaltas(null); onAbrirAula(a); }} />
      )}
      {confirmar && (
        <Modal open onClose={() => setConfirmar(null)} title="Descartar alterações?" width={500}
          footer={<>
            <Button variant="secondary" size="sm" onClick={() => setConfirmar(null)}>Voltar</Button>
            <Button variant="secondary" size="sm" onClick={() => { descartar(); confirmar.acao(); setConfirmar(null); }}>Descartar e continuar</Button>
            <Button size="sm" onClick={() => { salvar(); confirmar.acao(); setConfirmar(null); }}>Salvar e continuar</Button>
          </>}>
          <p className="pp-plan__modal-txt">Há {nAlt} {nAlt === 1 ? 'alteração' : 'alterações'} que ainda não {nAlt === 1 ? 'foi salva' : 'foram salvas'}.</p>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================ peças */
const dataBR = (iso?: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export function Situacao({ sit, desde }: { sit: Sit; desde?: string }) {
  const g = grupoSituacao(sit);
  const titulo = g === 'ativo' ? 'Aluno cursando: aceita lançamentos'
    : `${sit}${desde ? ` em ${dataBR(desde)}` : ''}${g === 'saida' ? ': as notas ficam só para consulta' : ' (resultado final do ano)'}`;
  return <span className={`pp-tag pp-sit is-${g}`} title={titulo}>{sit}</span>;
}

/** Filtro por situação no cabeçalho da coluna, com a contagem de cada uma. Caixas de marcação:
    as situações marcadas se somam (aparece quem está em qualquer uma delas); “Todas” limpa. */
export function FiltroSituacao({ valor, onChange, contagem }: { valor: Sit[]; onChange: (v: Sit[]) => void; contagem: (v: Sit | 'todas') => number }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [btn, popRef], []);
  useClickOutside(refs, () => setOpen(false), open);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [open]);
  const opcoes: (Sit | 'todas')[] = ['todas', ...SITUACOES];
  const ativo = valor.length > 0;
  const filtrados = ativo ? valor.reduce((t, s) => t + contagem(s), 0) : contagem('todas');
  const marcado = (o: Sit | 'todas') => (o === 'todas' ? !ativo : valor.includes(o));
  const alternar = (o: Sit | 'todas') => onChange(o === 'todas' ? [] : valor.includes(o) ? valor.filter(x => x !== o) : [...valor, o]);
  return (
    <div className="pp-sitfiltro">
      <button ref={btn} type="button" className={`pp-sitfiltro__btn ${ativo ? 'is-ativo' : ''}`} aria-expanded={open} aria-haspopup="dialog"
        title="Filtrar pela situação do aluno" onClick={() => setOpen(o => !o)}>
        Situação<Icon name="filtro" size={12} />{ativo && <span className="pp-filtro__dot" aria-hidden />}
      </button>
      {open && (
        <div ref={popRef} className="pp-filtro__pop pp-sitfiltro__pop" role="dialog" aria-label="Filtrar pela situação">
          <div className="pp-filtro__lista" role="group" aria-label="Situação">
            {opcoes.map(o => {
              const n = contagem(o), on = marcado(o);
              return (
                <button key={o} type="button" role="checkbox" aria-checked={on} disabled={!n && !on}
                  className={`pp-filtro__opt ${on ? 'is-on' : ''} ${o === 'todas' ? 'is-todos' : ''}`} onClick={() => alternar(o)}>
                  <span className="pp-filtro__check" aria-hidden><Icon name="check" size={9} /></span>
                  <span className="pp-filtro__txt"><b>{o === 'todas' ? 'Todas as situações' : o}</b></span>
                  <span className="pp-filtro__n">{n}</span>
                </button>
              );
            })}
          </div>
          <p className="pp-sitfiltro__total" aria-live="polite"><b>{filtrados}</b> de {contagem('todas')} alunos</p>
        </div>
      )}
    </div>
  );
}

export function MediaChip({ m, minima, parcial, direta, forte, onClick, titulo }: { m: number | null; minima: number; parcial?: string; direta?: boolean; forte?: boolean; onClick?: () => void; titulo?: string }) {
  const cls = `pp-media ${m == null ? 'is-vazia' : m < minima ? 'is-baixa' : 'is-ok'} ${parcial ? 'is-parcial' : ''} ${forte ? 'is-forte' : ''}`;
  const conteudo = <>{m == null ? '–' : fmtNota(m)}{direta && <small className="pp-media__md" title="Média lançada direto, sem notas">MD</small>}</>;
  const title = [titulo, parcial, m != null && m < minima ? 'Abaixo da média (6,0)' : ''].filter(Boolean).join(' · ') || undefined;
  if (onClick && m != null) return <button type="button" className={`${cls} is-link`} onClick={onClick} title={title}>{conteudo}</button>;
  return <span className={cls} title={title}>{conteudo}</span>;
}

function Vazio({ v, dica }: { v: number | null; dica: string }) {
  return v != null ? <span className="pp-media is-ok" title="Lançada">{fmtNota(v)}</span> : <span className="pp-media is-vazia" title={dica}>–</span>;
}

export function FaltasBtn({ n, onClick, titulo }: { n: number; onClick: () => void; titulo: string }) {
  return (
    <button type="button" className={`pp-faltas ${n === 0 ? 'is-zero' : ''}`} onClick={onClick} title={titulo} aria-label={`${n} faltas. ${titulo}`}>
      <b>{pad(n)}</b><span className="pp-faltas__go"><Icon name="seta-dir" size={12} /></span>
    </button>
  );
}

function GradeFantasma() {
  return (
    <table className="pp-grid is-fantasma" aria-hidden>
      <thead><tr><th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-sit">Situação</th><th className="is-nota"><b>N1</b></th><th className="is-nota"><b>N2</b></th><th className="is-nota"><b>N3</b></th><th className="is-media"><b>Média</b></th><th className="is-faltas"><b>Faltas</b></th></tr></thead>
      <tbody>{Array.from({ length: 9 }, (_, i) => (
        <tr key={i}><td className="is-num">{pad(i + 1)}</td><td className="is-nome"><i style={{ width: `${46 + ((i * 37) % 34)}%` }} /></td><td><i style={{ width: 64 }} /></td>
          {[0, 1, 2].map(c => <td key={c} className="is-nota"><span className="pp-nota is-travada"><span className="pp-nota__input" /></span></td>)}<td /><td /></tr>
      ))}</tbody>
    </table>
  );
}

export function Legenda({ visao, avs, pronto, soAnual }: { visao: Visao; avs: Avaliacao[]; pronto: boolean; soAnual?: boolean }) {
  if (!pronto) return <div className="pp-legenda" />;
  const itens: [string, string][] = soAnual
    ? [['Bim', 'nota do bimestre'], ['R.S', 'recup. semestral'], ['M.A', 'média anual'], ['R.F', 'recup. final']]
    : visao === 'bimestre'
    ? [...avs.map(a => [a.sigla, a.nome] as [string, string]), ['Média', 'média das notas']]
    : [['Bim', 'média do bim.'], ['MD', 'média direta'], ['R.S', 'recup. semestral'], ['M.A', 'média anual'], ['R.F', 'recup. final']];
  return (
    <dl className="pp-legenda" aria-label="Legenda">
      {itens.map(([s, n]) => <div key={s}><dt>{s}</dt><dd>{n}</dd></div>)}
      <div><dt className="is-baixa">5,5</dt><dd>abaixo de 6,0</dd></div>
    </dl>
  );
}

/* ---------------------------------------------------- filtro de alunos */
export const rotuloFiltro = (opcoes: typeof FILTROS, id: Filtro) => opcoes.find(f => f.id === id)?.rotulo ?? id;
/** Critérios que não podem valer juntos: marcar um desmarca o outro. */
const OPOSTOS: Partial<Record<Filtro, Filtro>> = { sem: 'com', com: 'sem' };

/** Filtro de alunos com caixas de marcação: os critérios marcados se somam (o aluno precisa atender a todos).
    “Todos os alunos” limpa a seleção. A janela fica aberta para marcar vários. */
/** Fichas (itens de avaliação) exibidas na grade: vazio = todas. */
export type FiltroFichas = { itens: { id: string; texto: string }[]; sel: string[]; setSel: (s: string[]) => void };

export function FiltroAlunos({ filtro, setFiltro, contagem, disabled, opcoes = FILTROS, fichas }: { filtro: Filtro[]; setFiltro: (f: Filtro[]) => void; contagem: (f: Filtro) => number; disabled: boolean; opcoes?: typeof FILTROS; fichas?: FiltroFichas }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [btn, popRef], []);
  useClickOutside(refs, () => setOpen(false), open);
  // combo das fichas (lista suspensa com caixas de marcação dentro da janela do filtro)
  const [combo, setCombo] = useState(false);
  const comboRef = useRef<HTMLDivElement>(null);
  const comboRefs = useMemo(() => [comboRef], []);
  useClickOutside(comboRefs, () => setCombo(false), combo);
  useEffect(() => { if (!open) setCombo(false); }, [open]);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (combo) { setCombo(false); comboRef.current?.querySelector('button')?.focus(); return; } // Esc fecha só a lista das fichas
      setOpen(false); btn.current?.focus();
    };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  }, [open, combo]);
  const ativo = filtro.length > 0 || !!fichas?.sel.length;
  const numsFichas = fichas ? fichas.itens.flatMap((it, i) => fichas.sel.includes(it.id) ? [i + 1] : []) : [];
  // fichas: com “Todas” marcada, clicar numa ficha mostra só ela; marcar todas (ou desmarcar a última) volta para “Todas”
  const alternarFicha = (id: string) => {
    if (!fichas) return;
    const s = fichas.sel;
    const nova = !s.length ? [id] : s.includes(id) ? s.filter(x => x !== id) : [...s, id];
    fichas.setSel(nova.length === fichas.itens.length ? [] : nova);
  };
  const alternar = (id: Filtro) => {
    if (id === 'todos') { setFiltro([]); return; }
    if (filtro.includes(id)) { setFiltro(filtro.filter(x => x !== id)); return; }
    setFiltro([...filtro.filter(x => x !== OPOSTOS[id]), id]);
  };
  return (
    <div className="pp-filtro">
      <button ref={btn} type="button" className={`pp-filtro__btn ${ativo ? 'is-ativo' : ''}`} aria-expanded={open} aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(o => !o)}>
        <Icon name="filtro" size={14} />Filtrar alunos{ativo && <span className="pp-filtro__dot" aria-hidden />}
      </button>
      {open && (
        <div ref={popRef} className={`pp-filtro__pop ${fichas ? 'pp-filtro__pop--fichas' : ''}`} role="dialog" aria-label="Filtrar alunos">
          {fichas && <>
            <div className="pp-filtro__fichas" ref={comboRef}>
              <span className="pp-filtro__secao" id="pp-fichas-rot">Fichas exibidas</span>
              <button type="button" className={`pp-select__trigger pp-fichas__trigger ${combo ? 'is-open' : ''}`} aria-haspopup="listbox" aria-expanded={combo}
                aria-labelledby="pp-fichas-rot pp-fichas-val" onClick={() => setCombo(c => !c)}>
                <span className="pp-select__value" id="pp-fichas-val">
                  {!fichas.sel.length ? 'Todas as fichas' : `${numsFichas.length === 1 ? 'Ficha' : 'Fichas'} ${listaE(numsFichas)}`}
                </span>
                <span className="pp-filtro__n">{fichas.sel.length || fichas.itens.length}/{fichas.itens.length}</span>
                <span className="pp-select__chevron" aria-hidden><Icon name="chevron-down" size={10} /></span>
              </button>
              {combo && (
                <div className="pp-fichas__lista" role="listbox" aria-multiselectable aria-label="Fichas exibidas">
                  <button type="button" role="option" aria-selected={!fichas.sel.length} className={`pp-filtro__opt is-todos ${!fichas.sel.length ? 'is-on' : ''}`} onClick={() => fichas.setSel([])}>
                    <span className="pp-filtro__check" aria-hidden><Icon name="check" size={9} /></span>
                    <span className="pp-filtro__txt"><b>Todas as fichas</b></span>
                    <span className="pp-filtro__n">{fichas.itens.length}</span>
                  </button>
                  {fichas.itens.map((it, i) => {
                    const on = fichas.sel.includes(it.id);
                    return (
                      <button key={it.id} type="button" role="option" aria-selected={on} className={`pp-filtro__opt pp-filtro__ficha ${on ? 'is-on' : ''}`} onClick={() => alternarFicha(it.id)} title={it.texto}>
                        <span className="pp-filtro__check" aria-hidden><Icon name="check" size={9} /></span>
                        <span className="pp-item"><b>{i + 1}</b><span>{it.texto}</span></span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <hr className="pp-filtro__sep" />
          </>}
          <div className="pp-filtro__lista" role="group" aria-label="Mostrar">
            {opcoes.map(f => {
              const on = f.id === 'todos' ? !filtro.length : filtro.includes(f.id);
              return (
              <button key={f.id} type="button" role="checkbox" aria-checked={on} className={`pp-filtro__opt ${on ? 'is-on' : ''} ${f.id === 'todos' ? 'is-todos' : ''}`}
                onClick={() => alternar(f.id)}>
                <span className="pp-filtro__check" aria-hidden><Icon name="check" size={9} /></span>
                <span className="pp-filtro__txt"><b>{f.rotulo}</b>{f.dica && <small>{f.dica}</small>}</span>
                <span className="pp-filtro__n">{contagem(f.id)}</span>
              </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------- replicar a partir do campo */
export type TextosReplicar = { cabeca?: string; sem: string; semDica: string; semVazio: string; todosDica: string };
export function ReplicarPop({ el, rotuloValor, rotuloCol, termo, semNota, todos, linha, onClose, onEscolher, textos }: { el: HTMLElement; rotuloValor: string; rotuloCol: string; termo: string; semNota: number; todos: number; linha?: number; onClose: () => void; onEscolher: (m: 'sem' | 'todos' | 'linha' | 'escolher') => void; textos?: TextosReplicar }) {
  const ref = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [ref], []);
  useClickOutside(refs, onClose);
  const [pos, setPos] = useState(() => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.bottom + 6 }; });
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const scr = () => onClose();
    addEventListener('keydown', h); el.closest('.pp-notas__scroll')?.addEventListener('scroll', scr);
    const r = el.getBoundingClientRect(); const w = 300, alt = ref.current?.offsetHeight ?? 170;
    setPos({ left: Math.min(r.left, innerWidth - w - 12), top: r.bottom + alt + 12 > innerHeight ? r.top - alt - 6 : r.bottom + 6 });
    return () => { removeEventListener('keydown', h); el.closest('.pp-notas__scroll')?.removeEventListener('scroll', scr); };
  }, [el, onClose]);
  return (
    <div ref={ref} className="pp-menu pp-reppop" role="menu" style={{ position: 'fixed', ...pos }}>
      <p className="pp-reppop__head">Replicar <b>{rotuloValor}</b> {textos?.cabeca ?? (termo === 'nota' ? 'em' : 'do')} <b>{rotuloCol}</b> para:</p>
      <button role="menuitem" type="button" className="pp-reppop__opt" disabled={!semNota} onClick={() => onEscolher('sem')}>
        <span><b>{textos?.sem ?? `Alunos sem ${termo} ${termo === 'nota' ? 'em' : 'no'} ${rotuloCol}`}</b><small>{semNota ? (textos?.semDica ?? `mantém ${termo === 'nota' ? 'as notas já lançadas' : 'os conceitos já lançados'}`) : (textos?.semVazio ?? `todos já têm ${termo}`)}</small></span><em>{semNota}</em>
      </button>
      <button role="menuitem" type="button" className="pp-reppop__opt" onClick={() => onEscolher('todos')}>
        <span><b>Todos os alunos cursando</b><small>{textos?.todosDica ?? `substitui ${termo === 'nota' ? 'as notas já lançadas' : 'os conceitos já lançados'}`}</small></span><em>{todos}</em>
      </button>
      {linha != null && (
        <button role="menuitem" type="button" className="pp-reppop__opt" disabled={!linha} onClick={() => onEscolher('linha')}>
          <span><b>Os outros itens desta criança</b><small>{linha ? 'só os itens ainda sem conceito' : 'todos os itens já avaliados'}</small></span><em>{linha}</em>
        </button>
      )}
      <hr />
      <button role="menuitem" type="button" onClick={() => onEscolher('escolher')}><Icon name="replicar" size={14} /><span><b>Escolher alunos…</b></span></button>
    </div>
  );
}

/* ---------------------------------------------------- replicar (janela) */
function ReplicarModal({ inicial, avs, alunos, ler, bimestre, minima, rotuloCampo = 'Avaliação', onClose, onConfirmar }: {
  inicial: { col: ColNota; valor: number | null; ids?: string[] }; avs: Avaliacao[]; alunos: Aluno[]; ler: (id: string, col: ColNota) => number | null;
  bimestre: string; minima: number; rotuloCampo?: string; onClose: () => void; onConfirmar: (col: ColNota, valor: number, ids: string[]) => void;
}) {
  const [col, setCol] = useState<ColNota>(inicial.col);
  const [valor, setValor] = useState<number | null>(inicial.valor);
  const semNota = (c: ColNota) => alunos.filter(a => ler(a.id, c) == null).map(a => a.id);
  const [sel, setSel] = useState<Set<string>>(() => new Set(inicial.ids ?? semNota(inicial.col)));
  const trocarCol = (c: ColNota) => { setCol(c); setSel(new Set(semNota(c))); };
  const substitui = [...sel].filter(id => ler(id, col) != null).length;
  const av = avs.find(a => a.id === col)!;
  const alternar = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <Modal open onClose={onClose} title="Replicar nota" subtitle={`${bimestre} · a mesma nota para vários alunos`} width={540}
      footer={<>
        <Button variant="secondary" size="sm" onClick={onClose}>Voltar</Button>
        <Button size="sm" disabled={valor == null || sel.size === 0} onClick={() => onConfirmar(col, valor!, [...sel])}>
          {sel.size ? `Replicar para ${sel.size} ${sel.size === 1 ? 'aluno' : 'alunos'}` : 'Replicar'}
        </Button>
      </>}>
      <div className="pp-rep">
        <div className="pp-rep__topo">
          <div className="pp-field"><span className="pp-field__label">{rotuloCampo}</span>
            <Select label={rotuloCampo} placeholder={rotuloCampo} width="100%" value={col} options={avs.map(a => ({ value: a.id, label: a.nome, badge: a.sigla }))} onChange={v => trocarCol(v as ColNota)} />
          </div>
          <div className="pp-field pp-rep__valor"><span className="pp-field__label">Nota</span>
            <CampoNota valor={valor} onMudar={setValor} rotulo="Nota a replicar" baixa={valor != null && valor < minima} placeholder="0,0" />
          </div>
        </div>
        <div className="pp-rep__acoes">
          <span>Alunos <b>{sel.size}</b> de {alunos.length}</span>
          <button type="button" onClick={() => setSel(new Set(semNota(col)))}>Sem nota em {av.sigla} ({semNota(col).length})</button>
          <button type="button" onClick={() => setSel(new Set(alunos.map(a => a.id)))}>Todos</button>
          <button type="button" onClick={() => setSel(new Set())}>Nenhum</button>
        </div>
        <ul className="pp-rep__lista">
          {alunos.map(a => {
            const atual = ler(a.id, col);
            return (
              <li key={a.id}>
                <label className={`pp-chk ${sel.has(a.id) ? 'is-on' : ''}`}>
                  <input type="checkbox" checked={sel.has(a.id)} onChange={() => alternar(a.id)} />
                  <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                  <span className="pp-chk__n">{pad(a.numero)}</span>
                  <span className="pp-chk__nome">{a.nome}<Pcd id={a.id} /></span>
                  <span className={`pp-chk__atual ${atual == null ? 'is-vazia' : ''}`}>{atual == null ? 'sem nota' : fmtNota(atual)}</span>
                </label>
              </li>
            );
          })}
        </ul>
        {substitui > 0 && <p className="pp-rep__aviso">{substitui} {substitui === 1 ? 'aluno já tem nota' : 'alunos já têm nota'} em {av.sigla}: {substitui === 1 ? 'ela será substituída' : 'elas serão substituídas'}.</p>}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- limpar */
function LimparModal({ termo, avs, bimestre, alunos, filtrado, lancadas, soAnual, onClose, onConfirmar }: {
  soAnual?: boolean; termo: 'notas' | 'conceitos'; avs: { id: string; sigla: string; nome: string }[]; bimestre: string; alunos: Aluno[]; filtrado: boolean; lancadas: (col: string, ids: string[]) => number;
  onClose: () => void; onConfirmar: (cols: string[], ids: string[]) => void;
}) {
  const [esc, setEsc] = useState<string>('todas');
  const cols = esc === 'todas' ? avs.map(a => a.id) : [esc];
  const ids = alunos.map(a => a.id);
  const total = cols.reduce((n, c) => n + lancadas(c, ids), 0);
  return (
    <Modal open onClose={onClose} title={`Limpar ${termo}?`} subtitle={bimestre} width={termo === 'conceitos' ? 560 : 460}
      footer={<>
        <Button variant="secondary" size="sm" onClick={onClose}>Voltar</Button>
        <Button variant="danger" size="sm" disabled={!total} onClick={() => onConfirmar(cols, ids)}>{total ? `Limpar ${total} ${total === 1 ? termo.slice(0, -1) : termo}` : 'Nada para limpar'}</Button>
      </>}>
      <div className="pp-limpar">
        <span className="pp-field__label">O que limpar:</span>
        <RadioGroup label={soAnual ? 'Bimestres' : 'Avaliações'} value={esc} onChange={setEsc}
          options={[{ value: 'todas', label: termo === 'conceitos' ? `Todos os itens (${avs.length})` : `${soAnual ? 'Todos os bimestres abertos' : 'Todas as avaliações'} (${avs.map(a => a.sigla).join(', ')})` }, ...avs.map(a => ({ value: a.id, label: `Só ${a.sigla} · ${a.nome}` }))]} />
        <p className="pp-plan__modal-txt pp-avisobox">{termo === 'conceitos' ? 'Os conceitos' : 'As notas'} de {alunos.length} {alunos.length === 1 ? 'aluno' : 'alunos'}{filtrado ? ' exibidos pela busca/filtro' : ''} ficam em branco. Nada muda até você clicar em <b>Salvar</b>.</p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- faltas */
function FaltasModal({ aluno, titulo, faltas, dadas, onClose, onAbrir }: { aluno: Aluno; titulo: string; faltas: Aula[]; dadas: number; onClose: () => void; onAbrir: (a: Aula) => void }) {
  const freq = dadas ? Math.round(((dadas - faltas.length) / dadas) * 100) : 100;
  return (
    <Modal open onClose={onClose} title={`Faltas · ${aluno.nome}`} subtitle={titulo} width={460} footer={<Button size="sm" onClick={onClose}>Fechar</Button>}>
      <div className="pp-faltasm">
        <div className="pp-faltasm__resumo">
          <div><b>{faltas.length}</b><small>{faltas.length === 1 ? 'falta' : 'faltas'}</small></div>
          <div><b>{dadas}</b><small>aulas com chamada</small></div>
          <div className={freq < 75 ? 'is-baixa' : ''}><b>{freq}%</b><small>frequência</small></div>
        </div>
        {faltas.length ? (
          <>
            <p className="pp-faltasm__dica">Clique numa aula para abrir a chamada e justificar ou corrigir a falta.</p>
            <ul className="pp-faltasm__lista">
              {faltas.map(a => {
                const d = fromISO(a.data);
                return (
                  <li key={a.id}><button type="button" onClick={() => onAbrir(a)}>
                    <span className="pp-faltasm__dia"><b>{pad(d.getDate())}</b>{MESES[d.getMonth()].slice(0, 3)}</span>
                    <span><b>{DIAS_CURTOS[d.getDay()]}, {d.getDate()} de {MESES[d.getMonth()]}</b><small>{a.ordem}ª aula · {a.inicio}–{a.fim}</small></span>
                    <Icon name="seta-dir" size={14} />
                  </button></li>
                );
              })}
            </ul>
          </>
        ) : <p className="pp-faltasm__dica">Nenhuma falta registrada neste período.</p>}
      </div>
    </Modal>
  );
}

/* =====================================================================
   Avaliação por conceito (Educação Infantil)
   ===================================================================== */
export type LinhaConc = { a: Aluno; sit: Sit; inativo: boolean; saiu: boolean; faltas: number; c: { lanc: number; total: number; ona: number }; cAno: { lanc: number; total: number; ona: number } };

/** "1, 4 e 6" */
const listaE = (xs: (string | number)[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

/** Barra de avaliados. Ao passar o mouse, um balão verde (acima da barra, com seta) mostra o que falta avaliar. */
function Progresso({ c, rotulo = 'itens avaliados', pendentes }: { c: LinhaConc['c']; rotulo?: string; pendentes?: string[] }) {
  const pct = c.total ? Math.round((c.lanc / c.total) * 100) : 0;
  const ref = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const abrir = () => { const r = ref.current?.querySelector('.pp-prog__bar')?.getBoundingClientRect(); if (r) setTip({ x: r.left + r.width / 2, y: r.top }); };
  const completo = c.lanc === c.total && c.total > 0;
  return (
    <span ref={ref} className={`pp-prog ${completo ? 'is-completo' : ''}`} onMouseEnter={abrir} onMouseLeave={() => setTip(null)}
      aria-label={`${c.lanc} de ${c.total} ${rotulo}${pendentes?.length ? `. Falta: ${pendentes.join('; ')}` : ''}`}>
      <span className="pp-prog__bar"><i style={{ width: `${pct}%` }} /></span>
      <small>{c.lanc}/{c.total}</small>
      {c.ona > 0 && <em>{c.ona} ONA</em>}
      {tip && createPortal(
        <div className="pp-ptip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
          <b>{c.lanc} de {c.total} {rotulo}</b>
          {completo ? <span>Tudo avaliado.</span>
            : pendentes?.length ? <>{pendentes.map(p => <span key={p}>{p}</span>)}</>
            : <span>Nada avaliado ainda.</span>}
          {c.ona > 0 && <span className="pp-ptip__ona">{c.ona} com ONA</span>}
        </div>, document.body)}
    </span>
  );
}

export function GradeConceitos({ conc, visao, orient = 'vertical', fichas = [], linhas, per, podeEditar, fechado, ler, temObs, alterada, onMudar, onReplicar, onObs, onFaltas, irParaBimestre, filtroSit }: {
  conc: ConfigConceito; visao: Visao; orient?: 'vertical' | 'horizontal'; fichas?: string[]; linhas: LinhaConc[]; per: string; ano: string; podeEditar: boolean; fechado: boolean;
  ler: (alunoId: string, per: string, item: string) => number | null; temObs: (alunoId: string, per: string) => boolean;
  alterada: (alunoId: string, per: string, item: string) => boolean;
  onMudar: (alunoId: string, item: string, v: number | null) => void; onReplicar: (alunoId: string, item: string, v: number, el: HTMLElement) => void;
  onObs: (a: Aluno) => void; onFaltas: (a: Aluno, p: string) => void; irParaBimestre: (p: string) => void; filtroSit: React.ReactNode;
}) {
  // o que falta avaliar: números dos itens sem conceito (por bimestre, na visão anual)
  const faltando = (alunoId: string, p: string) => conc.itens.map((it, i) => (ler(alunoId, p, it.id) == null ? i + 1 : null)).filter((n): n is number => n != null);
  const pendentesDe = (alunoId: string) => {
    if (visao !== 'ano') { const f = faltando(alunoId, per); return f.length ? [`Falta avaliar ${f.length === 1 ? 'o item' : 'os itens'} ${listaE(f)}`] : []; }
    return periodos.flatMap(p => { const f = faltando(alunoId, p.id); return f.length ? [`${nomeBim(p.id)}: ${f.length === conc.itens.length ? 'nenhum item avaliado' : `${f.length === 1 ? 'item' : 'itens'} ${listaE(f)}`}`] : []; });
  };
  // fichas escolhidas no filtro (a numeração continua a da ficha original)
  const itens = conc.itens.map((it, n) => ({ it, n })).filter(x => !fichas.length || fichas.includes(x.it.id));
  const conceito = (v: number | null) => conc.conceitos.find(c => c.v === v);
  const cabItem = ({ it, n }: { it: ConfigConceito['itens'][number]; n: number }) => <span className="pp-item"><b>{n + 1}</b><span>{it.texto}</span></span>;

  const obs = (l: LinhaConc) => (
    <button type="button" className={`pp-obsbtn ${temObs(l.a.id, per) ? 'is-tem' : ''} ${alterada(l.a.id, per, 'obs') ? 'is-alterada' : ''}`}
      onClick={() => onObs(l.a)} title={temObs(l.a.id, per) ? 'Ver ou editar a observação' : 'Escrever a observação'} aria-label={`Observação de ${l.a.nome}`}>
      <Icon name={temObs(l.a.id, per) ? 'mensagem' : 'pencil'} size={temObs(l.a.id, per) ? 15 : 11} />
    </button>
  );
  /** célula de uma ficha de um aluno; linha/coluna são as da navegação pelas setas (na visão em colunas, a ficha é a linha) */
  const celula = (l: LinhaConc, it: ConfigConceito['itens'][number], n: number, linha: number, col: number) => visao === 'bimestre' ? (
    <CampoConceito valor={ler(l.a.id, per, it.id)} conceitos={conc.conceitos} rotulo={`Item ${n + 1} de ${l.a.nome}`} linha={linha} col={col}
      travado={!podeEditar || l.inativo} alterada={alterada(l.a.id, per, it.id)}
      dica={l.inativo ? `Situação “${l.sit}”: somente consulta` : fechado ? 'Bimestre fechado: somente consulta' : undefined}
      onMudar={v => onMudar(l.a.id, it.id, v)}
      onReplicar={el => { const v = ler(l.a.id, per, it.id); if (v != null) onReplicar(l.a.id, it.id, v, el); }} />
  ) : (
    <span className="pp-evol" aria-label={`Evolução no item ${n + 1}`}>
      {periodos.map(p => {
        const cc = conceito(ler(l.a.id, p.id, it.id));
        return (
          <button key={p.id} type="button" className="pp-evol__b" onClick={() => irParaBimestre(p.id)}
            title={`${p.nome.replace('BIMESTRE', 'bimestre')}: ${cc ? `${cc.sigla} · ${cc.nome}` : 'sem conceito'} (clique para abrir)`}>
            <Pilula c={cc} mini />
          </button>
        );
      })}
    </span>
  );
  const progresso = (l: LinhaConc) => <Progresso c={visao === 'ano' ? l.cAno : l.c} rotulo={visao === 'ano' ? 'avaliações no ano' : 'itens avaliados'} pendentes={pendentesDe(l.a.id)} />;
  const faltas = (l: LinhaConc) => <FaltasBtn n={l.faltas} onClick={() => onFaltas(l.a, visao === 'ano' ? 'ano' : per)} titulo={`Ver as faltas de ${l.a.nome}`} />;
  const noPeriodo = visao === 'ano' ? 'no ano' : 'no bimestre';
  const estado = (l: LinhaConc) => l.saiu ? 'is-saida' : l.inativo ? 'is-inativo' : '';

  /* ---------- alunos em colunas: cada linha é uma ficha (ou situação, observação, avaliados, faltas) */
  if (orient === 'horizontal') return (
    <table className={`pp-grid pp-grid--conc pp-grid--horiz ${visao === 'ano' ? 'pp-grid--evol' : ''}`}>
      <thead>
        <tr>
          <th className="is-ficha"><b>Ficha</b><small>{linhas.length} {linhas.length === 1 ? 'aluno' : 'alunos'} nas colunas</small></th>
          {linhas.map(l => (
            <th key={l.a.id} className={`is-aluno ${estado(l)}`} title={l.a.nome}>
              <span className="pp-alunocol"><small>{pad(l.a.numero)}</small><b>{l.a.nome}<Pcd id={l.a.id} /></b></span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr className="is-meta">
          <th scope="row" className="is-ficha is-sit">{filtroSit}</th>
          {linhas.map(l => <td key={l.a.id} className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>)}
        </tr>
        {visao === 'bimestre' && (
          <tr className="is-meta">
            <th scope="row" className="is-ficha" title="Observação descritiva da criança no bimestre"><b>Obs.</b><small>descritiva</small></th>
            {linhas.map(l => <td key={l.a.id} className="is-obs">{obs(l)}</td>)}
          </tr>
        )}
        {itens.map((x, c) => (
          <tr key={x.it.id}>
            <th scope="row" className="is-ficha" title={x.it.texto}>{cabItem(x)}</th>
            {linhas.map((l, i) => <td key={l.a.id} className="is-item">{celula(l, x.it, x.n, c, i)}</td>)}
          </tr>
        ))}
        <tr className="is-meta">
          <th scope="row" className="is-ficha"><b>Avaliados</b><small>{noPeriodo}</small></th>
          {linhas.map(l => <td key={l.a.id} className="is-prog">{progresso(l)}</td>)}
        </tr>
        <tr className="is-meta">
          <th scope="row" className="is-ficha"><b>Faltas</b><small>{noPeriodo}</small></th>
          {linhas.map(l => <td key={l.a.id} className="is-faltas">{faltas(l)}</td>)}
        </tr>
      </tbody>
    </table>
  );

  return (
    <table className={`pp-grid pp-grid--conc ${visao === 'ano' ? 'pp-grid--evol' : ''}`}>
      <thead>
        <tr>
          <th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-sit">{filtroSit}</th>
          {visao === 'bimestre' && <th className="is-obs" title="Observação descritiva da criança no bimestre"><b>Obs.</b><small>descritiva</small></th>}
          {itens.map(x => <th key={x.it.id} className="is-item" title={x.it.texto}>{cabItem(x)}</th>)}
          <th className="is-prog"><b>Avaliados</b><small>{noPeriodo}</small></th>
          <th className="is-faltas"><b>Faltas</b><small>{noPeriodo}</small></th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => (
          <tr key={l.a.id} className={estado(l)}>
            <td className="is-num">{pad(l.a.numero)}</td>
            <td className="is-nome">{l.a.nome}<Pcd id={l.a.id} /></td>
            <td className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>
            {visao === 'bimestre' && <td className="is-obs">{obs(l)}</td>}
            {itens.map((x, c) => <td key={x.it.id} className="is-item">{celula(l, x.it, x.n, i, c)}</td>)}
            <td className="is-prog">{progresso(l)}</td>
            <td className="is-faltas">{faltas(l)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ------------------------------------------------ avaliação descritiva */
export type LinhaDesc = { a: Aluno; sit: Sit; inativo: boolean; saiu: boolean; faltas: number; dAno: number };
export function GradeDescritiva({ visao, linhas, per, podeEditar, fechado, ler, alterada, onAbrir, onFaltas, filtroSit }: {
  visao: Visao; linhas: LinhaDesc[]; per: string; ano: string; podeEditar: boolean; fechado: boolean;
  ler: (alunoId: string, p: string) => string; alterada: (alunoId: string, p: string) => boolean;
  onAbrir: (a: Aluno, p: string) => void; onFaltas: (a: Aluno, p: string) => void; filtroSit: React.ReactNode;
}) {
  return (
    <table className={`pp-grid pp-grid--desc ${visao === 'ano' ? 'pp-grid--descano' : ''}`}>
      <thead>
        <tr>
          <th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th className="is-sit">{filtroSit}</th>
          {visao === 'bimestre'
            ? <th className="is-texto"><b>Avaliação descritiva</b><small>{nomeBim(per)} · clique para escrever ou ler</small></th>
            : periodos.map(p => <th key={p.id} className="is-dbim"><b>{p.nome.slice(0, 2)} Bim</b><small>avaliação</small></th>)}
          {visao === 'ano' && <th className="is-prog"><b>Escritas</b><small>no ano</small></th>}
          <th className="is-faltas"><b>Faltas</b><small>{visao === 'ano' ? 'no ano' : 'no bimestre'}</small></th>
        </tr>
      </thead>
      <tbody>
        {linhas.map(l => {
          const consulta = l.inativo ? `Situação “${l.sit}”: somente consulta` : undefined;
          return (
            <tr key={l.a.id} className={l.saiu ? 'is-saida' : l.inativo ? 'is-inativo' : ''}>
              <td className="is-num">{pad(l.a.numero)}</td>
              <td className="is-nome">{l.a.nome}<Pcd id={l.a.id} /></td>
              <td className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>
              {visao === 'bimestre' ? (() => {
                const html = ler(l.a.id, per), txt = textoDe(html), edita = podeEditar && !l.inativo;
                if (!txt && !edita) return <td className="is-texto"><span className="pp-dtxt__nada" title={consulta ?? (fechado ? 'Bimestre fechado: somente consulta' : undefined)}>Sem avaliação</span></td>;
                return (
                  <td className="is-texto">
                    <button type="button" className={`pp-dtxt ${txt ? 'is-tem' : ''} ${alterada(l.a.id, per) ? 'is-alterada' : ''} ${edita ? '' : 'is-leitura'}`}
                      onClick={() => onAbrir(l.a, per)} aria-label={`${txt ? (edita ? 'Editar' : 'Ler') : 'Escrever'} a avaliação descritiva de ${l.a.nome}`}>
                      {txt ? <>
                        <span className="pp-dtxt__prev">{txt}</span>
                        <span className="pp-dtxt__meta"><Icon name={edita ? 'pencil' : 'olho'} size={edita ? 10 : 13} /></span>
                      </> : <span className="pp-dtxt__vazio"><Icon name="pencil" size={10} />Escrever a avaliação</span>}
                    </button>
                  </td>
                );
              })() : <>
                {periodos.map(p => {
                  const html = ler(l.a.id, p.id), n = palavrasDe(html);
                  return (
                    <td key={p.id} className="is-dbim">
                      <button type="button" className={`pp-dbim ${n ? 'is-tem' : ''} ${alterada(l.a.id, p.id) ? 'is-alterada' : ''}`} onClick={() => onAbrir(l.a, p.id)}
                        title={n ? `${nomeBim(p.id)}: ${textoDe(html).slice(0, 140)}…` : `${nomeBim(p.id)}: sem avaliação`}
                        aria-label={`${nomeBim(p.id)} de ${l.a.nome}: ${n ? `${n} palavras` : 'sem avaliação'}`}>
                        <Icon name={n ? 'mensagem' : 'pencil'} size={n ? 14 : 10} />
                        <span>{n ? `${n} pal.` : 'Pendente'}</span>
                      </button>
                    </td>
                  );
                })}
                <td className="is-prog"><Progresso c={{ lanc: l.dAno, total: periodos.length, ona: 0 }} rotulo="bimestres com avaliação"
                  pendentes={(() => { const f = periodos.filter(p => !palavrasDe(ler(l.a.id, p.id))).map(p => p.nome.replace(' BIMESTRE', '')); return f.length ? [`Falta escrever: ${listaE(f)} ${f.length === 1 ? 'bimestre' : 'bimestres'}`] : []; })()} /></td>
              </>}
              <td className="is-faltas"><FaltasBtn n={l.faltas} onClick={() => onFaltas(l.a, visao === 'ano' ? 'ano' : per)} titulo={`Ver as faltas de ${l.a.nome}`} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function LegendaDescritiva({ pronto, visao, escritas, total, bim }: { pronto: boolean; visao: Visao; escritas: number; total: number; bim: string }) {
  if (!pronto) return <div className="pp-legenda" />;
  return (
    <dl className="pp-legenda" aria-label="Legenda">
      <div><dt className="pp-dleg is-tem"><Icon name="mensagem" size={12} /></dt><dd>Avaliação escrita</dd></div>
      <div><dt className="pp-dleg"><Icon name="pencil" size={9} /></dt><dd>Pendente</dd></div>
      {visao === 'bimestre' && <div className="is-escala"><dd><b>{escritas}</b> de {total} alunos cursando com avaliação no {bim}</dd></div>}
    </dl>
  );
}

export function LegendaConceitos({ conc, pronto }: { conc: ConfigConceito; pronto: boolean }) {
  if (!pronto) return <div className="pp-legenda" />;
  return (
    <dl className="pp-legenda" aria-label="Legenda">
      {conc.conceitos.map(c => <div key={c.v}><dt className={`pp-cpill is-${c.tom}`}>{c.sigla}</dt><dd>{c.nome}</dd></div>)}
    </dl>
  );
}

/* ------------------------------------------------ replicar conceitos */
type Mudanca = [alunoId: string, per: string, item: string, v: number];
function ReplicarConceitosModal({ conc, inicial, alunos, per, ler, onClose, onAplicar }: {
  conc: ConfigConceito; inicial: { modo: 'alunos' | 'bimestre'; item?: string; valor?: number | null; ids?: string[] }; alunos: Aluno[]; per: string; ano: string;
  ler: (id: string, p: string, it: string) => number | null; onClose: () => void; onAplicar: (m: Mudanca[], msg: string) => void;
}) {
  const [modo, setModo] = useState(inicial.modo);
  const idx = periodos.findIndex(p => p.id === per);
  const [origem, setOrigem] = useState(periodos[Math.max(0, idx - 1)].id === per ? periodos[1].id : periodos[Math.max(0, idx - 1)].id);
  const [substituir, setSubstituir] = useState(false);
  const [item, setItem] = useState(inicial.item ?? conc.itens[0].id);
  const [valor, setValor] = useState<number | null>(inicial.valor ?? null);
  const semNoItem = (it: string) => alunos.filter(a => ler(a.id, per, it) == null).map(a => a.id);
  const [sel, setSel] = useState<Set<string>>(() => new Set(inicial.modo === 'alunos' ? inicial.ids ?? semNoItem(item) : alunos.map(a => a.id)));
  const alternar = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const trocarModo = (m: typeof modo) => { setModo(m); setSel(new Set(m === 'alunos' ? semNoItem(item) : alunos.map(a => a.id))); };

  // De outro bimestre: conceito vazio na origem não apaga o destino (regra NT-10)
  const doAluno = (id: string): Mudanca[] => conc.itens.flatMap(it => {
    const vo = ler(id, origem, it.id), vd = ler(id, per, it.id);
    if (vo == null || vo === vd || (vd != null && !substituir)) return [];
    return [[id, per, it.id, vo] as Mudanca];
  });
  const mudancas: Mudanca[] = modo === 'bimestre'
    ? [...sel].flatMap(doAluno)
    : valor == null ? [] : [...sel].filter(id => ler(id, per, item) !== valor).map(id => [id, per, item, valor] as Mudanca);
  const substitui = modo === 'alunos' ? [...sel].filter(id => ler(id, per, item) != null && ler(id, per, item) !== valor).length : 0;
  const nomeB = (id: string) => periodos.find(p => p.id === id)!.nome.replace('BIMESTRE', 'bimestre');
  const nItem = conc.itens.findIndex(i => i.id === item) + 1;
  const msg = modo === 'bimestre'
    ? `${mudancas.length} ${mudancas.length === 1 ? 'conceito copiado' : 'conceitos copiados'} do ${nomeB(origem)}. Salve para confirmar.`
    : `${conc.conceitos.find(c => c.v === valor)?.sigla} aplicado no item ${nItem} para ${mudancas.length} ${mudancas.length === 1 ? 'criança' : 'crianças'}. Salve para confirmar.`;

  return (
    <Modal open onClose={onClose} title="Replicar conceitos" subtitle={`Destino: ${nomeB(per)}`} width={580}
      footer={<>
        <Button variant="secondary" size="sm" onClick={onClose}>Voltar</Button>
        <Button size="sm" disabled={!mudancas.length} onClick={() => onAplicar(mudancas, msg)}>
          {mudancas.length ? `Aplicar ${mudancas.length} ${mudancas.length === 1 ? 'conceito' : 'conceitos'}` : 'Nada para aplicar'}
        </Button>
      </>}>
      <div className="pp-rep">
        <div className="pp-seg pp-rep__modo" role="radiogroup" aria-label="Como replicar">
          {([['bimestre', 'Copiar de outro bimestre'], ['alunos', 'Mesmo conceito para várias crianças']] as const).map(([v, t]) => (
            <button key={v} type="button" role="radio" aria-checked={modo === v} className={`pp-seg__opt ${modo === v ? 'is-on pp-seg__opt--ok' : ''}`} onClick={() => trocarModo(v)}>{t}</button>
          ))}
        </div>
        {modo === 'bimestre' ? (
          <div className="pp-rep__topo pp-rep__topo--bim">
            <div className="pp-field"><span className="pp-field__label">Copiar os conceitos do</span>
              <Select label="Bimestre de origem" icon="ctx-periodo" placeholder="Bimestre" width="100%" value={origem}
                options={periodos.filter(p => p.id !== per).map(p => ({ value: p.id, label: p.nome.replace('BIMESTRE', 'Bimestre') }))} onChange={setOrigem} />
            </div>
            <label className={`pp-chk pp-rep__subst ${substituir ? 'is-on' : ''}`}>
              <input type="checkbox" checked={substituir} onChange={e => setSubstituir(e.target.checked)} />
              <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
              <span className="pp-chk__nome">Substituir conceitos já lançados no {nomeB(per)}</span>
            </label>
          </div>
        ) : (
          <div className="pp-rep__topo">
            <div className="pp-field"><span className="pp-field__label">Item avaliado</span>
              <Select label="Item" placeholder="Item" width="100%" value={item}
                options={conc.itens.map((it, i) => ({ value: it.id, label: it.texto, badge: String(i + 1) }))} onChange={v => { setItem(v); setSel(new Set(semNoItem(v))); }} />
            </div>
            <div className="pp-field"><span className="pp-field__label">Conceito</span>
              <div className="pp-rep__conc" role="radiogroup" aria-label="Conceito">
                {conc.conceitos.map(c => (
                  <button key={c.v} type="button" role="radio" aria-checked={valor === c.v} title={c.nome} className={valor === c.v ? 'is-on' : ''} onClick={() => setValor(c.v)}><Pilula c={c} /></button>
                ))}
              </div>
            </div>
          </div>
        )}
        <div className="pp-rep__acoes">
          <span>Crianças <b>{sel.size}</b> de {alunos.length}</span>
          {modo === 'alunos' && <button type="button" onClick={() => setSel(new Set(semNoItem(item)))}>Sem conceito no item {nItem} ({semNoItem(item).length})</button>}
          <button type="button" onClick={() => setSel(new Set(alunos.map(a => a.id)))}>Todas</button>
          <button type="button" onClick={() => setSel(new Set())}>Nenhuma</button>
        </div>
        <ul className="pp-rep__lista">
          {alunos.map(a => {
            const info = modo === 'bimestre'
              ? (() => { const n = doAluno(a.id).length; return n ? `${n} ${n === 1 ? 'item' : 'itens'}` : 'nada a copiar'; })()
              : (() => { const v = conc.conceitos.find(c => c.v === ler(a.id, per, item)); return v ? v.sigla : 'sem conceito'; })();
            return (
              <li key={a.id}>
                <label className={`pp-chk ${sel.has(a.id) ? 'is-on' : ''}`}>
                  <input type="checkbox" checked={sel.has(a.id)} onChange={() => alternar(a.id)} />
                  <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                  <span className="pp-chk__n">{pad(a.numero)}</span>
                  <span className="pp-chk__nome">{a.nome}<Pcd id={a.id} /></span>
                  <span className={`pp-chk__atual ${/nada|sem/.test(info) ? 'is-vazia' : ''}`}>{info}</span>
                </label>
              </li>
            );
          })}
        </ul>
        {modo === 'bimestre' && <p className="pp-rep__dica">Item sem conceito no {nomeB(origem)} não apaga o que já foi lançado no {nomeB(per)}.{!substituir ? ' Itens já avaliados neste bimestre são mantidos.' : ''}</p>}
        {substitui > 0 && <p className="pp-rep__aviso">{substitui} {substitui === 1 ? 'criança já tem conceito' : 'crianças já têm conceito'} no item {nItem}: será substituído.</p>}
      </div>
    </Modal>
  );
}

/* ---------------------------------------- observação descritiva (por criança) */
function ObservacaoAlunoModal({ aluno, per, texto, anterior, somenteLeitura, onClose, onAplicar }: {
  aluno: Aluno; per: string; ano: string; texto: string; anterior: { bim: string; texto: string } | null; somenteLeitura: boolean;
  onClose: () => void; onAplicar: (t: string) => void;
}) {
  const [t, setT] = useState(texto);
  const MAX = 2000;
  return (
    <Modal open onClose={onClose} title={`Observação · ${aluno.nome}`} subtitle={periodos.find(p => p.id === per)!.nome.replace('BIMESTRE', 'bimestre')} width={560}
      footer={somenteLeitura ? <Button size="sm" onClick={onClose}>Fechar</Button> : <>
        <Button variant="secondary" size="sm" onClick={onClose}>Voltar</Button>
        <Button size="sm" disabled={t === texto} onClick={() => onAplicar(t.trim())}>Avaliar</Button>
      </>}>
      <div className="pp-obsal">
        <div className="pp-field">
          <label className="pp-field__label" htmlFor={`obs-al-${aluno.id}`}>Como a criança se desenvolveu neste bimestre</label>
          <textarea id={`obs-al-${aluno.id}`} className="pp-field__control pp-field__control--area" rows={8} maxLength={MAX} readOnly={somenteLeitura} autoFocus={!somenteLeitura}
            placeholder="Conquistas, interesses, interações, o que ainda precisa de apoio..." value={t} onChange={e => setT(e.target.value)} />
          <span className="pp-field__hint pp-obsal__conta">{t.length}/{MAX}</span>
        </div>
        {!somenteLeitura && anterior?.texto && (
          <details className="pp-obsal__ant">
            <summary>Ver a observação do {anterior.bim}</summary>
            <p>{anterior.texto}</p>
            {!t.trim() && <Button variant="secondary" size="sm" onClick={() => setT(anterior.texto)}>Usar como base</Button>}
          </details>
        )}
      </div>
    </Modal>
  );
}
