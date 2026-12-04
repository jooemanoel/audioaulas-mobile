// Componente raiz: escolha do concurso → lista de aulas ↔ tela da aula, com um mini player no rodapé.
// O player fica aqui (e não na tela da aula) para o áudio continuar ao voltar para a lista.
// Na tela da aula, o mini player aparece quando o player da própria aula sai da vista
// (ao rolar o texto) ou quando o áudio que toca é de outra aula.
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, Pressable, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import BotaoIcone from "./src/componentes/BotaoIcone";
import { Barra, Botao, Mensagem } from "./src/componentes/basicos";
import { encerrarSessao, useUsuario } from "./src/estado/sessao";
import { useDownloads } from "./src/estado/useDownloads";
import { useProgresso } from "./src/estado/useProgresso";
import { useReprodutor } from "./src/estado/useReprodutor";
import { useSincronia } from "./src/estado/useSincronia";
import { useEstilos } from "./src/estilos";
import { soTexto } from "./src/nucleo/conteudo.js";
import { formatarTempo, rotuloItem } from "./src/nucleo/formatos.js";
import {
  atualizarCatalogo,
  atualizarConcursos,
  catalogoLocal,
  concursosLocal,
  espacoUsado,
  excluirAudio,
  migrarArquivosAntigos,
  situacaoAudio,
} from "./src/servicos/armazenamento";
import Aula from "./src/telas/Aula";
import Concursos from "./src/telas/Concursos";
import Lista from "./src/telas/Lista";
import Login from "./src/telas/Login";

// Áudios baixados pela versão 1.2 mudam de pasta antes de qualquer leitura.
migrarArquivosAntigos();

export default function App() {
  return (
    <SafeAreaProvider>
      <Aplicativo />
    </SafeAreaProvider>
  );
}

