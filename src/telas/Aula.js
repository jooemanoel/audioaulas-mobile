// Tela de uma aula: player do MP3 (se baixado) ou leitura com a voz do aparelho, e o texto.
// Aulas só em texto formatado (aula.md, sem áudio) têm a tela AulaTexto.
// No fim das duas, o botão da próxima aula da lista.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import Resumo from "../componentes/Resumo";
import { BarraPosicao, Botao, Mensagem, Opcoes, Progresso } from "../componentes/basicos";
import { useEstilos } from "../estilos";
import { formatarBytes, formatarTempo, paragrafos as dividir, rotuloItem } from "../nucleo/formatos.js";
import { soTexto } from "../nucleo/conteudo.js";
import { aulaEmTexto, resumoDaAula, textoDaAula } from "../servicos/armazenamento";

const VELOCIDADES = [0.8, 1, 1.25, 1.5, 1.75, 2].map((v) => ({ valor: v, rotulo: `${String(v).replace(".", ",")}x` }));

export default function Aula(props) {
  return soTexto(props.aula) ? <AulaTexto {...props} /> : <AulaComAudio {...props} />;
}

function AulaTexto({ aula, grupos, p, aoConcluida, proxima, aoProxima }) {
  const { e, cores } = useEstilos();
  const [texto, setTexto] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    aulaEmTexto(aula)
      .then((t) => vivo && setTexto(t))
      .catch((err) => vivo && setErro(err?.message || String(err)));
    return () => {
      vivo = false;
    };
  }, [aula, tentativa]);
  const botaoConcluida = (
    <Botao secundario compacto titulo={p?.concluida ? "Marcar como não concluída" : "Marcar como concluída"} onPress={() => aoConcluida(!p?.concluida)} />
  );
  return (
    <ScrollView contentContainerStyle={e.pagina}>
      <Text style={[e.textoSuave, { fontWeight: "700" }]}>
        {rotuloItem(aula)} · {grupos[aula.secao] ?? ""}
      </Text>
      <Text style={e.titulo}>{aula.titulo}</Text>
      {p?.concluida ? <Text style={[e.textoSuave, { color: cores.certo, fontWeight: "700" }]}>✓ Concluída</Text> : null}
      <View style={[e.linha, { marginTop: 12 }]}>{botaoConcluida}</View>
      {erro ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <Mensagem>{erro}</Mensagem>
          <Botao secundario compacto titulo="Tentar de novo" estilo={{ alignSelf: "flex-start" }} onPress={() => {
              setErro(null);
              setTentativa((t) => t + 1);
            }} />
        </View>
      ) : !texto ? (
        <ActivityIndicator style={{ marginTop: 18 }} />
      ) : (
        <>
          <Resumo markdown={texto} />
          <View style={[e.linha, { marginTop: 24 }]}>{botaoConcluida}</View>
        </>
      )}
      <ProximaAula aula={proxima} aoTocar={aoProxima} />
    </ScrollView>
  );
}

