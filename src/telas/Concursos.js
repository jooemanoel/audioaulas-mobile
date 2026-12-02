// Escolha do concurso. Aparece na primeira vez (se houver mais de um) e pelo "Trocar" da lista.
// A escolha vai para o progresso (geral.concurso) e é sincronizada com a conta.
import { Pressable, ScrollView, Text, View } from "react-native";
import { Mensagem } from "../componentes/basicos";
import { useEstilos } from "../estilos";

export default function Concursos({ concursos, atual, mensagem, aoEscolher }) {
  const { e, cores } = useEstilos();
  return (
    <ScrollView contentContainerStyle={e.pagina}>
      <Text style={[e.titulo, { marginTop: 12 }]}>Escolha o concurso</Text>
      <Text style={[e.textoSuave, { marginBottom: 8 }]}>Você pode trocar depois, pela lista de aulas. O progresso de cada concurso é mantido.</Text>
      {mensagem ? <Mensagem tipo={mensagem.tipo}>{mensagem.texto}</Mensagem> : null}
      {concursos.map((c) => {
        const escolhido = c.id === atual;
        return (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityState={{ selected: escolhido }}
            onPress={() => aoEscolher(c.id)}
            style={({ pressed }) => [e.cartao, { marginTop: 10, borderColor: escolhido ? cores.destaque : cores.borda, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[e.texto, { fontWeight: "700" }]}>{c.nome}</Text>
            {c.cargo ? <Text style={e.textoSuave}>{c.cargo}</Text> : null}
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
              <Text style={e.textoSuave}>{[c.banca, `${c.totalAulas} aulas`].filter(Boolean).join(" · ")}</Text>
              {escolhido ? <Text style={[e.textoSuave, { color: cores.destaque, fontWeight: "700" }]}>ATUAL</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
