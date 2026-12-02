// Sessão da conta única (contas-api): o token e o nome para exibir.
//
// No Android cada app tem seu próprio armazenamento, então a sessão é só deste app.
// A conta é a mesma do Listas, do Fatura e do Questões (um login por app).
// Nada sensível fica no aparelho: nem senha, nem dados que deem acesso a outra conta.
import { apagarArquivo, gravarArquivo, lerArquivo } from "../servicos/armazenamento";
import { criarLoja, useLoja } from "./loja";

const ARQUIVO = "sessao.json";

/** Lê a carga do token (sem conferir a assinatura: isso é papel das APIs). */
function carga(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)));
  } catch {
    return null;
  }
}

function expirado(token) {
  const exp = carga(token)?.exp;
  return typeof exp !== "number" || exp * 1000 <= Date.now();
}

function lerSessao() {
  const sessao = lerArquivo(ARQUIVO, null);
  return sessao?.token && sessao?.usuario?.id && !expirado(sessao.token) ? sessao : null;
}

const loja = criarLoja({ sessao: lerSessao() });

export const obterToken = () => loja.obter().sessao?.token ?? null;
export const obterUsuario = () => loja.obter().sessao?.usuario ?? null;

/** Conta logada ({ id, nome }) ou null. */
export function useUsuario() {
  return useLoja(loja).sessao?.usuario ?? null;
}

export function iniciarSessao({ token, usuario }) {
  const sessao = { token, usuario };
  loja.definir({ sessao });
  gravarArquivo(ARQUIVO, sessao);
}

/** A contas-api mandou um token novo (o atual estava perto de vencer): troca sem sair. */
export function renovarToken(novo) {
  const atual = loja.obter().sessao;
  if (atual) iniciarSessao({ ...atual, token: novo });
}

/** Faltando menos de 15 dias para vencer, o token é trocado por um novo (ver servicos/api.js). */
export function precisaRenovar() {
  const exp = carga(obterToken() ?? "")?.exp;
  return typeof exp === "number" && exp * 1000 - Date.now() < 15 * 24 * 60 * 60_000;
}

export function encerrarSessao() {
  loja.definir({ sessao: null });
  apagarArquivo(ARQUIVO);
}