function AulaComAudio({ aula, grupos, situacao, p, reprodutor, downloads, aoConcluida, aoExcluirAudio, proxima, aoProxima, aoPlayerVisivel, pedidoTopo }) {
  const { e, cores } = useEstilos();
  const [texto, setTexto] = useState(null);
  const [erroTexto, setErroTexto] = useState(null);
  const [mostrarTexto, setMostrarTexto] = useState(false);
  const [usarVoz, setUsarVoz] = useState(false);
  const [mostrarResumo, setMostrarResumo] = useState(false);
  const [resumo, setResumo] = useState(null);
  const [erroResumo, setErroResumo] = useState(null);
  const [formatadoTexto, setFormatadoTexto] = useState(null);
  const [erroFormatado, setErroFormatado] = useState(null);
  const temAudio = situacao === "baixada" || situacao === "desatualizada";
  const modoVoz = !temAudio && (usarVoz || !aula.mp3);
  // Com aula.md, "Mostrar texto" mostra o texto formatado; a voz do aparelho continua lendo o roteiro.
  const formatado = !!aula.urlTexto && !modoVoz;
  const precisaTexto = modoVoz || (mostrarTexto && !formatado);
  const precisaFormatado = mostrarTexto && formatado;
  const pars = useMemo(() => (texto ? dividir(texto) : []), [texto]);

  // Carrega o texto quando ele é necessário (leitura em voz ou "Mostrar texto").
  useEffect(() => {
    if (!precisaTexto || texto != null) return;
    let vivo = true;
    textoDaAula(aula)
      .then((t) => vivo && setTexto(t))
      .catch((err) => vivo && setErroTexto(err?.message || String(err)));
    return () => {
      vivo = false;
    };
  }, [precisaTexto, texto, aula]);

  useEffect(() => {
    if (!precisaFormatado || formatadoTexto != null) return;
    let vivo = true;
    aulaEmTexto(aula)
      .then((t) => vivo && setFormatadoTexto(t))
      .catch((err) => vivo && setErroFormatado(err?.message || String(err)));
    return () => {
      vivo = false;
    };
  }, [precisaFormatado, formatadoTexto, aula]);

  // Baixa o resumo na primeira vez que ele é aberto (depois fica no aparelho).
  useEffect(() => {
    if (!mostrarResumo || resumo != null || !aula.resumo) return;
    let vivo = true;
    resumoDaAula(aula)
      .then((t) => vivo && setResumo(t))
      .catch((err) => vivo && setErroResumo(err?.message || String(err)));
    return () => {
      vivo = false;
    };
  }, [mostrarResumo, resumo, aula]);

  // Prepara o player certo ao abrir a aula, sem interromper outra aula que esteja tocando.
  const { abrirAudio, abrirVoz } = reprodutor;
  const outraTocando =
    reprodutor.atual != null && reprodutor.atual.aula.id !== aula.id && (reprodutor.status.playing || reprodutor.voz.falando);
  const naoInterromper = useRef(outraTocando);
  useEffect(() => {
    if (temAudio && !naoInterromper.current) abrirAudio(aula);
  }, [temAudio, aula, abrirAudio]);
  useEffect(() => {
    if (modoVoz && pars.length && !naoInterromper.current) abrirVoz(aula, pars);
  }, [modoVoz, pars, aula, abrirVoz]);

  const ativa = reprodutor.atual?.aula.id === aula.id;
  const indiceVoz = modoVoz && ativa ? reprodutor.voz.indice : null;

  // Na leitura em voz, mantém o parágrafo atual visível.
  const rolagem = useRef(null);
  const yTexto = useRef(0);
  const yParagrafos = useRef({});
  useEffect(() => {
    const y = yParagrafos.current[indiceVoz];
    if (indiceVoz == null || y == null || !reprodutor.voz.falando) return;
    rolagem.current?.scrollTo({ y: Math.max(0, yTexto.current + y - 160), animated: true });
  }, [indiceVoz, reprodutor.voz.falando]);

  // Avisa o App se o player desta aula está visível. Quando não está (rolou o texto
  // ou outra aula está tocando), o App mostra o mini player no rodapé.
  const [rolado, setRolado] = useState(0);
  const [fimPlayer, setFimPlayer] = useState(null);
  // Logo ao abrir, a aula ainda não virou a ativa nem o player foi medido: conta como
  // visível se ela vai assumir o player, para o mini player não piscar no rodapé.
  const [vaiAtivar] = useState(!outraTocando);
  const playerVisivel = (ativa || (vaiAtivar && (temAudio || modoVoz))) && (fimPlayer == null || rolado < fimPlayer - 24);
  useLayoutEffect(() => {
    aoPlayerVisivel?.(playerVisivel);
  }, [playerVisivel, aoPlayerVisivel]);
  // Tocar no mini player desta aula volta ao topo, onde estão os controles completos.
  useEffect(() => {
    if (pedidoTopo) rolagem.current?.scrollTo({ y: 0, animated: true });
  }, [pedidoTopo]);

  const fracaoDownload = downloads.fracoes[aula.id];
  const naFila = downloads.fila.includes(aula.id);

  return (
    <ScrollView ref={rolagem} contentContainerStyle={e.pagina} scrollEventThrottle={100} onScroll={(ev) => setRolado(ev.nativeEvent.contentOffset.y)}>
      <Text style={[e.textoSuave, { fontWeight: "700" }]}>
        {rotuloItem(aula)} · {grupos[aula.secao] ?? ""}
      </Text>
      <Text style={e.titulo}>{aula.titulo}</Text>
      {p?.concluida ? <Text style={[e.textoSuave, { color: cores.certo, fontWeight: "700" }]}>✓ Concluída</Text> : null}

      <View onLayout={(ev) => setFimPlayer(ev.nativeEvent.layout.y + ev.nativeEvent.layout.height)}>
      {temAudio ? (
        <PlayerAudio reprodutor={reprodutor} ativa={ativa} aoAtivar={() => abrirAudio(aula, { tocar: true })} />
      ) : modoVoz ? (
        <PlayerVoz reprodutor={reprodutor} ativa={ativa} pars={pars} carregando={!texto && !erroTexto} aoAtivar={() => abrirVoz(aula, pars)} />
      ) : (
        <View style={[e.cartao, { marginTop: 14, gap: 10 }]}>
          <Text style={e.texto}>O áudio desta aula ainda não está no aparelho ({formatarBytes(aula.mp3Bytes)}).</Text>
          {fracaoDownload != null ? (
            <>
              <Progresso fracao={fracaoDownload} altura={6} />
              <Botao secundario titulo={`Baixando ${Math.round(fracaoDownload * 100)}%: cancelar`} onPress={() => downloads.cancelar(aula.id)} />
            </>
          ) : naFila ? (
            <Botao secundario titulo="Na fila de downloads: cancelar" onPress={() => downloads.cancelar(aula.id)} />
          ) : (
            <Botao titulo="Baixar áudio" onPress={() => downloads.baixar([aula])} />
          )}
          <Botao secundario titulo="Ouvir agora com a voz do aparelho" onPress={() => setUsarVoz(true)} />
        </View>
      )}
      </View>
      {downloads.erro ? <Mensagem>{downloads.erro}</Mensagem> : null}
      {situacao === "desatualizada" && fracaoDownload == null ? (
        <View style={{ marginTop: 10 }}>
          <Mensagem tipo="aviso">Há uma versão nova do áudio desta aula.</Mensagem>
          <Botao secundario compacto titulo="Baixar a versão nova" estilo={{ marginTop: 8, alignSelf: "flex-start" }} onPress={() => downloads.baixar([aula])} />
        </View>
      ) : null}

      {temAudio || modoVoz ? (
        <Opcoes rotulo="Velocidade" opcoes={VELOCIDADES} valor={reprodutor.velocidade} aoMudar={reprodutor.mudarVelocidade} />
      ) : null}

      <View style={[e.linha, { marginTop: 16 }]}>
        {aula.resumo ? (
          <Botao
            compacto
            secundario={!mostrarResumo}
            titulo={mostrarResumo ? "Ocultar resumo" : "Resumo"}
            onPress={() => {
              setErroResumo(null);
              setMostrarResumo((m) => !m);
            }}
          />
        ) : null}
        {!modoVoz ? <Botao secundario compacto titulo={mostrarTexto ? "Ocultar texto" : "Mostrar texto"} onPress={() => {
              setErroFormatado(null);
              setMostrarTexto((m) => !m);
            }} /> : null}
        <Botao secundario compacto titulo={p?.concluida ? "Marcar como não concluída" : "Marcar como concluída"} onPress={() => aoConcluida(!p?.concluida)} />
        {temAudio ? (
          <Botao
            secundario
            compacto
            titulo="Excluir áudio"
            onPress={() =>
              Alert.alert("Excluir o áudio desta aula?", `Libera ${formatarBytes(aula.mp3Bytes)}. O progresso é mantido.`, [
                { text: "Cancelar", style: "cancel" },
                { text: "Excluir", style: "destructive", onPress: aoExcluirAudio },
              ])
            }
          />
        ) : null}
      </View>

      {mostrarResumo && erroResumo ? <Mensagem>{erroResumo}</Mensagem> : null}
      {mostrarResumo && !resumo && !erroResumo ? <ActivityIndicator style={{ marginTop: 18 }} /> : null}
      {mostrarResumo && resumo ? <Resumo markdown={resumo} /> : null}
      {mostrarResumo && resumo && (precisaTexto || precisaFormatado) ? <Text style={[e.subtitulo, { marginTop: 24 }]}>Texto da aula</Text> : null}

      {precisaFormatado && erroFormatado ? <Mensagem>{erroFormatado}</Mensagem> : null}
      {precisaFormatado && !formatadoTexto && !erroFormatado ? <ActivityIndicator style={{ marginTop: 18 }} /> : null}
      {precisaFormatado && formatadoTexto ? <Resumo markdown={formatadoTexto} /> : null}

      {erroTexto && precisaTexto ? <Mensagem>{erroTexto}</Mensagem> : null}
      {precisaTexto && texto ? (
        <View onLayout={(ev) => (yTexto.current = ev.nativeEvent.layout.y)}>
          <Texto pars={pars} atual={indiceVoz} aoTocar={modoVoz ? reprodutor.irParaParagrafo : null} posicoes={yParagrafos} />
        </View>
      ) : null}
      <ProximaAula aula={proxima} aoTocar={aoProxima} />
    </ScrollView>
  );
}

