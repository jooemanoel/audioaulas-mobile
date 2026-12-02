// Mostra Markdown simples (ver nucleo/markdown.js): o resumo da aula e a aula em texto formatado.
import { useMemo } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { FONTE_CODIGO, useEstilos } from "../estilos";
import { blocosMarkdown } from "../nucleo/markdown.js";

function Trechos({ partes }) {
  const { cores } = useEstilos();
  return partes.map((p, i) => (
    <Text
      key={i}
      onPress={p.link ? () => Linking.openURL(p.link) : undefined}
      accessibilityRole={p.link ? "link" : undefined}
      style={[
        p.negrito && { fontWeight: "700" },
        p.italico && { fontStyle: "italic" },
        p.codigo && { fontFamily: FONTE_CODIGO, fontSize: 15, backgroundColor: cores.superficie2, color: cores.texto },
        p.link && { color: cores.destaque, textDecorationLine: "underline" },
      ]}
    >
      {p.texto}
    </Text>
  ));
}

/** Citações seguidas formam um quadro só (texto-base de questão, trecho de lei). */
function agrupar(blocos) {
  const saida = [];
  for (const b of blocos) {
    if (b.tipo === "citacao" && saida.at(-1)?.tipo === "quadro") saida.at(-1).paragrafos.push(b);
    else if (b.tipo === "citacao") saida.push({ tipo: "quadro", paragrafos: [b] });
    else saida.push(b);
  }
  return saida;
}

/** Bloco de código: fonte fixa, sem quebrar linhas; rola na horizontal. */
function Codigo({ texto }) {
  const { cores } = useEstilos();
  return (
    <ScrollView horizontal style={{ backgroundColor: cores.superficie2, borderRadius: 6, marginVertical: 4 }} contentContainerStyle={{ padding: 12 }}>
      <Text selectable style={{ fontFamily: FONTE_CODIGO, fontSize: 13, lineHeight: 19, color: cores.texto }}>
        {texto}
      </Text>
    </ScrollView>
  );
}

/**
 * Tabela: na tela do celular, cada linha vira um cartão. A 1ª coluna é o título do cartão;
 * as outras aparecem como "Cabeçalho: valor".
 */
function Tabela({ cabecalho, linhas, corpo }) {
  const { cores } = useEstilos();
  return (
    <View style={{ gap: 8, marginVertical: 4 }}>
      {linhas.map((linha, i) => (
        <View key={i} style={{ borderWidth: 1, borderColor: cores.borda, borderRadius: 8, padding: 10, gap: 4 }}>
          {linha[0]?.length ? (
            <Text style={[corpo, { fontWeight: "700", color: cores.destaque }]}>
              <Trechos partes={linha[0]} />
            </Text>
          ) : null}
          {linha.slice(1).map((celula, k) =>
            celula.length ? (
              <Text key={k} style={corpo}>
                {cabecalho[k + 1]?.length ? (
                  <Text style={{ fontWeight: "700", color: cores.textoSuave }}>
                    <Trechos partes={cabecalho[k + 1]} />:{" "}
                  </Text>
                ) : null}
                <Trechos partes={celula} />
              </Text>
            ) : null,
          )}
        </View>
      ))}
    </View>
  );
}

export default function Resumo({ markdown }) {
  const { e, cores } = useEstilos();
  const blocos = useMemo(() => agrupar(blocosMarkdown(markdown)), [markdown]);
  const corpo = [e.texto, { fontSize: 17, lineHeight: 26 }];
  return (
    <View style={{ marginTop: 18, gap: 6 }}>
      {blocos.map((b, i) => {
        if (b.tipo === "titulo") {
          // O título do arquivo (#) repete o da tela: aparece menor.
          const estilo =
            b.nivel === 1
              ? [e.textoSuave, { fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 }]
              : b.nivel === 2
                ? [e.subtitulo, { marginTop: i ? 14 : 0, marginBottom: 2, color: cores.destaque }]
                : [e.texto, { fontWeight: "700", marginTop: 8 }];
          return (
            <Text key={i} style={estilo} accessibilityRole="header">
              <Trechos partes={b.partes} />
            </Text>
          );
        }
        if (b.tipo === "item") {
          return (
            <View key={i} style={{ flexDirection: "row", gap: 8, paddingLeft: b.nivel === 2 ? 20 : 0 }}>
              <Text style={[corpo, { color: cores.destaque, minWidth: b.numero ? 22 : undefined }]}>
                {b.numero ? `${b.numero}.` : b.nivel === 2 ? "◦" : "•"}
              </Text>
              <Text style={[corpo, { flex: 1 }]}>
                <Trechos partes={b.partes} />
              </Text>
            </View>
          );
        }
        if (b.tipo === "quadro") {
          return (
            <View
              key={i}
              style={{ borderLeftWidth: 3, borderColor: cores.borda, backgroundColor: cores.superficie2, borderRadius: 6, padding: 12, gap: 8, marginVertical: 4 }}
            >
              {b.paragrafos.map((p, j) => (
                <Text key={j} style={corpo}>
                  <Trechos partes={p.partes} />
                </Text>
              ))}
            </View>
          );
        }
        if (b.tipo === "codigo") return <Codigo key={i} texto={b.texto} />;
        if (b.tipo === "tabela") return <Tabela key={i} cabecalho={b.cabecalho} linhas={b.linhas} corpo={corpo} />;
        if (b.tipo === "separador") return <View key={i} style={{ height: 1, backgroundColor: cores.borda, marginVertical: 10 }} />;
        return (
          <Text key={i} style={corpo}>
            <Trechos partes={b.partes} />
          </Text>
        );
      })}
    </View>
  );
}
