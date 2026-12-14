/* =====================================================================
   Perfis de acesso do Portal da Educação: o mesmo sistema atende o
   Professor e o Coordenador. Quem tem os dois perfis escolhe um ao
   entrar (modal) e pode trocar depois pelo menu do usuário.
   Protótipo: a sessão fica no sessionStorage (some ao fechar o navegador).
   ===================================================================== */
export type Perfil = 'professor' | 'coordenador';
export const PERFIS: { key: Perfil; rotulo: string; descricao: string; icone: 'perfil-professor' | 'perfil-coordenador' }[] = [
  { key: 'professor', rotulo: 'Professor', descricao: 'Suas aulas, planejamentos, avaliações e relatórios.', icone: 'perfil-professor' },
  { key: 'coordenador', rotulo: 'Coordenador', descricao: 'Acompanhamento das turmas e dos professores da escola.', icone: 'perfil-coordenador' },
];

/** Usuários de teste (senha qualquer):
 *  - professor   → só Professor (entra direto)
 *  - coordenador → Professor e Coordenador (escolhe o perfil ao entrar)
 *  - sememail    → só Professor, sem e-mail/telefone/CPF: entra em Meus dados (ver lib/conta.ts)
 *  Qualquer outro usuário entra como só Professor. */
export function perfisDoUsuario(usuario: string): Perfil[] {
  return usuario.trim().toLowerCase() === 'coordenador' ? ['professor', 'coordenador'] : ['professor'];
}

const K_PERFIS = 'pp-perfis', K_PERFIL = 'pp-perfil';
const ler = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const gravar = (k: string, v: string | null) => { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* sem storage: segue só em memória */ } };

/** Sem login nesta sessão (link direto para o protótipo): Professor e Coordenador, para mostrar a escolha. */
export const perfisSalvos = (): Perfil[] => { const v = ler(K_PERFIS); return v ? (v.split(',') as Perfil[]) : ['professor', 'coordenador']; };
export const perfilSalvo = (): Perfil | null => {
  const ps = perfisSalvos(), v = ler(K_PERFIL) as Perfil | null;
  if (v && ps.includes(v)) return v;
  return ps.length === 1 ? ps[0] : null; // um perfil só: não pergunta
};
export const salvarPerfil = (p: Perfil | null) => gravar(K_PERFIL, p);
/** Depois do login: guarda os perfis do usuário e já escolhe quando só há um. */
export const iniciarSessao = (usuario: string) => {
  const ps = perfisDoUsuario(usuario);
  gravar(K_PERFIS, ps.join(','));
  gravar(K_PERFIL, ps.length === 1 ? ps[0] : null);
};
