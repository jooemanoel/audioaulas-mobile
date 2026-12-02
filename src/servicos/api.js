// Conta única (contas-api) e progresso sincronizado (aulas-api).
// Defina EXPO_PUBLIC_CONTAS_URL e EXPO_PUBLIC_API_URL para usar outros servidores.
import { obterToken, precisaRenovar, renovarToken } from "../estado/sessao";

const CONTAS_URL = process.env.EXPO_PUBLIC_CONTAS_URL || "https://contas-api-jooemanoel.vercel.app";
const API_URL = process.env.EXPO_PUBLIC_API_URL || "https://aulas-api.vercel.app";

// Sem limite de tempo, uma rede ruim deixaria a sincronização girando para sempre.
const TEMPO_LIMITE_MS = 15000;

export class ErroApi extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status; // 0 = sem conexão
  }
}

async function enviarJson(url, corpo, token) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  let resposta;
  try {
    resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
      signal: controle.signal,
    });
  } catch {
    throw new ErroApi(0, "Sem conexão com o servidor. Verifique a internet.");
  } finally {
    clearTimeout(temporizador);
  }
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) throw new ErroApi(resposta.status, dados?.erro || `Erro inesperado (HTTP ${resposta.status})`);
  return dados;
}

export const entrar = (nome, senha) => enviarJson(`${CONTAS_URL}/auth/login`, { nome, senha });
export const cadastrar = (nome, senha) => enviarJson(`${CONTAS_URL}/auth/cadastro`, { nome, senha });

// Quem usa o app com frequência não é mandado para o login: perto de vencer, o token é
// trocado por um novo na contas-api. Uma tentativa por hora no máximo; sem internet, fica para depois.
let ultimaRenovacao = 0;
function renovarSePreciso(usado) {
  if (!precisaRenovar() || Date.now() - ultimaRenovacao < 60 * 60_000) return;
  ultimaRenovacao = Date.now();
  enviarJson(`${CONTAS_URL}/auth/renovar`, {}, usado)
    .then((r) => r?.token && obterToken() === usado && renovarToken(r.token))
    .catch(() => {}); // um 401 aqui não encerra a sessão: quem decide é a próxima sincronização
}

/**
 * POST /progresso?v=2 { aulas, geral } -> { aulas, geral } (o do servidor, já mesclado).
 * O v=2 pede os ids com concurso ("cgu-2026/1.1.1"); sem ele a API responde como para a 1.2.
 */
export async function sincronizarProgresso(corpo, token) {
  const dados = await enviarJson(`${API_URL}/progresso?v=2`, corpo, token);
  if (token === obterToken()) renovarSePreciso(token);
  return dados;
}