function PlayerAudio({ reprodutor, ativa, aoAtivar }) {
  const { e } = useEstilos();
  const { status } = reprodutor;
  const [previa, setPrevia] = useState(null);
  if (!ativa) return <OutraAula titulo="Tocar esta aula" aoAtivar={aoAtivar} />;
  // Ao pular (15s/30s) ou arrastar a barra, o player do Android passa por "carregando"
  // (isLoaded falso) por um instante. Trocar o player pelo indicador nessa hora encolhia
  // e esticava a tela inteira, que parecia piscar. Por isso o indicador só aparece
  // antes de o áudio ter carregado a primeira vez (sem duração conhecida).
  if (!status.isLoaded && !(status.duration > 0)) {
    return (
      <View style={[e.cartao, { marginTop: 14, alignItems: "center" }]}>
        <ActivityIndicator />
      </View>
    );
  }
  const duracao = status.duration || 0;
  const tempo = previa != null ? previa * duracao : status.currentTime;
  return (
    <View style={[e.cartao, { marginTop: 14 }]}>
      <BarraPosicao
        fracao={duracao ? status.currentTime / duracao : 0}
        aoArrastar={setPrevia}
        aoSoltar={(f) => {
          setPrevia(null);
          reprodutor.irPara(f);
        }}
      />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={e.textoSuave}>{formatarTempo(tempo)}</Text>
        <Text style={e.textoSuave}>-{formatarTempo(duracao - tempo)}</Text>
      </View>
      <Controles
        aoVoltar={() => reprodutor.pular(-15)}
        rotuloVoltar="↺ 15s"
        aoAlternar={reprodutor.alternar}
        tocando={status.playing}
        aoAvancar={() => reprodutor.pular(30)}
        rotuloAvancar="30s ↻"
      />
      {/* Linha de altura fixa: o aviso aparece e some sem empurrar o resto da tela. */}
      <Text style={[e.textoSuave, { textAlign: "center", marginTop: 6 }]}>{status.isBuffering && status.playing ? "Carregando..." : " "}</Text>
      {status.error ? <Mensagem>{status.error}</Mensagem> : null}
    </View>
  );
}

