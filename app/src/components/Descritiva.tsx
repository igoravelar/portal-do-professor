import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Button } from './controls';
import { Drawer } from './overlays';
import { periodos, type Aluno } from '../data/mock';
import { pad } from '../lib/agenda';
import { palavrasDe, textoDe } from '../lib/notas';

/* =====================================================================
   Avaliação descritiva (NT-06)
   - EditorRico: texto com formatação simples (negrito, itálico, sublinhado, listas).
     Colar entra como texto puro; o limite de caracteres vale para o texto, não para o HTML.
   - PainelDescritiva: painel lateral com uma aba por bimestre, o editor e a navegação
     entre alunos (Anterior / Próximo), para escrever a turma inteira sem fechar o painel.
     O texto vai para as alterações da tela a cada digitação ("grava ao sair do editor"
     no sistema atual) e é gravado de vez no botão Salvar da barra de ações.
   ===================================================================== */

type Fmt = 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList';
const FERRAMENTAS: { cmd: Fmt; rotulo: string; atalho?: string; conteudo: React.ReactNode }[] = [
  { cmd: 'bold', rotulo: 'Negrito', atalho: 'B', conteudo: <b>B</b> },
  { cmd: 'italic', rotulo: 'Itálico', atalho: 'I', conteudo: <i style={{ fontFamily: 'Georgia, serif' }}>I</i> },
  { cmd: 'underline', rotulo: 'Sublinhado', atalho: 'U', conteudo: <u>U</u> },
  { cmd: 'insertUnorderedList', rotulo: 'Lista com marcadores', conteudo: <Icon name="lista" size={15} /> },
  { cmd: 'insertOrderedList', rotulo: 'Lista numerada', conteudo: <Icon name="lista-num" size={15} /> },
];
const MAC = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

export function EditorRico({ doc, valor, onMudar, somenteLeitura, max, rotulo, placeholder, autoFoco = true }: {
  doc: string; valor: string; onMudar: (html: string) => void; somenteLeitura?: boolean; max: number; rotulo: string; placeholder?: string; autoFoco?: boolean;
}) {
  const ed = useRef<HTMLDivElement>(null);
  const [ativos, setAtivos] = useState<Set<Fmt>>(new Set());
  const [tam, setTam] = useState(() => textoDe(valor).length);

  // o conteúdo só é reposto quando muda o documento (aluno/bimestre) — assim o cursor não pula ao digitar
  useEffect(() => {
    if (!ed.current) return;
    if (ed.current.innerHTML !== valor) ed.current.innerHTML = valor;
    setTam(textoDe(valor).length);
    if (somenteLeitura || !autoFoco) return;
    const t = setTimeout(() => { // foco no fim do texto, depois do foco inicial do painel
      const el = ed.current; if (!el) return;
      el.focus();
      const r = document.createRange(); r.selectNodeContents(el); r.collapse(false);
      const sel = document.getSelection(); sel?.removeAllRanges(); sel?.addRange(r);
    }, 80);
    return () => clearTimeout(t);
  }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ed.current && document.activeElement !== ed.current && ed.current.innerHTML !== valor) { ed.current.innerHTML = valor; setTam(textoDe(valor).length); } }, [valor]);

  useEffect(() => {
    const h = () => {
      if (!ed.current || !ed.current.contains(document.getSelection()?.anchorNode ?? null)) return;
      setAtivos(new Set(FERRAMENTAS.map(f => f.cmd).filter(c => document.queryCommandState(c))));
    };
    document.addEventListener('selectionchange', h);
    return () => document.removeEventListener('selectionchange', h);
  }, []);

  const emitir = () => {
    const el = ed.current!;
    const t = textoDe(el.innerHTML);
    setTam(t.length);
    onMudar(t ? el.innerHTML : '');
  };
  const aplicar = (cmd: Fmt) => {
    const el = ed.current!;
    el.focus();
    const sel = document.getSelection();
    // listas: o Chrome às vezes joga o cursor para o início do item; guarda a posição (em caracteres) e devolve depois
    let pos = -1;
    if (cmd.startsWith('insert') && sel?.isCollapsed && sel.anchorNode && el.contains(sel.anchorNode)) {
      const r = document.createRange(); r.selectNodeContents(el); r.setEnd(sel.anchorNode, sel.anchorOffset); pos = r.toString().length;
    }
    document.execCommand(cmd);
    if (pos >= 0) {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n: Node | null, resto = pos;
      while ((n = w.nextNode())) {
        const len = n.textContent?.length ?? 0;
        if (resto <= len) { const r = document.createRange(); r.setStart(n, resto); r.collapse(true); sel!.removeAllRanges(); sel!.addRange(r); break; }
        resto -= len;
      }
    }
    setAtivos(new Set(FERRAMENTAS.map(f => f.cmd).filter(c => document.queryCommandState(c))));
    emitir();
  };
  const limparFormatacao = () => {
    ed.current?.focus();
    document.execCommand('removeFormat');
    for (const c of ['insertUnorderedList', 'insertOrderedList'] as const) if (document.queryCommandState(c)) document.execCommand(c);
    emitir();
  };

  const restante = max - tam;
  const restRef = useRef(restante); restRef.current = restante;
  useEffect(() => { // limite de caracteres (evento nativo: o onBeforeInput do React não traz o inputType)
    const el = ed.current; if (!el) return;
    const h = (e: InputEvent) => { if (e.inputType?.startsWith('insert') && e.inputType !== 'insertParagraph' && restRef.current <= 0) e.preventDefault(); };
    el.addEventListener('beforeinput', h);
    return () => el.removeEventListener('beforeinput', h);
  }, []);
  return (
    <div className={`pp-rte ${somenteLeitura ? 'is-leitura' : ''}`}>
      {!somenteLeitura && (
        <div className="pp-rte__barra" role="toolbar" aria-label="Formatação do texto">
          {FERRAMENTAS.map((f, i) => (
            <span key={f.cmd} className="pp-rte__grupo">
              {i === 3 && <i className="pp-rte__sep" aria-hidden />}
              <button type="button" className={`pp-rte__btn ${ativos.has(f.cmd) ? 'is-on' : ''}`} aria-pressed={ativos.has(f.cmd)}
                aria-label={f.rotulo} title={f.atalho ? `${f.rotulo} (${MAC ? '⌘' : 'Ctrl+'}${f.atalho})` : f.rotulo}
                onMouseDown={e => e.preventDefault()} onClick={() => aplicar(f.cmd)}>{f.conteudo}</button>
            </span>
          ))}
          <i className="pp-rte__sep" aria-hidden />
          <button type="button" className="pp-rte__btn pp-rte__btn--txt" title="Tirar negrito, itálico, sublinhado e listas do trecho selecionado"
            onMouseDown={e => e.preventDefault()} onClick={limparFormatacao}>Limpar formatação</button>
        </div>
      )}
      <div ref={ed} className="pp-rte__area" role="textbox" aria-multiline="true" aria-label={rotulo} aria-readonly={somenteLeitura}
        contentEditable={!somenteLeitura} suppressContentEditableWarning data-placeholder={placeholder}
        data-vazio={tam === 0 || undefined}
        onInput={emitir}
        onPaste={e => {
          e.preventDefault();
          const txt = e.clipboardData.getData('text/plain').slice(0, Math.max(0, restante));
          if (txt) document.execCommand('insertText', false, txt);
        }} />
      <div className="pp-rte__rodape">
        <span>{palavrasDe(ed.current?.innerHTML ?? valor)} palavras</span>
        <span className={restante < 100 ? 'is-perto' : ''}>{tam.toLocaleString('pt-BR')}/{max.toLocaleString('pt-BR')} caracteres</span>
      </div>
    </div>
  );
}

