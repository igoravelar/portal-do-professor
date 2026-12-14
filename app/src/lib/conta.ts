import { useSyncExternalStore } from 'react';

/* =====================================================================
   Dados da conta do usuário logado (protótipo). Ficam no sessionStorage
   e são lidos pelo cartão do usuário (menu lateral) e por Meus dados.
   Usuário de teste "sememail": professor sem e-mail, telefone e CPF
   cadastrados — ao entrar, cai em Meus dados para completar o cadastro.
   ===================================================================== */
export type Conta = { nome: string; curto: string; usuario: string; cpf: string; email: string; telefone: string };

const ANA: Conta = { nome: 'Ana Paula Ribeiro da Silva', curto: 'Prof. Ana Ribeiro', usuario: 'ana.ribeiro', cpf: '123.456.789-09', email: 'ana.ribeiro@rioverde.gov.br', telefone: '(64) 99812-3456' };
const SEM_EMAIL: Conta = { nome: 'Carlos Eduardo Mendes', curto: 'Prof. Carlos Mendes', usuario: 'carlos.mendes', cpf: '', email: '', telefone: '' };

/** Conta do usuário digitado no login. */
export const contaDoUsuario = (usuario: string): Conta => (usuario.trim().toLowerCase() === 'sememail' ? SEM_EMAIL : ANA);

/** Cadastro incompleto: falta e-mail, telefone ou CPF. */
export const faltando = (c: Conta) => [!c.email && 'e-mail', !c.telefone && 'telefone', !c.cpf && 'CPF'].filter(Boolean) as string[];

const K = 'pp-conta';
const ler = (): Conta => { try { const v = sessionStorage.getItem(K); return v ? { ...ANA, ...JSON.parse(v) } : ANA; } catch { return ANA; } };
let atual = ler();
const ouvintes = new Set<() => void>();
export const salvarConta = (c: Conta) => {
  atual = c;
  try { sessionStorage.setItem(K, JSON.stringify(c)); } catch { /* sem storage: só em memória */ }
  ouvintes.forEach(f => f());
};
export const contaAtual = () => atual;
export const useConta = () => useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => atual);
