import { Pcd } from '../components/Pcd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, SearchField, Select } from '../components/controls';
import { Modal, useToast } from '../components/overlays';
import { ANOS_LETIVOS, ContextoModal, ContextoPagina, type Contexto } from '../components/contexto';
import { CampoNota } from '../components/CampoNota';
import { CampoData } from '../components/CampoData';
import { FiltroAlunos, FiltroSituacao, ReplicarPop, rotuloFiltro, Situacao, type Filtro } from './NotasPage';
import { useColunasRedimensionaveis } from '../lib/colunas';
import { usePendencia } from '../lib/pendencias';
import { alunosDaTurma, disciplinas, periodos, turmas, unidades, type Aluno, type Situacao as Sit } from '../data/mock';
import { pad, TODAY, toISO } from '../lib/agenda';
import { periodoFechado } from '../lib/notas';
import {
  chaveM, dataCurta, DIAGNOSTICOS, diagnostico, fmt1, fmt2, fmtIdade, fmtIdadeCurta, idadeMeses, imcDe, LIMITES, MEDIDA_VAZIA, medidasIniciais,
  nascimentoDe, percentil, periodoNoAno, problemas, referencia, sexoDe, type Campo, type Diag, type Medida, type Sexo,
} from '../lib/antropometria';

/* =====================================================================
   Antropometria — tela de lançamento e consulta (AN-01 a AN-03)
   - Visão Bimestre: uma medição por aluno no bimestre escolhido (e não "a última
     de qualquer período", como no sistema atual). Data da medição editável; sem data,
     vale a de hoje. Altura, peso, calçado e roupa no padrão do campo de nota
     (Enter grava no rascunho e desce). IMC, percentil e diagnóstico calculados na hora.
   - Visão Anual: as 4 medições do ano lado a lado + minigráfico do IMC.
   - Gráfico de evolução: todas as medições do aluno (anos anteriores inclusive), com datas.
   - Valores fora da faixa não são gravados: a linha fica marcada e o Salvar espera a correção.
   ===================================================================== */
type Visao = 'bimestre' | 'ano';
const FILTROS: { id: Filtro; rotulo: string; dica: string }[] = [
  { id: 'todos', rotulo: 'Todos os alunos', dica: '' },
  { id: 'sem', rotulo: 'Sem medição', dica: 'nenhuma medida no período' },
  { id: 'com', rotulo: 'Com medição', dica: 'altura e peso lançados' },
  { id: 'incompletas', rotulo: 'Medição incompleta', dica: 'falta altura ou peso' },
  { id: 'atencao', rotulo: 'Fora da eutrofia', dica: 'magreza, sobrepeso ou obesidade' },
];
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nomeBim = (id: string) => periodos.find(p => p.id === id)!.nome.replace('BIMESTRE', 'bimestre');
const HOJE = toISO(TODAY);

type Props = { ctx: Contexto; setCtx: (c: Contexto) => void };