function PlayerVoz({ reprodutor, ativa, pars, carregando, aoAtivar }) {
  const { e } = useEstilos();
  if (!carregando && !ativa) return <OutraAula titulo="Ler esta aula" aoAtivar={aoAtivar} />;
  if (carregando) {
    return (
      <View style={[e.cartao, { marginTop: 14, alignItems: "center" }]}>
        <ActivityIndicator />
      </View>
    );
  }
  const { indice, falando } = reprodutor.voz;
  return (
    <View style={[e.cartao, { marginTop: 14 }]}>
      <Text style={[e.textoSuave, { marginBottom: 8 }]}>Leitura com a voz do aparelho. A tela fica ligada enquanto lê.</Text>
      <Progresso fracao={pars.length ? indice / pars.length : 0} altura={6} />
      <Text style={[e.textoSuave, { marginTop: 6 }]}>
        Parágrafo {indice + 1} de {pars.length}
      </Text>
      <Controles
        aoVoltar={() => reprodutor.irParaParagrafo(indice - 1)}
        rotuloVoltar="⏮ Anterior"
        aoAlternar={reprodutor.alternarVoz}
        tocando={falando}
        aoAvancar={() => reprodutor.irParaParagrafo(indice + 1)}
        rotuloAvancar="Próximo ⏭"
      />
    </View>
  );
}