export type BloqueioDesc = null | { motivo: string };

/** Texto de outros bimestres para consultar e usar como base: escolhe-se o bimestre nas abas (abre no mais próximo antes do atual). */
export function OutrosBimestres({ per, textos, html, termo, podeUsar, onUsar }: {
  per: string; textos: Record<string, string>; html?: boolean; termo: 'avaliação' | 'observação';
  podeUsar: (texto: string) => boolean; onUsar: (texto: string) => void;
}) {
  const pi = periodos.findIndex(p => p.id === per);
  const outros = periodos.map((p, i) => ({ p, i })).filter(x => x.p.id !== per && (html ? textoDe(textos[x.p.id] ?? '') : (textos[x.p.id] ?? '').trim()));
  const padrao = [...outros].filter(x => x.i < pi).pop() ?? outros[0];
  const [sel, setSel] = useState(padrao?.p.id);
  if (!outros.length) return null;
  const atual = outros.find(x => x.p.id === sel) ?? padrao;
  const texto = textos[atual.p.id];
  const nome = (id: string) => periodos.find(p => p.id === id)!.nome.replace('BIMESTRE', 'bimestre');
  return (
    <details className={`pp-obsal__ant pp-outbim ${html ? 'pp-desc__ant' : ''}`}>
      <summary>Ver {termo === 'avaliação' ? 'a avaliação' : 'a observação'} de outro bimestre</summary>
      <div className="pp-outbim__tabs" role="tablist" aria-label="Bimestre">
        {outros.map(x => (
          <button key={x.p.id} type="button" role="tab" aria-selected={x.p.id === atual.p.id} className={x.p.id === atual.p.id ? 'is-on' : ''} onClick={() => setSel(x.p.id)}>
            {x.p.nome.slice(0, 2)} bimestre
          </button>
        ))}
      </div>
      {html ? <div className="pp-desc__antxt" dangerouslySetInnerHTML={{ __html: texto }} /> : <p>{texto}</p>}
      {podeUsar(texto) && <Button variant="secondary" size="sm" onClick={() => onUsar(texto)}>Usar o {nome(atual.p.id)} como base</Button>}
    </details>
  );
}

