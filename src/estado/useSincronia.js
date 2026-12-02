// Sincronização do progresso com a aulas-api, só com login. Sem conta, nada muda:
// o progresso fica no aparelho, como antes.
//
// O app sempre lê e grava o progresso local (funciona offline). Com login, as mudanças
// vão para o servidor ao abrir o app, ao entrar na conta, ao sair do app e, enquanto
// ele está aberto, no máximo a cada ESPERA_MS. O servidor devolve o que tem (inclusive o
// que veio de outros aparelhos), e cada aula fica com a versão mais recente.
//
// sincronia.json: { usuario, enviadoEm } = até quando o progresso desta conta já foi enviado.
// Ao entrar, o progresso feito sem conta neste aparelho vai para a conta (enviadoEm = 0).
// Sair não apaga o progresso do aparelho.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { aplicarRecebido, paraEnvio, temPendencias } from "../nucleo/sincronia.js";
import { ErroApi, sincronizarProgresso } from "../servicos/api";
import { gravarArquivo, lerArquivo } from "../servicos/armazenamento";
import { encerrarSessao, obterToken } from "./sessao";

const ARQUIVO = "sincronia.json";
const ESPERA_MS = 60_000;

function lerEnviadoEm(usuarioId) {
  const s = lerArquivo(ARQUIVO, null);
  return s?.usuario === usuarioId ? s.enviadoEm || 0 : 0;
}

/**
 * estado: "ocioso" | "sincronizando" | "pendente" (sem internet: envia depois) | "erro".
 * aoAviso(texto, tipo): sessão expirada (já encerrada) ou erro que não é falta de internet.
 */
export function useSincronia({ usuario, progresso, transformar, aoAviso }) {
  const [sincronizacao, setSincronizacao] = useState({ estado: "ocioso", mensagem: null });
  const ref = useRef({});
  useEffect(() => {
    ref.current = { usuario, progresso, aoAviso };
  });
  const rodando = useRef(false);
  const temporizador = useRef(null);
  const usuarioId = usuario?.id ?? null;
  // Cópia em memória de sincronia.json (o efeito abaixo roda a cada gravação de posição).
  const enviado = useRef({ usuario: null, em: 0 });
  const enviadoEm = useCallback((id) => {
    if (enviado.current.usuario !== id) enviado.current = { usuario: id, em: lerEnviadoEm(id) };
    return enviado.current.em;
  }, []);

  const sincronizar = useCallback(async () => {
    const { usuario: u } = ref.current;
    const token = obterToken();
    if (!u || !token || rodando.current) return;
    rodando.current = true;
    clearTimeout(temporizador.current);
    temporizador.current = null;
    setSincronizacao({ estado: "sincronizando", mensagem: null });
    try {
      // Marca o início: o que mudar durante o envio fica para o próximo.
      const inicio = Date.now();
      const corpo = paraEnvio(ref.current.progresso, enviadoEm(u.id));
      const recebido = await sincronizarProgresso(corpo, token);
      if (ref.current.usuario?.id !== u.id) return; // saiu ou trocou de conta no meio
      transformar((p) => aplicarRecebido(p, recebido));
      gravarArquivo(ARQUIVO, { usuario: u.id, enviadoEm: inicio });
      enviado.current = { usuario: u.id, em: inicio };
      setSincronizacao({ estado: "ocioso", mensagem: null });
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        encerrarSessao();
        setSincronizacao({ estado: "ocioso", mensagem: null });
        ref.current.aoAviso?.(`${erro.message}. O progresso continua neste aparelho.`, "aviso");
      } else if (erro instanceof ErroApi && erro.status === 0) {
        setSincronizacao({ estado: "pendente", mensagem: null });
      } else {
        const mensagem = erro?.message || String(erro);
        setSincronizacao({ estado: "erro", mensagem });
        ref.current.aoAviso?.(`Não foi possível sincronizar: ${mensagem}`, "erro");
      }
    } finally {
      rodando.current = false;
    }
  }, [transformar, enviadoEm]);

  // Ao abrir o app e ao entrar na conta (logo depois de a tela aparecer).
  useEffect(() => {
    if (!usuarioId) return;
    const t = setTimeout(sincronizar, 0);
    return () => clearTimeout(t);
  }, [usuarioId, sincronizar]);

  // Ao sair do app (envia o que falta) e ao voltar (traz o que mudou em outro aparelho).
  useEffect(() => {
    const s = AppState.addEventListener("change", () => sincronizar());
    return () => s.remove();
  }, [sincronizar]);

  // Mudou algo: agenda um envio (um por vez, no máximo a cada ESPERA_MS).
  useEffect(() => {
    if (!usuarioId || temporizador.current) return;
    if (!temPendencias(progresso, enviadoEm(usuarioId))) return;
    temporizador.current = setTimeout(() => {
      temporizador.current = null;
      sincronizar();
    }, ESPERA_MS);
  }, [progresso, usuarioId, sincronizar, enviadoEm]);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  // Sem conta não há sincronização (o estado de uma conta anterior não vale mais).
  return { sincronizacao: usuarioId ? sincronizacao : { estado: "ocioso", mensagem: null }, sincronizar };
}
