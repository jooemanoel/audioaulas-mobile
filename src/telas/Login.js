// Entrar ou criar conta, no mesmo padrão do listas, do fatura e do questoes (é a mesma conta).
// A senha vai para a contas-api por HTTPS e só ela confere o hash; o aparelho recebe o token.
// O login é opcional: "Continuar sem conta" volta para a lista e o progresso fica no aparelho.
import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import BotaoIcone from "../componentes/BotaoIcone";
import Campo from "../componentes/Campo";
import Icone from "../componentes/Icone";
import { Mensagem } from "../componentes/basicos";
import { iniciarSessao } from "../estado/sessao";
import { useEstilos } from "../estilos";
import { cadastrar, entrar } from "../servicos/api";

function BotaoPilula({ tipo = "principal", titulo, aoTocar, desativado }) {
  const { e } = useEstilos();
  const caixa = tipo === "principal" ? e.botaoPilulaPrincipal : tipo === "secundario" ? e.botaoPilulaSecundario : null;
  const texto = tipo === "principal" ? e.botaoPilulaTextoPrincipal : tipo === "texto" ? e.botaoPilulaTextoLink : null;
  return (
    <Pressable
      onPress={aoTocar}
      disabled={desativado}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!desativado }}
      style={({ pressed }) => [e.botaoPilula, caixa, pressed && e.pressionado, desativado && e.desativado]}
    >
      <Text style={[e.botaoPilulaTexto, texto]}>{titulo}</Text>
    </Pressable>
  );
}

export default function Login({ aoVoltar, aoEntrar }) {
  const { cores, e } = useEstilos();
  const [cadastro, setCadastro] = useState(false);
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  const campoSenha = useRef(null);
  const campoConfirmacao = useRef(null);

  const podeEnviar = nome.trim() && senha && (!cadastro || confirmacao) && !enviando;

  function alternarModo() {
    setCadastro((c) => !c);
    setConfirmacao("");
    setErro(null);
  }

  async function enviar() {
    if (!podeEnviar) return;
    if (cadastro && senha !== confirmacao) {
      setErro("As senhas não conferem.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const resposta = cadastro ? await cadastrar(nome, senha) : await entrar(nome, senha);
      iniciarSessao(resposta);
      aoEntrar();
      return;
    } catch (err) {
      setErro(err?.message || "Algo deu errado.");
    }
    setEnviando(false);
  }

  return (
    <ScrollView contentContainerStyle={e.pagina} keyboardShouldPersistTaps="handled">
      <View style={e.cartaoLogin}>
        <Text style={e.tituloCartao} accessibilityRole="header">
          {cadastro ? "Criar conta" : "Entrar"}
        </Text>

        <View style={e.formulario}>
          <View>
            <Text style={e.rotuloLogin}>Usuário</Text>
            <Campo
              value={nome}
              onChangeText={setNome}
              accessibilityLabel="Usuário"
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              maxLength={40}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => campoSenha.current?.focus()}
            />
          </View>

          <View>
            <Text style={e.rotuloLogin}>Senha</Text>
            <View style={e.campoComBotao}>
              <Campo
                ref={campoSenha}
                value={senha}
                onChangeText={setSenha}
                accessibilityLabel="Senha"
                secureTextEntry={!mostrarSenha}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={cadastro ? "new-password" : "current-password"}
                textContentType={cadastro ? "newPassword" : "password"}
                maxLength={64}
                returnKeyType={cadastro ? "next" : "done"}
                submitBehavior={cadastro ? "submit" : "blurAndSubmit"}
                onSubmitEditing={() => (cadastro ? campoConfirmacao.current?.focus() : enviar())}
                style={e.campoSenha}
              />
              <View style={e.botaoDentroDoCampo}>
                <BotaoIcone
                  icone={mostrarSenha ? "ocultar" : "mostrar"}
                  rotulo={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  aoTocar={() => setMostrarSenha((m) => !m)}
                  cor={cores.textoSuave}
                  fundo="transparent"
                  fundoAtivo={cores.borda}
                />
              </View>
            </View>
          </View>

          {cadastro && (
            <>
              <View>
                <Text style={e.rotuloLogin}>Confirmar senha</Text>
                <Campo
                  ref={campoConfirmacao}
                  value={confirmacao}
                  onChangeText={setConfirmacao}
                  accessibilityLabel="Confirmar senha"
                  secureTextEntry={!mostrarSenha}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  maxLength={64}
                  returnKeyType="done"
                  onSubmitEditing={enviar}
                />
              </View>
              <Text style={e.dica}>Nome com pelo menos 3 letras e senha com pelo menos 6 caracteres.</Text>
            </>
          )}

          {erro ? <Mensagem>{erro}</Mensagem> : null}

          <BotaoPilula titulo={enviando ? "Aguarde..." : cadastro ? "Criar conta" : "Entrar"} aoTocar={enviar} desativado={!podeEnviar} />
          <BotaoPilula tipo="secundario" titulo={cadastro ? "Já tenho conta" : "Criar uma conta"} aoTocar={alternarModo} />
          <BotaoPilula tipo="texto" titulo="Continuar sem conta" aoTocar={aoVoltar} />
        </View>
      </View>

      <View style={[e.cartaoLogin, e.informativo]}>
        <Icone nome="logo" cor={cores.destaque} tamanho={40} />
        <Text style={[e.textoSuave, { flex: 1, fontSize: 16, lineHeight: 22 }]}>
          Entre para <Text style={e.negrito}>guardar seu progresso</Text> e continuar de onde parou em outro aparelho. É a mesma
          conta do Listas, do Fatura e do Questões. Sem conta, o progresso fica só neste aparelho.
        </Text>
      </View>
    </ScrollView>
  );
}