function Aplicativo() {
  const { e, cores } = useEstilos();
  const margens = useSafeAreaInsets();
  const [concursos, setConcursos] = useState(concursosLocal);
  const [aberta, setAberta] = useState(null); // id da aula na tela
  const [versaoArquivos, setVersaoArquivos] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [escolhendo, setEscolhendo] = useState(false);
  // A tela da aula avisa se o player dela está visível; o pedido de topo rola a aula até ele.
  const [playerNaTela, setPlayerNaTela] = useState(false);
  const [pedidoTopo, setPedidoTopo] = useState(0);
  const { progresso, atualizarAula, atualizarGeral, transformar } = useProgresso();

  // Concurso atual: o escolhido (sincronizado com a conta) ou, se só existe um, ele.
  const concursoId = progresso.concurso ?? (concursos.length === 1 ? concursos[0].id : null);
  const concurso = concursos.find((c) => c.id === concursoId) ?? null;
  // Catálogo do concurso atual; troca junto com o concurso (estado derivado durante a renderização).
  const [estadoCatalogo, setEstadoCatalogo] = useState(() => ({ id: concursoId, catalogo: concursoId ? catalogoLocal(concursoId) : null }));
  if (estadoCatalogo.id !== concursoId) setEstadoCatalogo({ id: concursoId, catalogo: concursoId ? catalogoLocal(concursoId) : null });
  const catalogo = estadoCatalogo.id === concursoId ? estadoCatalogo.catalogo : null;
  const aulas = catalogo?.aulas ?? [];
  const refCatalogo = useRef(estadoCatalogo);
  useLayoutEffect(() => {
    refCatalogo.current = estadoCatalogo;
  });
  const usuario = useUsuario();
  const [pediuLogin, setPediuLogin] = useState(false);
  const telaLogin = pediuLogin && !usuario;
  const { sincronizacao } = useSincronia({
    usuario,
    progresso,
    transformar,
    aoAviso: (texto, tipo) => setMensagem({ tipo, texto }),
  });
  const reprodutor = useReprodutor({ progresso, atualizarAula, atualizarGeral });
  const arquivosMudaram = useCallback(() => setVersaoArquivos((v) => v + 1), []);
  const downloads = useDownloads({ aoConcluir: arquivosMudaram });

  // eslint-disable-next-line react-hooks/exhaustive-deps -- recalcula quando os arquivos mudam
  const situacoes = useMemo(() => Object.fromEntries(aulas.map((a) => [a.id, situacaoAudio(a)])), [aulas, versaoArquivos]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const espaco = useMemo(() => (concursoId ? espacoUsado(concursoId) : 0), [concursoId, versaoArquivos]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(cores.fundo).catch(() => {});
  }, [cores.fundo]);

  /** Guarda o catálogo baixado, se o concurso ainda for o mesmo. Devolve quantas aulas novas vieram. */
  function aplicarCatalogo(id, novo) {
    const atual = refCatalogo.current;
    if (atual.id !== id) return 0;
    setEstadoCatalogo((a) => (a.id === id ? { id, catalogo: novo } : a));
    return novo.aulas.length - (atual.catalogo?.aulas.length ?? novo.aulas.length);
  }

  async function atualizarManual() {
    setAtualizando(true);
    try {
      atualizarConcursos().then(setConcursos).catch(() => {});
      const novo = await atualizarCatalogo(concursoId);
      const novas = aplicarCatalogo(concursoId, novo);
      setMensagem({ tipo: "ok", texto: novas > 0 ? `${novas} aula(s) nova(s).` : "A lista já está atualizada." });
    } catch (err) {
      setMensagem({ tipo: "aviso", texto: `Sem conexão? ${err?.message || err}` });
    } finally {
      setAtualizando(false);
    }
  }

  // Busca concursos novos ao abrir o app (silencioso se estiver offline).
  useEffect(() => {
    atualizarConcursos().then(setConcursos).catch(() => {});
  }, []);

  // Busca aulas novas ao abrir o app e ao trocar de concurso.
  useEffect(() => {
    if (!concursoId) return;
    atualizarCatalogo(concursoId)
      .then((novo) => {
        const novas = aplicarCatalogo(concursoId, novo);
        if (novas > 0) setMensagem({ tipo: "ok", texto: `${novas} aula(s) nova(s) na lista.` });
      })
      .catch((err) => setMensagem((m) => m ?? { tipo: "aviso", texto: `Sem conexão? ${err?.message || err}` }));
  }, [concursoId]);

  function escolherConcurso(id) {
    setEscolhendo(false);
    setAberta(null);
    setMensagem(null);
    if (id !== concursoId) atualizarGeral({ concurso: id });
  }

  const voltar = useCallback(() => {
    if (pediuLogin) {
      setPediuLogin(false);
      return true;
    }
    if (escolhendo && concursoId) {
      setEscolhendo(false);
      return true;
    }
    if (!aberta) return false;
    setAberta(null);
    return true;
  }, [aberta, pediuLogin, escolhendo, concursoId]);

  function sair() {
    Alert.alert("Sair da conta?", "O progresso continua neste aparelho, mas deixa de ser sincronizado.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: encerrarSessao },
    ]);
  }

  useEffect(() => {
    const s = BackHandler.addEventListener("hardwareBackPress", voltar);
    return () => s.remove();
  }, [voltar]);

  const atual = reprodutor.atual;
  const telaConcursos = !telaLogin && (escolhendo || !concursoId);
  // A aula tocando pode ser de outro concurso (trocou com o áudio tocando): abre pelo player.
  const aula = telaLogin || telaConcursos ? null : (aulas.find((a) => a.id === aberta) ?? (atual?.aula.id === aberta ? atual.aula : null));

  function excluirAudioDa(a) {
    if (atual?.aula.id === a.id && atual.modo === "audio") reprodutor.fechar();
    excluirAudio(a);
    arquivosMudaram();
  }

  function excluirTodos() {
    if (atual?.modo === "audio") reprodutor.fechar();
    aulas.filter((a) => a.mp3).forEach(excluirAudio);
    arquivosMudaram();
  }

  function abrirAula(a) {
    setMensagem(null);
    setPlayerNaTela(false);
    setAberta(a.id);
    // Aulas com áudio viram "a última" ao tocar; as em texto, ao abrir.
    if (soTexto(a) && progresso.ultima !== a.id) atualizarGeral({ ultima: a.id });
  }

  // Próxima aula na ordem da lista (a aula aberta pode ser de outro concurso: aí não há).
  const indiceAberta = aula ? aulas.findIndex((a) => a.id === aula.id) : -1;
  const proxima = indiceAberta >= 0 ? (aulas[indiceAberta + 1] ?? null) : null;

  function marcarConcluida(a, concluida) {
    atualizarAula(a.id, concluida ? { concluida: true } : { concluida: false, posicao: 0, paragrafo: 0 });
  }

  return (
    <View style={[e.app, { paddingBottom: margens.bottom }]}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: cores.barra, paddingTop: margens.top }}>
        <Barra
          titulo={telaLogin ? "Conta" : telaConcursos ? "Concursos" : aula ? rotuloItem(aula) : "Aulas"}
          aoVoltar={aula || telaLogin || (telaConcursos && concursoId) ? voltar : null}
        >
          {usuario && sincronizacao.estado === "pendente" ? (
            <Text style={e.chipOffline} accessibilityLabel="Offline: o progresso fica neste aparelho e é enviado depois">
              Offline
            </Text>
          ) : null}
          {/* O espaço do indicador fica reservado para o título não "pular". */}
          <View style={{ width: 34, alignItems: "center" }}>
            {sincronizacao.estado === "sincronizando" ? <ActivityIndicator size="small" color={cores.sobreBarra} accessibilityLabel="Sincronizando" /> : null}
          </View>
          {usuario ? (
            <BotaoIcone icone="sair" rotulo={`Sair da conta ${usuario.nome}`} aoTocar={sair} cor={cores.sobreBarra} fundo="transparent" fundoAtivo={cores.botaoBarraAtivo} />
          ) : !telaLogin ? (
            <BotaoIcone icone="entrar" rotulo="Entrar" aoTocar={() => setPediuLogin(true)} cor={cores.sobreBarra} fundo="transparent" fundoAtivo={cores.botaoBarraAtivo} />
          ) : null}
        </Barra>
      </View>
      <View style={{ flex: 1 }}>
        {telaLogin ? (
          <Login aoVoltar={() => setPediuLogin(false)} aoEntrar={() => setPediuLogin(false)} />
        ) : telaConcursos ? (
          <Concursos concursos={concursos} atual={concursoId} mensagem={mensagem} aoEscolher={escolherConcurso} />
        ) : aula ? (
          <Aula
            key={aula.id}
            aula={aula}
            grupos={catalogo?.grupos ?? {}}
            situacao={situacoes[aula.id]}
            p={progresso.aulas[aula.id]}
            reprodutor={reprodutor}
            downloads={downloads}
            aoConcluida={(c) => marcarConcluida(aula, c)}
            proxima={proxima}
            aoProxima={() => abrirAula(proxima)}
            aoPlayerVisivel={setPlayerNaTela}
            pedidoTopo={pedidoTopo}
            aoExcluirAudio={() => excluirAudioDa(aula)}
          />
        ) : !catalogo ? (
          <SemCatalogo concurso={concurso} mensagem={mensagem} atualizando={atualizando} aoAtualizar={atualizarManual} aoTrocar={() => setEscolhendo(true)} />
        ) : (
          <Lista
            catalogo={catalogo}
            concurso={concurso}
            podeTrocar={concursos.length > 1}
            aoTrocarConcurso={() => setEscolhendo(true)}
            progresso={progresso}
            situacoes={situacoes}
            downloads={downloads}
            atualizando={atualizando}
            mensagem={mensagem}
            espaco={espaco}
            aoAbrir={abrirAula}
            aoAtualizar={atualizarManual}
            aoExcluirTodos={excluirTodos}
          />
        )}
      </View>
      {!telaLogin && !telaConcursos && atual && !(aula && playerNaTela) ? (
        <MiniPlayer
          reprodutor={reprodutor}
          // Na própria aula, tocar no título rola de volta até o player completo.
          aoAbrir={aula?.id === atual.aula.id ? () => setPedidoTopo((n) => n + 1) : () => abrirAula(atual.aula)}
          rotuloAbrir={aula?.id === atual.aula.id ? "Ir para o player da aula" : "Abrir a aula"}
        />
      ) : null}
    </View>
  );
}