/** Cartão no fim da aula que abre a próxima da lista. */
function ProximaAula({ aula, aoTocar }) {
  const { e, cores } = useEstilos();
  if (!aula) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Próxima aula: ${rotuloItem(aula)}, ${aula.titulo}`}
      onPress={aoTocar}
      style={({ pressed }) => [e.cartao, { marginTop: 28, flexDirection: "row", alignItems: "center", gap: 10, borderColor: cores.destaque, opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[e.textoSuave, { color: cores.destaque, fontWeight: "700" }]}>PRÓXIMA AULA</Text>
        <Text style={[e.texto, { fontWeight: "700" }]} numberOfLines={2}>
          {rotuloItem(aula)} · {aula.titulo}
        </Text>
      </View>
      <Text style={[e.texto, { fontSize: 26, color: cores.destaque }]}>›</Text>
    </Pressable>
  );
}

/** Outra aula está tocando: só troca quando o usuário pedir. */
function OutraAula({ titulo, aoAtivar }) {
  const { e } = useEstilos();
  return (
    <View style={[e.cartao, { marginTop: 14, gap: 10 }]}>
      <Text style={e.textoSuave}>Outra aula está tocando.</Text>
      <Botao titulo={titulo} onPress={aoAtivar} />
    </View>
  );
}

function Controles({ aoVoltar, rotuloVoltar, aoAlternar, tocando, aoAvancar, rotuloAvancar }) {
  const { e, cores } = useEstilos();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
      <Botao secundario titulo={rotuloVoltar} onPress={aoVoltar} estilo={{ minWidth: 92 }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tocando ? "Pausar" : "Tocar"}
        onPress={aoAlternar}
        style={({ pressed }) => ({
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: cores.destaque,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={[e.botaoTexto, { fontSize: 28 }]}>{tocando ? "❚❚" : "▶"}</Text>
      </Pressable>
      <Botao secundario titulo={rotuloAvancar} onPress={aoAvancar} estilo={{ minWidth: 92 }} />
    </View>
  );
}

function Texto({ pars, atual, aoTocar, posicoes }) {
  const { e, cores } = useEstilos();
  return (
    <View style={{ marginTop: 18, gap: 4 }}>
      {aoTocar ? <Text style={[e.textoSuave, { marginBottom: 6 }]}>Toque num parágrafo para ler a partir dele.</Text> : null}
      {pars.map((par, i) => (
        <Pressable
          key={i}
          disabled={!aoTocar}
          onPress={() => aoTocar?.(i)}
          onLayout={(ev) => (posicoes.current[i] = ev.nativeEvent.layout.y)}
          style={{ borderRadius: 6, padding: 6, backgroundColor: i === atual ? cores.avisoFundo : "transparent" }}
        >
          <Text style={[e.texto, { fontSize: 17, lineHeight: 26 }]}>{par}</Text>
        </Pressable>
      ))}
    </View>
  );
}