export function PainelDescritiva({ aluno, alunos, per, ano, sub, max, ler, alterada, bloqueio, onMudar, onTrocar, onClose, situacao }: {
  aluno: Aluno; alunos: Aluno[]; per: string; ano: string; sub: string; max: number;
  ler: (alunoId: string, p: string) => string; alterada: (alunoId: string, p: string) => boolean;
  bloqueio: (a: Aluno, p: string) => BloqueioDesc;
  onMudar: (alunoId: string, p: string, html: string) => void; onTrocar: (a: Aluno, p: string) => void; onClose: () => void;
  situacao: React.ReactNode;
}) {
  const i = alunos.findIndex(a => a.id === aluno.id);
  const ant = i > 0 ? alunos[i - 1] : null, prox = i >= 0 && i < alunos.length - 1 ? alunos[i + 1] : null;
  const valor = ler(aluno.id, per);
  const bloq = bloqueio(aluno, per);
  const nomeP = (id: string) => periodos.find(p => p.id === id)!.nome.replace('BIMESTRE', 'bimestre');

  const footer = (
    <>
      <Button variant="secondary" size="sm" icon="seta-esq" disabled={!ant} onClick={() => ant && onTrocar(ant, per)}>
        Anterior
      </Button>
      <Button variant="secondary" size="sm" className="pp-desc__next" disabled={!prox} onClick={() => prox && onTrocar(prox, per)}>
        Próximo<Icon name="seta-dir" size={12} />
      </Button>
      <span className="pp-desc__pos">{i + 1} de {alunos.length}</span>
      <span style={{ flex: 1 }} />
      {/* verde só quando há texto novo ou o texto já salvo foi editado */}
      <Button size="sm" disabled={!!bloq || !alterada(aluno.id, per)} onClick={onClose}>Avaliar</Button>
    </>
  );

  return (
    <Drawer open onClose={onClose} footer={footer} header={<>
      <span className="pp-desc__eyebrow">Avaliação descritiva · {ano}</span>
      <h2 className="pp-drawer__title">{pad(aluno.numero)} · {aluno.nome}</h2>
      <div className="pp-desc__sub"><span className="pp-drawer__sub">{sub}</span>{situacao}</div>
    </>}>
      <nav className="pp-tabs pp-desc__tabs" aria-label="Bimestres">
        {periodos.map(p => {
          const tem = !!textoDe(ler(aluno.id, p.id));
          const trava = bloqueio(aluno, p.id);
          return (
            <button key={p.id} type="button" className={`pp-tabs__tab ${p.id === per ? 'is-on' : ''}`} aria-current={p.id === per ? 'page' : undefined}
              onClick={() => onTrocar(aluno, p.id)} title={`${nomeP(p.id)}: ${tem ? 'avaliação escrita' : 'sem avaliação'}${trava ? ' · somente consulta' : ''}`}>
              <i className={`pp-desc__dot ${tem ? 'is-tem' : ''} ${alterada(aluno.id, p.id) ? 'is-alterada' : ''}`} aria-hidden />
              {p.nome.slice(0, 2)} Bim
              {trava && <Icon name="cadeado" size={11} className="pp-desc__lock" />}
            </button>
          );
        })}
      </nav>

      <div className="pp-desc">
        {bloq && <p className="pp-desc__aviso"><Icon name="cadeado" size={12} />{bloq.motivo}</p>}
        {bloq && !textoDe(valor)
          ? <p className="pp-desc__vazio">Nenhuma avaliação descritiva registrada no {nomeP(per)}.</p>
          : <EditorRico doc={`${aluno.id}|${per}`} valor={valor} max={max} somenteLeitura={!!bloq}
              rotulo={`Avaliação descritiva de ${aluno.nome} no ${nomeP(per)}`}
              placeholder="Como o aluno se desenvolveu neste bimestre: o que já domina, avanços, o que ainda precisa de apoio e próximos passos..."
              onMudar={html => onMudar(aluno.id, per, html)} />}
        {!bloq && (
          <OutrosBimestres key={`${aluno.id}|${per}`} per={per} html termo="avaliação" textos={Object.fromEntries(periodos.map(p => [p.id, ler(aluno.id, p.id)]))}
            // vazio, ou ainda igual a um texto já usado como base: dá para trocar de base
            podeUsar={t => !textoDe(valor) || periodos.some(p => p.id !== per && ler(aluno.id, p.id) === valor && valor !== t)}
            onUsar={t => onMudar(aluno.id, per, t)} />
        )}
        {!bloq && <p className="pp-plan__modal-txt pp-avisobox pp-desc__dica">O texto entra nas alterações da tela: use <b>Próximo</b> para seguir para o aluno seguinte e, no fim, clique em <b>Salvar</b> na barra de ações.</p>}
      </div>
    </Drawer>
  );
}