/** Concurso escolhido cujo catálogo ainda não foi baixado (primeira vez, sem internet). */
function SemCatalogo({ concurso, mensagem, atualizando, aoAtualizar, aoTrocar }) {
  const { e } = useEstilos();
  return (
    <View style={[e.pagina, { gap: 12 }]}>
      <Text style={[e.titulo, { marginTop: 12 }]}>{concurso?.nome ?? "Concurso"}</Text>
      {mensagem ? <Mensagem tipo={mensagem.tipo}>{mensagem.texto}</Mensagem> : null}
      <Text style={e.texto}>A lista de aulas deste concurso ainda não foi baixada. Conecte-se à internet e toque em Atualizar.</Text>
      <View style={e.linha}>
        <Botao compacto titulo={atualizando ? "Atualizando..." : "Atualizar"} desativado={atualizando} onPress={aoAtualizar} />
        <Botao secundario compacto titulo="Trocar concurso" onPress={aoTrocar} />
      </View>
    </View>
  );
}

function MiniPlayer({ reprodutor, aoAbrir, rotuloAbrir }) {
  const { e, cores } = useEstilos();
  const { atual, status, voz } = reprodutor;
  const audio = atual.modo === "audio";
  const tocando = audio ? status.playing : voz.falando;
  const detalhe = audio
    ? `${formatarTempo(status.currentTime)} / ${formatarTempo(status.duration)}`
    : `Voz do aparelho · parágrafo ${voz.indice + 1} de ${voz.paragrafos.length}`;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie }}>
      <Pressable accessibilityRole="button" accessibilityLabel={rotuloAbrir} onPress={aoAbrir} style={{ flex: 1 }}>
        <Text style={[e.texto, { fontWeight: "700" }]} numberOfLines={1}>
          {rotuloItem(atual.aula)} · {atual.aula.titulo}
        </Text>
        <Text style={e.textoSuave}>{detalhe}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tocando ? "Pausar" : "Tocar"}
        onPress={audio ? reprodutor.alternar : reprodutor.alternarVoz}
        style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: cores.destaque, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}
      >
        <Text style={[e.botaoTexto, { fontSize: 20 }]}>{tocando ? "❚❚" : "▶"}</Text>
      </Pressable>
    </View>
  );
}
