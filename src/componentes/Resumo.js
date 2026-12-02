// Mostra o resumo da aula (Markdown simples, ver nucleo/markdown.js).
import { useMemo } from "react";
import { Text, View } from "react-native";
import { FONTE_CODIGO, useEstilos } from "../estilos";
import { blocosMarkdown } from "../nucleo/markdown.js";

function Trechos({ partes }) {
  const { cores } = useEstilos();
  return partes.map((p, i) => (
    <Text
      key={i}
      style={[
        p.negrito && { fontWeight: "700" },
        p.codigo && { fontFamily: FONTE_CODIGO, fontSize: 15, backgroundColor: cores.superficie2, color: cores.texto },
      ]}
    >
      {p.texto}
    </Text>
  ));
}

export default function Resumo({ markdown }) {
  const { e, cores } = useEstilos();
  const blocos = useMemo(() => blocosMarkdown(markdown), [markdown]);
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
              <Text style={[corpo, { color: cores.destaque }]}>{b.nivel === 2 ? "◦" : "•"}</Text>
              <Text style={[corpo, { flex: 1 }]}>
                <Trechos partes={b.partes} />
              </Text>
            </View>
          );
        }
        return (
          <Text key={i} style={corpo}>
            <Trechos partes={b.partes} />
          </Text>
        );
      })}
    </View>
  );
}