export function AntropometriaPage({ ctx, setCtx }: Props) {
  const gradeRef = useRef<HTMLDivElement>(null);
  useColunasRedimensionaveis(gradeRef);
  const toast = useToast();
  const [trocando, setTrocando] = useState(false);
  const [visao, setVisao] = useState<Visao>('bimestre');
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro[]>([]);
  const [sitFiltro, setSitFiltro] = useState<Sit[]>([]);
  const [evolucao, setEvolucao] = useState<Aluno | null>(null);
  const [popData, setPopData] = useState<{ el: HTMLElement; valor: string } | null>(null);
  const [escolherData, setEscolherData] = useState<string | null>(null);
  const [repBim, setRepBim] = useState(false);

  const turma = turmas.find(t => t.id === ctx.turmaId && t.unidadeId === ctx.unidadeId);
  const disc = disciplinas.find(d => d.id === ctx.disciplinaId);
  const pronto = !!(ctx.ano && turma && disc && ctx.periodoId);
  const ano = ctx.ano ?? '2026';
  const per = ctx.periodoId ?? 'b4';
  const fechado = periodoFechado(ano, per);
  const datas = periodoNoAno(ano, per);
  const escola = unidades.find(u => u.id === ctx.unidadeId);

  /* ---------- medições: base (histórico) + salvas + rascunho */
  const base = useMemo(() => (turma ? medidasIniciais(turma.id) : {}), [turma]);
  const [salvas, setSalvas] = useState<Record<string, Medida>>({});
  const [rasc, setRasc] = useState<Record<string, Partial<Medida>>>({});
  const lerSalva = (k: string): Medida => salvas[k] ?? base[k] ?? MEDIDA_VAZIA;
  const ler = (k: string): Medida => ({ ...lerSalva(k), ...rasc[k] });
  const mudou = (k: string, c: Campo) => !!rasc[k] && c in rasc[k]! && rasc[k]![c] !== lerSalva(k)[c];
  const alteradas = Object.keys(rasc).filter(k => (Object.keys(rasc[k]) as Campo[]).some(c => mudou(k, c)));
  const sujo = alteradas.length > 0;
  const mudar = (k: string, c: Campo, v: Medida[Campo]) => setRasc(r => {
    const atual = { ...lerSalva(k), ...r[k] };
    const novo: Partial<Medida> = { ...r[k], [c]: v };
    if (c !== 'data' && !atual.data) novo.data = HOJE < datas.fim ? (HOJE > datas.inicio ? HOJE : datas.inicio) : datas.fim; // AN-03: sem data, vale hoje
    return { ...r, [k]: novo };
  });
  useEffect(() => { setRasc({}); setFiltro([]); setSitFiltro([]); setBusca(''); }, [ano, ctx.turmaId]);

  const [confirmar, setConfirmar] = useState<null | { acao: () => void }>(null);
  const comCuidado = (acao: () => void) => (sujo ? setConfirmar({ acao }) : acao());

  /* ---------- linhas */
  const alunos = useMemo(() => (turma ? alunosDaTurma(turma.id) : []), [turma]);
  type Linha = { a: Aluno; sit: Sit; inativo: boolean; saiu: boolean; sexo: Sexo; nasc: string; k: string; m: Medida; imc: number | null; pct: number | null; diag: Diag | null; meses: number | null; erros: string[] };
  const calc = (nasc: string, sexo: Sexo, m: Medida) => {
    const imc = imcDe(m);
    const meses = m.data ? idadeMeses(nasc, m.data) : null;
    const pct = imc != null && meses != null ? percentil(imc / 100, sexo, meses) : null;
    return { imc, meses, pct, diag: pct != null ? diagnostico(pct, meses!) : null };
  };
  const linhas: Linha[] = alunos.map(a => {
    const nasc = nascimentoDe(a, turma!.id), sexo = sexoDe(a), k = chaveM(ano, a.id, per), m = ler(k);
    const sit: Sit = Number(ano) < 2026 && a.situacao === 'Cursando' ? 'Aprovado' : a.situacao;
    return { a, sit, inativo: sit !== 'Cursando', saiu: sit !== 'Cursando' && sit !== 'Aprovado', sexo, nasc, k, m, ...calc(nasc, sexo, m), erros: alteradas.includes(k) ? problemas(m, datas) : [] };
  });
  const anualDe = (l: Linha) => periodos.map(p => { const m = ler(chaveM(ano, l.a.id, p.id)); return { p, m, ...calc(l.nasc, l.sexo, m) }; });
  const passa = (l: Linha, f: Filtro) => {
    if (f === 'todos') return true;
    const ms = visao === 'bimestre' ? [{ m: l.m, diag: l.diag }] : anualDe(l);
    if (f === 'sem') return ms.every(x => x.m.altura == null && x.m.peso == null);
    if (f === 'com') return ms.some(x => x.m.altura != null && x.m.peso != null);
    if (f === 'incompletas') return ms.some(x => (x.m.altura == null) !== (x.m.peso == null));
    if (f === 'atencao') return ms.some(x => x.diag && x.diag.id !== 'eutrofia');
    return true;
  };
  const q = norm(busca.trim());
  const daBusca = linhas.filter(l => !q || norm(l.a.nome).includes(q) || String(l.a.numero) === q);
  const base2 = daBusca.filter(l => !sitFiltro.length || sitFiltro.includes(l.sit));
  const contagemSit = (x: Sit | 'todas') => daBusca.filter(l => x === 'todas' || l.sit === x).length;
  const visiveis = base2.filter(l => filtro.every(f => passa(l, f)));
  const contagem = (f: Filtro) => base2.filter(l => passa(l, f)).length;
  const comErro = linhas.filter(l => l.erros.length).length;
  const medidos = linhas.filter(l => !l.inativo && l.m.altura != null && l.m.peso != null).length;
  const ativos = linhas.filter(l => !l.inativo).length;

  const salvar = () => {
    const n = alteradas.length;
    setSalvas(s => { const o = { ...s }; for (const k of alteradas) o[k] = ler(k); return o; });
    setRasc({});
    toast(`${n} ${n === 1 ? 'medição salva' : 'medições salvas'}. IMC e diagnóstico atualizados.`);
  };
  usePendencia({ sujo, resumo: `${alteradas.length} ${alteradas.length === 1 ? 'medição alterada' : 'medições alteradas'}`, salvar,
    bloqueio: comErro ? `${comErro} ${comErro === 1 ? 'linha marcada' : 'linhas marcadas'} com “Conferir”.` : undefined });
  const podeEditar = pronto && visao === 'bimestre' && !fechado;
  const maxData = HOJE < datas.fim ? HOJE : datas.fim;
  /* replicar a data da medição para outros alunos (no mesmo bimestre) */
  const cursando = linhas.filter(l => !l.inativo);
  const semData = cursando.filter(l => !l.m.data);
  const aplicarData = (ids: string[], v: string) => {
    setRasc(r => { const o = { ...r }; for (const l of linhas) if (ids.includes(l.a.id)) o[l.k] = { ...o[l.k], data: v }; return o; });
    toast(`Data ${dataCurta(v)} aplicada a ${ids.length} ${ids.length === 1 ? 'aluno' : 'alunos'}. Confira e salve.`);
  };
  /* replicar medições de um bimestre para os seguintes */
  const aplicarBimestres = (mud: { k: string; patch: Partial<Medida> }[], destinos: string[]) => {
    setRasc(r => { const o = { ...r }; for (const { k, patch } of mud) o[k] = { ...o[k], ...patch }; return o; });
    const fora = destinos.filter(d => d !== per);
    toast(`${mud.length} ${mud.length === 1 ? 'medição replicada' : 'medições replicadas'} para o ${destinos.map(nomeBim).join(' e o ')}. ${fora.length ? 'Abra o bimestre para conferir e' : 'Confira e'} salve.`);
  };
  const irParaBimestre = (p: string) => { setVisao('bimestre'); setCtx({ ...ctx, periodoId: p }); };

  /* histórico completo do aluno (para o gráfico) */
  const historico = (a: Aluno) => {
    const nasc = nascimentoDe(a, turma!.id), sexo = sexoDe(a);
    return ['2024', '2025', '2026'].flatMap(y => periodos.map(p => ({ ano: y, per: p.id, m: ler(chaveM(y, a.id, p.id)) })))
      .filter(x => x.m.data && x.m.altura != null && x.m.peso != null)
      .map(x => ({ ...x, ...calc(nasc, sexo, x.m) }))
      .sort((x, y) => x.m.data.localeCompare(y.m.data));
  };

  return (
    <div className="pp-page pp-notas pp-antro">
      <div className="pp-page__head">
        <div>
          <h1 className="pp-page__title">Antropometria</h1>
          <p className="pp-page__subtitle">Registre altura, peso, calçado e roupa de cada aluno e acompanhe o IMC ao longo do tempo.</p>
        </div>
        <ContextoPagina ctx={ctx} onTrocar={() => comCuidado(() => setTrocando(true))}
          dica={trocando || pronto ? undefined : 'Clique aqui para escolher\nescola, turma e disciplina.'} />
      </div>

      <div className="pp-panel pp-notas__box">
        <div className={`pp-notas__bar ${pronto ? '' : 'is-locked'}`}>
          <div className="pp-notas__busca"><SearchField size="sm" value={busca} onChange={setBusca} placeholder="Buscar aluno pelo nome ou número..." label="Buscar aluno" /></div>
          <FiltroAlunos filtro={filtro} setFiltro={setFiltro} contagem={contagem} disabled={!pronto} opcoes={FILTROS} />
          {filtro.map(id => (
            <button key={id} type="button" className="pp-notas__chip" onClick={() => setFiltro(filtro.filter(x => x !== id))}>{rotuloFiltro(FILTROS, id)}<span aria-hidden>×</span></button>
          ))}
          <span className="pp-notas__conta" aria-live="polite">{pronto ? `${visiveis.length} de ${alunos.length} alunos` : ''}</span>
          <div className="pp-notas__visao">
            {pronto && visao === 'bimestre' && fechado && <span className="pp-tag pp-notas__fechado" title="O período de lançamento deste bimestre foi encerrado"><Icon name="cadeado" size={12} />Bimestre fechado</span>}
            <div className="pp-toggle-pair" role="group" aria-label="Visualização">
              <button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-toggle-pair__a pp-vtoggle" aria-pressed={visao === 'bimestre'} disabled={visao === 'bimestre' || !pronto} onClick={() => setVisao('bimestre')}>Bimestre</button>
              <button type="button" className="pp-iconbtn pp-iconbtn--toggle pp-toggle-pair__b pp-vtoggle" aria-pressed={visao === 'ano'} disabled={visao === 'ano' || !pronto} onClick={() => setVisao('ano')}>Anual</button>
            </div>
            {visao === 'bimestre'
              ? <Select label="Bimestre" icon="ctx-periodo" placeholder="Bimestre" width={176} value={per} disabled={!pronto}
                  options={periodos.map(p => ({ value: p.id, label: p.nome.replace('BIMESTRE', 'Bimestre') }))} onChange={v => comCuidado(() => setCtx({ ...ctx, periodoId: v }))} />
              : <Select label="Ano letivo" icon="calendar" placeholder="Ano" width={176} value={ano} disabled={!pronto}
                  options={ANOS_LETIVOS.map(a => ({ value: a, label: `Ano letivo ${a}` }))} onChange={v => comCuidado(() => setCtx({ ...ctx, ano: v }))} />}
          </div>
        </div>

        <div className="pp-notas__scroll" data-grade ref={gradeRef}>
          <div className="pp-notas__print" aria-hidden>
            <b>Antropometria · {visao === 'ano' ? `Ano letivo ${ano}` : `${nomeBim(per)} de ${ano}`}</b>
            <span>{escola?.nome} · {turma?.nome} · {turma?.turno}</span>
          </div>
          {!pronto ? <Fantasma /> : visao === 'bimestre' ? (
            <table className="pp-grid pp-grid--antro">
              <thead>
                <tr>
                  <th className="is-num">Nº</th><th className="is-nome">Nome completo</th>
                  <th className="is-sit"><FiltroSituacao valor={sitFiltro} onChange={setSitFiltro} contagem={contagemSit} /></th>
                  <th className="is-data"><b>Data</b><small>da medição</small></th>
                  <th className="is-idade"><b>Idade</b><small>na medição</small></th>
                  <th className="is-sexo"><b>Sexo</b></th>
                  <th className="is-med"><b>Altura</b><small>metros</small></th>
                  <th className="is-med"><b>Peso</b><small>quilos</small></th>
                  <th className="is-imc"><b>IMC</b><small>kg/m²</small></th>
                  <th className="is-diag"><b>Diagnóstico</b><small>IMC por idade · percentil</small></th>
                  <th className="is-calc"><b>Calçado</b><small>número</small></th>
                  <th className="is-roupa"><b>Roupa</b><small>tamanho</small></th>
                  <th className="is-evo"><b>Evolução</b></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((l, i) => {
                  const edita = podeEditar && !l.inativo;
                  const dica = l.inativo ? `Situação “${l.sit}”: somente consulta` : fechado ? 'Bimestre fechado: somente consulta' : undefined;
                  return (
                    <tr key={l.a.id} className={`${l.saiu ? 'is-saida' : l.inativo ? 'is-inativo' : ''} ${l.erros.length ? 'is-erro' : ''}`}>
                      <td className="is-num">{pad(l.a.numero)}</td>
                      <td className="is-nome">{l.a.nome}<Pcd id={l.a.id} /></td>
                      <td className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>
                      <td className="is-data">
                        {edita
                          ? <CampoData valor={l.m.data} min={datas.inicio} max={maxData} hoje={HOJE} rotulo={`Data da medição de ${l.a.nome}`} alterada={mudou(l.k, 'data')}
                              onMudar={v => mudar(l.k, 'data', v)} onReplicar={el => setPopData({ el, valor: l.m.data })} />
                          : <span className="pp-adata is-leitura" title={dica}>{dataCurta(l.m.data)}</span>}
                      </td>
                      <td className="is-idade">{l.meses != null ? <span title={fmtIdade(l.meses)}>{fmtIdadeCurta(l.meses)}</span> : <Vazio />}</td>
                      <td className="is-sexo"><span className="pp-sexo" title={l.sexo === 'F' ? 'Feminino' : 'Masculino'}>{l.sexo}</span></td>
                      <td className="is-med">
                        <CampoNota valor={l.m.altura} casas={2} nome="Altura" unidade="m" max={LIMITES.altura.max} rotulo={`Altura de ${l.a.nome} em metros`} linha={i} col={0} largura={92}
                          travado={!edita} dica={dica} alterada={mudou(l.k, 'altura')} placeholder="0,00" baixa={l.m.altura != null && l.m.altura < LIMITES.altura.min}
                          onMudar={v => mudar(l.k, 'altura', v)} />
                      </td>
                      <td className="is-med">
                        <CampoNota valor={l.m.peso} casas={1} nome="Peso" feminino={false} unidade="kg" max={LIMITES.peso.max} rotulo={`Peso de ${l.a.nome} em quilos`} linha={i} col={1} largura={92}
                          travado={!edita} dica={dica} alterada={mudou(l.k, 'peso')} placeholder="0,0" baixa={l.m.peso != null && l.m.peso < LIMITES.peso.min}
                          onMudar={v => mudar(l.k, 'peso', v)} />
                      </td>
                      <td className="is-imc">{l.erros.length ? <span className="pp-aerro" title={l.erros.join('\n')}><Icon name="question" size={12} />Conferir</span> : <b className={`pp-imc is-${l.diag?.id ?? 'vazio'}`}>{fmt2(l.imc)}</b>}</td>
                      <td className="is-diag">{l.diag && !l.erros.length ? <DiagChip d={l.diag} pct={l.pct!} /> : <Vazio />}</td>
                      <td className="is-calc">
                        <CampoNota valor={l.m.calcado} casas={0} nome="Calçado" feminino={false} max={LIMITES.calcado.max} rotulo={`Número do calçado de ${l.a.nome}`} linha={i} col={2} largura={64}
                          travado={!edita} dica={dica} alterada={mudou(l.k, 'calcado')} onMudar={v => mudar(l.k, 'calcado', v)} />
                      </td>
                      <td className="is-roupa">
                        {edita
                          ? <CampoTexto valor={l.m.roupa} max={LIMITES.roupa} linha={i} col={3} alterada={mudou(l.k, 'roupa')} rotulo={`Tamanho da roupa de ${l.a.nome}`} onMudar={v => mudar(l.k, 'roupa', v)} />
                          : <span className="pp-aroupa">{l.m.roupa || '–'}</span>}
                      </td>
                      <td className="is-evo">
                        <button type="button" className="pp-evobtn" onClick={() => setEvolucao(l.a)} aria-label={`Ver a evolução de ${l.a.nome}`} title="Gráfico de evolução">
                          <Icon name="grafico" size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="pp-grid pp-grid--antro pp-grid--antroano">
              <thead>
                <tr>
                  <th className="is-num">Nº</th><th className="is-nome">Nome completo</th>
                  <th className="is-sit"><FiltroSituacao valor={sitFiltro} onChange={setSitFiltro} contagem={contagemSit} /></th>
                  <th className="is-sexo"><b>Sexo</b></th>
                  <th className="is-idade"><b>Idade</b><small>hoje</small></th>
                  {periodos.map(p => <th key={p.id} className="is-abim"><b>{p.nome.slice(0, 2)} Bim</b><small>altura · peso · IMC</small></th>)}
                  <th className="is-spark"><b>IMC no ano</b><small>clique para ver a evolução</small></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map(l => {
                  const an = anualDe(l);
                  return (
                    <tr key={l.a.id} className={l.saiu ? 'is-saida' : l.inativo ? 'is-inativo' : ''}>
                      <td className="is-num">{pad(l.a.numero)}</td>
                      <td className="is-nome">{l.a.nome}<Pcd id={l.a.id} /></td>
                      <td className="is-sit"><Situacao sit={l.sit} desde={l.sit === l.a.situacao ? l.a.desde : undefined} /></td>
                      <td className="is-sexo"><span className="pp-sexo">{l.sexo}</span></td>
                      <td className="is-idade">{fmtIdadeCurta(idadeMeses(l.nasc, HOJE))}</td>
                      {an.map(x => (
                        <td key={x.p.id} className="is-abim">
                          {x.m.altura == null && x.m.peso == null
                            ? <button type="button" className="pp-abim is-vazio" onClick={() => irParaBimestre(x.p.id)} title={`${nomeBim(x.p.id)}: sem medição (clique para abrir)`}>Sem medição</button>
                            : <button type="button" className="pp-abim" onClick={() => irParaBimestre(x.p.id)} title={`${nomeBim(x.p.id)} · ${dataCurta(x.m.data)}${x.diag ? ` · ${x.diag.nome} (P${Math.round(x.pct!)})` : ''} (clique para abrir)`}>
                                <span className="pp-abim__med">{x.m.altura != null ? `${fmt2(x.m.altura)} m` : '–'} · {x.m.peso != null ? `${fmt1(x.m.peso)} kg` : '–'}</span>
                                <span className="pp-abim__imc"><i className={`pp-dot is-${x.diag?.id ?? 'vazio'}`} />IMC {fmt2(x.imc)}<small>{x.m.data ? dataCurta(x.m.data).slice(0, 5) : ''}</small></span>
                              </button>}
                        </td>
                      ))}
                      <td className="is-spark">
                        <button type="button" className="pp-sparkbtn" onClick={() => setEvolucao(l.a)} aria-label={`Ver a evolução de ${l.a.nome}`}>
                          <Spark pts={an.map(x => (x.imc != null ? x.imc / 100 : null))} />
                          <Icon name="grafico" size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {pronto && visiveis.length === 0 && (
            <div className="pp-notas__vazio" role="status">
              <Icon name="search" size={18} />
              <p>Nenhum aluno encontrado{q ? ` para “${busca.trim()}”` : ''}.</p>
              <Button variant="secondary" size="sm" onClick={() => { setBusca(''); setFiltro([]); setSitFiltro([]); }}>Limpar busca e filtro</Button>
            </div>
          )}
        </div>

        <footer className="pp-notas__actions" aria-label="Ações da antropometria">
          {pronto ? (
            <dl className="pp-legenda" aria-label="Legenda">
              {DIAGNOSTICOS.map(d => <div key={d.id} title={d.faixa}><dt className={`pp-dot is-${d.id}`} /><dd>{d.nome}</dd></div>)}
              <div className="is-escala"><dd>{visao === 'bimestre' ? <><b>{medidos}</b> de {ativos} alunos medidos no {nomeBim(per)} · </> : null}IMC = peso ÷ altura²</dd></div>
            </dl>
          ) : <div className="pp-legenda" />}
          {sujo && (
            <span className="pp-plan__dirty"><i aria-hidden />{alteradas.length} {alteradas.length === 1 ? 'medição alterada' : 'medições alteradas'}
              {comErro > 0 && <em className="pp-antro__conferir">· {comErro} para conferir</em>}
              <button type="button" className="pp-notas__descartar" onClick={() => setRasc({})}>Descartar</button>
            </span>
          )}
          <div className="pp-notas__btns">
            <Button variant="secondary" size="sm" icon="replicar" disabled={!pronto || visao !== 'bimestre'} onClick={() => setRepBim(true)}>Replicar</Button>
            <Button variant="secondary" size="sm" icon="imprimir" disabled={!pronto} onClick={() => window.print()}>Imprimir</Button>
            <Button size="sm" icon="salvar" disabled={!sujo || comErro > 0} onClick={salvar}>Salvar</Button>
          </div>
        </footer>
        <ContextoModal dentro open={trocando} ctx={ctx} onClose={() => setTrocando(false)} onAplicar={c => setCtx(c)} />
      </div>

      {evolucao && turma && (
        <EvolucaoModal aluno={evolucao} turma={`${turma.nome} · ${turma.turno}`} sexo={sexoDe(evolucao)} nasc={nascimentoDe(evolucao, turma.id)}
          pontos={historico(evolucao)} onClose={() => setEvolucao(null)}
          onAbrir={p => { setEvolucao(null); irParaBimestre(p); }} anoAtual={ano} />
      )}
      {popData && (
        <ReplicarPop el={popData.el} rotuloValor={dataCurta(popData.valor)} rotuloCol="data da medição" termo="data" semNota={semData.length} todos={cursando.length}
          textos={{ cabeca: 'como', sem: 'Alunos sem data neste bimestre', semDica: 'mantém as datas já lançadas', semVazio: 'todos já têm data', todosDica: 'substitui as datas já lançadas' }}
          onClose={() => setPopData(null)}
          onEscolher={modo => {
            const v = popData.valor; setPopData(null);
            if (modo === 'escolher') setEscolherData(v);
            else aplicarData((modo === 'sem' ? semData : cursando).map(l => l.a.id), v);
          }} />
      )}
      {escolherData && (
        <EscolherAlunosModal titulo="Replicar data da medição" subtitulo={`${dataCurta(escolherData)} · ${nomeBim(per)}`}
          alunos={cursando.map(l => ({ a: l.a, info: l.m.data ? dataCurta(l.m.data) : 'sem data', vazio: !l.m.data }))}
          inicial={semData.map(l => l.a.id)} rotuloSem={`Sem data (${semData.length})`}
          onClose={() => setEscolherData(null)} onAplicar={ids => { aplicarData(ids, escolherData); setEscolherData(null); }} />
      )}
      {repBim && turma && (
        <ReplicarMedicoesModal ano={ano} per={per} alunos={cursando.map(l => l.a)} ler={(a, p) => ler(chaveM(ano, a, p))}
          onClose={() => setRepBim(false)} onAplicar={(mud, destinos) => { aplicarBimestres(mud, destinos); setRepBim(false); }} />
      )}
      {confirmar && (
        <Modal open onClose={() => setConfirmar(null)} title="Descartar alterações?" width={500}
          footer={<>
            <Button variant="secondary" size="sm" onClick={() => setConfirmar(null)}>Voltar</Button>
            <Button variant="secondary" size="sm" onClick={() => { setRasc({}); confirmar.acao(); setConfirmar(null); }}>Descartar e continuar</Button>
            <Button size="sm" disabled={comErro > 0} onClick={() => { salvar(); confirmar.acao(); setConfirmar(null); }}>Salvar e continuar</Button>
          </>}>
          <p className="pp-plan__modal-txt">Há {alteradas.length} {alteradas.length === 1 ? 'medição alterada que ainda não foi salva' : 'medições alteradas que ainda não foram salvas'}.</p>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================ peças */
const Vazio = () => <span className="pp-avazio">–</span>;

export function DiagChip({ d, pct }: { d: Diag; pct?: number }) {
  return (
    <span className={`pp-diag is-${d.id}`} title={`${d.nome}: ${d.faixa}`}>
      {d.nome}{pct != null && <small>P{pct < 1 ? '<1' : pct > 99 ? '>99' : Math.round(pct)}</small>}
    </span>
  );
}

/** Campo de texto curto (tamanho da roupa) com a mesma navegação do campo de nota. */
function CampoTexto({ valor, max, linha, col, alterada, rotulo, onMudar }: { valor: string; max: number; linha: number; col: number; alterada: boolean; rotulo: string; onMudar: (v: string) => void }) {
  const mover = (el: HTMLInputElement, dl: number, dc: number) => {
    const todos = [...(el.closest('[data-grade]')?.querySelectorAll<HTMLInputElement>('input[data-l]:not([readonly])') ?? [])];
    const alvo = dl
      ? todos.filter(x => Number(x.dataset.c) === col && Math.sign(Number(x.dataset.l) - linha) === dl).sort((a, b) => dl * (Number(a.dataset.l) - Number(b.dataset.l)))[0]
      : todos.filter(x => Number(x.dataset.l) === linha && Math.sign(Number(x.dataset.c) - col) === dc).sort((a, b) => dc * (Number(a.dataset.c) - Number(b.dataset.c)))[0];
    if (alvo) { alvo.focus(); alvo.closest('tr')?.scrollIntoView({ block: 'nearest' }); }
  };
  return (
    <span className={`pp-nota pp-atexto ${alterada ? 'is-alterada' : ''}`}>
      <input className="pp-nota__input" value={valor} maxLength={max} placeholder="–" aria-label={rotulo} data-l={linha} data-c={col} autoComplete="off"
        onFocus={e => e.currentTarget.select()} onChange={e => onMudar(e.target.value.toUpperCase())}
        onKeyDown={e => {
          const el = e.currentTarget;
          if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mover(el, e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : 1, 0); }
          else if (e.key === 'ArrowLeft' && el.selectionStart === 0 && el.selectionEnd === 0) { e.preventDefault(); mover(el, 0, -1); }
        }} />
    </span>
  );
}

function Spark({ pts }: { pts: (number | null)[] }) {
  const W = 84, H = 26, v = pts.filter((x): x is number => x != null);
  if (v.length === 0) return <span className="pp-spark is-vazio">sem medições</span>;
  const lo = Math.min(...v) - 0.4, hi = Math.max(...v) + 0.4;
  const xy = pts.map((p, i) => (p == null ? null : [6 + i * ((W - 12) / 3), H - 4 - ((p - lo) / (hi - lo)) * (H - 8)] as const));
  const seg = xy.filter(Boolean) as (readonly [number, number])[];
  return (
    <svg className="pp-spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <polyline points={seg.map(p => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {seg.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === seg.length - 1 ? 3 : 2} fill={i === seg.length - 1 ? 'currentColor' : 'var(--pp-white)'} stroke="currentColor" strokeWidth="1.5" />)}
    </svg>
  );
}

function Fantasma() {
  return (
    <table className="pp-grid is-fantasma" aria-hidden>
      <thead><tr><th className="is-num">Nº</th><th className="is-nome">Nome completo</th><th>Data</th><th>Idade</th><th>Altura</th><th>Peso</th><th>IMC</th><th>Diagnóstico</th><th>Calçado</th><th>Roupa</th></tr></thead>
      <tbody>{Array.from({ length: 8 }, (_, i) => <tr key={i}>{Array.from({ length: 10 }, (_, j) => <td key={j}><i style={{ width: j === 1 ? 160 : 48 }} /></td>)}</tr>)}</tbody>
    </table>
  );
}

/* ------------------------------------------------------------ gráfico de evolução */
type Ponto = { ano: string; per: string; m: Medida; imc: number | null; pct: number | null; diag: Diag | null; meses: number | null };
type Serie = 'imc' | 'altura' | 'peso';
const SERIES: { id: Serie; rotulo: string; unid: string; val: (p: Ponto) => number; fmt: (v: number) => string }[] = [
  { id: 'imc', rotulo: 'IMC', unid: 'kg/m²', val: p => p.imc! / 100, fmt: v => v.toFixed(2).replace('.', ',') },
  { id: 'altura', rotulo: 'Altura', unid: 'm', val: p => p.m.altura! / 100, fmt: v => v.toFixed(2).replace('.', ',') },
  { id: 'peso', rotulo: 'Peso', unid: 'kg', val: p => p.m.peso! / 10, fmt: v => v.toFixed(1).replace('.', ',') },
];
const dia = (iso: string) => new Date(iso + 'T12:00').getTime();
const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function EvolucaoModal({ aluno, turma, sexo, nasc, pontos, onClose, onAbrir, anoAtual }: {
  aluno: Aluno; turma: string; sexo: Sexo; nasc: string; pontos: Ponto[]; onClose: () => void; onAbrir: (per: string) => void; anoAtual: string;
}) {
  const [serie, setSerie] = useState<Serie>('imc');
  const [hover, setHover] = useState<number | null>(null);
  const s = SERIES.find(x => x.id === serie)!;
  const W = 640, H = 270, M = { t: 14, r: 16, b: 30, l: 44 };
  const ultimo = pontos[pontos.length - 1];
  const imprimir = () => {
    document.body.classList.add('pp-print-modal');
    const fim = () => { document.body.classList.remove('pp-print-modal'); removeEventListener('afterprint', fim); };
    addEventListener('afterprint', fim);
    window.print();
  };

  const corpo = (() => {
    if (pontos.length === 0) return <p className="pp-evo__vazio">Ainda não há medições com altura e peso para este aluno.</p>;
    const x0 = dia(pontos[0].m.data) - 20 * 864e5, x1 = dia(ultimo.m.data) + 20 * 864e5;
    const vals = pontos.map(s.val);
    // faixas de referência do IMC (P3, P85, P97) ao longo das datas
    const amostras = serie === 'imc' ? Array.from({ length: 40 }, (_, i) => {
      const t = x0 + (x1 - x0) * (i / 39), iso = toISO(new Date(t));
      const r = referencia(sexo, idadeMeses(nasc, iso));
      return { t, p3: r[0], p85: r[3], p97: r[4] };
    }) : [];
    const todos = [...vals, ...amostras.flatMap(a => [a.p3, a.p97])];
    let lo = Math.min(...todos), hi = Math.max(...todos);
    const pad_ = (hi - lo) * 0.12 || 1; lo -= pad_; hi += pad_;
    if (serie === 'imc') { lo = Math.floor(lo); hi = Math.ceil(hi); }
    const X = (t: number) => M.l + ((t - x0) / (x1 - x0)) * (W - M.l - M.r);
    const Y = (v: number) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b);
    const passo = serie === 'peso' ? Math.max(2, Math.ceil((hi - lo) / 5)) : serie === 'altura' ? 0.05 : Math.max(1, Math.ceil((hi - lo) / 6));
    const ticks: number[] = []; for (let v = Math.ceil(lo / passo) * passo; v <= hi + 1e-9; v += passo) ticks.push(+v.toFixed(2));
    const xTicks: number[] = [];
    { const d = new Date(x0); d.setDate(1); d.setMonth(d.getMonth() + 1); const meses = (x1 - x0) / (30 * 864e5), cada = meses > 26 ? 6 : meses > 12 ? 3 : 2;
      while (d.getTime() < x1) { if (d.getMonth() % cada === 0) xTicks.push(d.getTime()); d.setMonth(d.getMonth() + 1); } }
    const faixa = (a: (x: typeof amostras[0]) => number, b: (x: typeof amostras[0]) => number) =>
      [...amostras.map(p => `${X(p.t)},${Y(Math.min(hi, Math.max(lo, a(p))))}`), ...[...amostras].reverse().map(p => `${X(p.t)},${Y(Math.min(hi, Math.max(lo, b(p))))}`)].join(' ');
    const linhaRef = (f: (x: typeof amostras[0]) => number) => amostras.map(p => `${X(p.t)},${Y(f(p))}`).join(' ');
    const pts = pontos.map((p, i) => ({ x: X(dia(p.m.data)), y: Y(vals[i]), p, v: vals[i] }));
    const h = hover != null ? pts[hover] : null;
    const onMove = (e: React.PointerEvent<SVGRectElement>) => {
      const r = e.currentTarget.getBoundingClientRect(), mx = ((e.clientX - r.left) / r.width) * (W - M.l - M.r) + M.l;
      let best = 0; pts.forEach((p, i) => { if (Math.abs(p.x - mx) < Math.abs(pts[best].x - mx)) best = i; });
      setHover(best);
    };
    return (
      <div className="pp-evo__chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${s.rotulo} de ${aluno.nome} ao longo do tempo`}>
          {serie === 'imc' && <>
            <polygon className="pp-evo__faixa is-baixo" points={faixa(() => lo, p => p.p3)} />
            <polygon className="pp-evo__faixa is-ok" points={faixa(p => p.p3, p => p.p85)} />
            <polygon className="pp-evo__faixa is-alto" points={faixa(p => p.p85, p => p.p97)} />
            <polygon className="pp-evo__faixa is-muito" points={faixa(p => p.p97, () => hi)} />
            {(['p3', 'p85', 'p97'] as const).map(k => <polyline key={k} className="pp-evo__ref" points={linhaRef(p => p[k])} />)}
            {(['p3', 'p85', 'p97'] as const).map(k => { const a = amostras[amostras.length - 1]; const y = Y(a[k]); return y > M.t + 4 && y < H - M.b - 2 ? <text key={k} className="pp-evo__reftxt" x={W - M.r - 2} y={y - 4} textAnchor="end">{k.toUpperCase()}</text> : null; })}
          </>}
          {ticks.map(v => <g key={v}><line className="pp-evo__grid" x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} /><text className="pp-evo__eixo" x={M.l - 8} y={Y(v) + 4} textAnchor="end">{s.fmt(v).replace(/,00$|,0$/, '')}</text></g>)}
          {xTicks.map(t => { const d = new Date(t); return <text key={t} className="pp-evo__eixo" x={X(t)} y={H - 10} textAnchor="middle">{MESES_C[d.getMonth()]}{d.getMonth() === 0 || t === xTicks[0] ? `/${String(d.getFullYear()).slice(2)}` : ''}</text>; })}
          <line className="pp-evo__base" x1={M.l} x2={W - M.r} y1={H - M.b} y2={H - M.b} />
          <polyline className="pp-evo__linha" points={pts.map(p => `${p.x},${p.y}`).join(' ')} />
          {h && <line className="pp-evo__cruz" x1={h.x} x2={h.x} y1={M.t} y2={H - M.b} />}
          {pts.map((p, i) => <circle key={i} className={`pp-evo__pt ${p.p.ano === anoAtual ? 'is-atual' : ''} ${hover === i ? 'is-on' : ''}`} cx={p.x} cy={p.y} r={hover === i ? 6 : 4.5} />)}
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
        {h && (
          <div className="pp-evo__tip" style={{ left: `${(h.x / W) * 100}%`, top: `${(h.y / H) * 100}%` }}>
            <b>{dataCurta(h.p.m.data)}</b>
            <span>{nomeBim(h.p.per)} de {h.p.ano} · {h.p.meses != null ? fmtIdade(h.p.meses) : ''}</span>
            <span className="pp-evo__tipv">{s.rotulo}: <b>{s.fmt(h.v)} {s.unid}</b></span>
            {serie !== 'imc' && <span>IMC {fmt2(h.p.imc)}</span>}
            {h.p.diag && <DiagChip d={h.p.diag} pct={h.p.pct!} />}
          </div>
        )}
      </div>
    );
  })();

  return (
    <Modal open onClose={onClose} title={`Evolução · ${aluno.nome}`} subtitle={`${turma} · ${sexo === 'F' ? 'Feminino' : 'Masculino'} · nascimento em ${dataCurta(nasc)} · ${fmtIdade(idadeMeses(nasc, HOJE))}`} width={760}
      footer={<>
        <Button variant="secondary" size="sm" icon="imprimir" disabled={pontos.length === 0} onClick={imprimir}>Imprimir</Button>
        <Button size="sm" onClick={onClose}>Fechar</Button>
      </>}>
      <div className="pp-evo">
        <div className="pp-evo__topo">
          <div className="pp-seg" role="radiogroup" aria-label="Medida do gráfico">
            {SERIES.map(x => <button key={x.id} type="button" role="radio" aria-checked={serie === x.id} className={`pp-seg__opt ${serie === x.id ? 'is-on pp-seg__opt--ok' : ''}`} onClick={() => setSerie(x.id)}>{x.rotulo}</button>)}
          </div>
          {ultimo && (
            <div className="pp-evo__ult">
              <span>Última medição · {dataCurta(ultimo.m.data)}</span>
              <b>{s.fmt(s.val(ultimo))} {s.unid}</b>
              {ultimo.diag && <DiagChip d={ultimo.diag} pct={ultimo.pct!} />}
            </div>
          )}
        </div>
        {corpo}
        {serie === 'imc' && pontos.length > 0 && <p className="pp-evo__nota">Faixas pelo IMC por idade e sexo: abaixo do P3 magreza, P3–P85 eutrofia, P85–P97 {pontos.some(p => (p.meses ?? 99) < 60) ? 'risco de sobrepeso (até 5 anos) ou ' : ''}sobrepeso, acima do P97 obesidade. Referência aproximada para o protótipo.</p>}
        {pontos.length > 0 && (
          <table className="pp-evo__tab">
            <thead><tr><th>Data</th><th>Período</th><th>Idade</th><th>Altura</th><th>Peso</th><th>IMC</th><th>Diagnóstico</th><th>Calçado</th><th>Roupa</th></tr></thead>
            <tbody>
              {[...pontos].reverse().map((p, i) => (
                <tr key={i}>
                  <td>{dataCurta(p.m.data)}</td>
                  <td>{p.ano === anoAtual ? <button type="button" className="pp-evo__link" onClick={() => onAbrir(p.per)}>{p.per.slice(1)}º bim/{p.ano}</button> : `${p.per.slice(1)}º bim/${p.ano}`}</td>
                  <td>{p.meses != null ? fmtIdadeCurta(p.meses) : '–'}</td>
                  <td>{fmt2(p.m.altura)} m</td>
                  <td>{fmt1(p.m.peso)} kg</td>
                  <td><b>{fmt2(p.imc)}</b></td>
                  <td>{p.diag && <DiagChip d={p.diag} pct={p.pct!} />}</td>
                  <td>{p.m.calcado ?? '–'}</td>
                  <td>{p.m.roupa || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------ escolher alunos (replicar a data) */
function EscolherAlunosModal({ titulo, subtitulo, alunos, inicial, rotuloSem, onClose, onAplicar }: {
  titulo: string; subtitulo: string; alunos: { a: Aluno; info: string; vazio: boolean }[]; inicial: string[]; rotuloSem: string;
  onClose: () => void; onAplicar: (ids: string[]) => void;
}) {
  const [sel, setSel] = useState(new Set(inicial));
  const alternar = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <Modal open onClose={onClose} title={titulo} subtitle={subtitulo} width={520}
      footer={<>
        <Button variant="secondary" size="sm" onClick={onClose}>Voltar</Button>
        <Button size="sm" disabled={!sel.size} onClick={() => onAplicar([...sel])}>{sel.size ? `Aplicar a ${sel.size} ${sel.size === 1 ? 'aluno' : 'alunos'}` : 'Escolha os alunos'}</Button>
      </>}>
      <div className="pp-rep">
        <div className="pp-rep__acoes">
          <span>Alunos <b>{sel.size}</b> de {alunos.length}</span>
          <button type="button" onClick={() => setSel(new Set(inicial))}>{rotuloSem}</button>
          <button type="button" onClick={() => setSel(new Set(alunos.map(x => x.a.id)))}>Todos</button>
          <button type="button" onClick={() => setSel(new Set())}>Nenhum</button>
        </div>
        <ul className="pp-rep__lista">
          {alunos.map(({ a, info, vazio }) => (
            <li key={a.id}>
              <label className={`pp-chk ${sel.has(a.id) ? 'is-on' : ''}`}>
                <input type="checkbox" checked={sel.has(a.id)} onChange={() => alternar(a.id)} />
                <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                <span className="pp-chk__n">{pad(a.numero)}</span>
                <span className="pp-chk__nome">{a.nome}<Pcd id={a.id} /></span>
                <span className={`pp-chk__atual ${vazio ? 'is-vazia' : ''}`}>{info}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------ replicar medições para os bimestres seguintes */
const CAMPOS_REP: { c: 'altura' | 'peso' | 'calcado' | 'roupa'; rotulo: string }[] = [
  { c: 'altura', rotulo: 'Altura' }, { c: 'peso', rotulo: 'Peso' }, { c: 'calcado', rotulo: 'Calçado' }, { c: 'roupa', rotulo: 'Roupa' },
];
const vazioM = (v: unknown) => v == null || v === '';
const resumoM = (m: Medida) => {
  const p = [m.altura != null ? `${fmt2(m.altura)} m` : null, m.peso != null ? `${fmt1(m.peso)} kg` : null, m.calcado != null ? `nº ${m.calcado}` : null, m.roupa ? `roupa ${m.roupa}` : null].filter(Boolean);
  return p.length ? p.join(' · ') : 'sem medição';
};

function ReplicarMedicoesModal({ ano, per, alunos, ler, onClose, onAplicar }: {
  ano: string; per: string; alunos: Aluno[]; ler: (alunoId: string, p: string) => Medida;
  onClose: () => void; onAplicar: (mud: { k: string; patch: Partial<Medida> }[], destinos: string[]) => void;
}) {
  const idx = (p: string) => periodos.findIndex(x => x.id === p);
  const origens = periodos.slice(0, -1); // o último bimestre não tem seguinte
  const [origem, setOrigem] = useState(idx(per) < periodos.length - 1 ? per : periodos[periodos.length - 2].id);
  const estado = (p: string) => (periodoFechado(ano, p) ? 'fechado' : periodoNoAno(ano, p).inicio > HOJE ? 'futuro' : 'aberto');
  const seguintes = periodos.slice(idx(origem) + 1);
  const abertos = seguintes.filter(p => estado(p.id) === 'aberto').map(p => p.id);
  const [destinos, setDestinos] = useState<Set<string>>(new Set(abertos));
  const [campos, setCampos] = useState<Set<string>>(new Set(CAMPOS_REP.map(x => x.c)));
  const [substituir, setSubstituir] = useState(false);
  const comMedida = (o: string) => alunos.filter(a => CAMPOS_REP.some(({ c }) => !vazioM(ler(a.id, o)[c]))).map(a => a.id);
  const [sel, setSel] = useState(new Set(comMedida(origem)));
  const trocarOrigem = (o: string) => {
    setOrigem(o);
    setDestinos(new Set(periodos.slice(idx(o) + 1).filter(p => estado(p.id) === 'aberto').map(p => p.id)));
    setSel(new Set(comMedida(o)));
  };
  const alternar = <T,>(set: Set<T>, v: T) => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); return n; };

  const mud: { k: string; patch: Partial<Medida> }[] = [];
  for (const a of alunos) {
    if (!sel.has(a.id)) continue;
    const m0 = ler(a.id, origem);
    for (const d of destinos) {
      const md = ler(a.id, d), patch: Partial<Medida> = {};
      for (const { c } of CAMPOS_REP) {
        if (!campos.has(c) || vazioM(m0[c])) continue;
        if (!substituir && !vazioM(md[c])) continue;
        if (md[c] === m0[c]) continue;
        (patch as Record<string, unknown>)[c] = m0[c];
      }
      if (!Object.keys(patch).length) continue;
      if (!md.data) { const pd = periodoNoAno(ano, d); patch.data = HOJE < pd.inicio ? pd.inicio : HOJE > pd.fim ? pd.fim : HOJE; } // AN-03: sem data, vale hoje
      mud.push({ k: chaveM(ano, a.id, d), patch });
    }
  }
  const nomeDe = (p: string) => periodos.find(x => x.id === p)!.nome.replace('BIMESTRE', 'Bimestre');

  return (
    <Modal open onClose={onClose} title="Replicar medições" subtitle="Copia as medidas de um bimestre para os bimestres seguintes" width={600}
      footer={<>
        <Button variant="secondary" size="sm" onClick={onClose}>Voltar</Button>
        <Button size="sm" icon="replicar" disabled={!mud.length} onClick={() => onAplicar(mud, [...destinos].sort())}>
          {mud.length ? `Replicar ${mud.length} ${mud.length === 1 ? 'medição' : 'medições'}` : 'Nada para replicar'}
        </Button>
      </>}>
      <div className="pp-rep pp-repm">
        <div className="pp-repm__linha">
          <div className="pp-field"><span className="pp-field__label">Copiar do</span>
            <Select label="Bimestre de origem" icon="ctx-periodo" placeholder="Bimestre" width="100%" value={origem}
              options={origens.map(p => ({ value: p.id, label: nomeDe(p.id) }))} onChange={trocarOrigem} />
          </div>
          <div className="pp-field"><span className="pp-field__label">Para</span>
            <div className="pp-repm__chips" role="group" aria-label="Bimestres de destino">
              {seguintes.map(p => {
                const e = estado(p.id), on = destinos.has(p.id);
                return (
                  <button key={p.id} type="button" role="checkbox" aria-checked={on} disabled={e !== 'aberto'} className={`pp-repm__chip ${on ? 'is-on' : ''}`}
                    title={e === 'fechado' ? 'Bimestre fechado' : e === 'futuro' ? 'Bimestre ainda não começou' : undefined}
                    onClick={() => setDestinos(alternar(destinos, p.id))}>
                    <span className="pp-filtro__check" aria-hidden><Icon name="check" size={9} /></span>
                    {nomeDe(p.id)}{e !== 'aberto' && <small>{e === 'fechado' ? 'fechado' : 'não começou'}</small>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="pp-field"><span className="pp-field__label">O que copiar</span>
          <div className="pp-repm__chips" role="group" aria-label="Medidas a copiar">
            {CAMPOS_REP.map(({ c, rotulo }) => (
              <button key={c} type="button" role="checkbox" aria-checked={campos.has(c)} className={`pp-repm__chip ${campos.has(c) ? 'is-on' : ''}`} onClick={() => setCampos(alternar(campos, c))}>
                <span className="pp-filtro__check" aria-hidden><Icon name="check" size={9} /></span>{rotulo}
              </button>
            ))}
          </div>
        </div>
        <label className={`pp-chk pp-repm__subst ${substituir ? 'is-on' : ''}`}>
          <input type="checkbox" checked={substituir} onChange={e => setSubstituir(e.target.checked)} />
          <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
          <span className="pp-chk__nome">Substituir medidas já lançadas nos bimestres de destino</span>
        </label>
        <div className="pp-rep__acoes">
          <span>Alunos <b>{sel.size}</b> de {alunos.length}</span>
          <button type="button" onClick={() => setSel(new Set(comMedida(origem)))}>Com medição ({comMedida(origem).length})</button>
          <button type="button" onClick={() => setSel(new Set(alunos.map(a => a.id)))}>Todos</button>
          <button type="button" onClick={() => setSel(new Set())}>Nenhum</button>
        </div>
        <ul className="pp-rep__lista">
          {alunos.map(a => {
            const r = resumoM(ler(a.id, origem));
            return (
              <li key={a.id}>
                <label className={`pp-chk ${sel.has(a.id) ? 'is-on' : ''}`}>
                  <input type="checkbox" checked={sel.has(a.id)} onChange={() => setSel(alternar(sel, a.id))} />
                  <span className="pp-chk__box" aria-hidden><Icon name="check" size={9} /></span>
                  <span className="pp-chk__n">{pad(a.numero)}</span>
                  <span className="pp-chk__nome">{a.nome}<Pcd id={a.id} /></span>
                  <span className={`pp-chk__atual ${r === 'sem medição' ? 'is-vazia' : ''}`}>{r}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <p className="pp-rep__dica">Quem ainda não tem data no bimestre de destino recebe a data de hoje (ou o limite do bimestre). Nada é gravado até você salvar.</p>
      </div>
    </Modal>
  );
}
