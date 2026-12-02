// Arquivos do app: concursos, catálogos, textos, áudios baixados e progresso.
// Tudo fica em Paths.document (apagado só ao desinstalar ou limpar os dados do app):
//   concursos.json                       lista de concursos (última baixada)
//   catalogos/<concurso>.json            catálogo publicado de cada concurso (última versão baixada)
//   audios/<concurso>/<idLocal>.mp3      áudios baixados
//   textos/<concurso>/<idLocal>.roteiro.<hash>.txt, .resumo.<hash>.md e .texto.<hash>.md
//   progresso.json
// O conteúdo vem do repositório aulas-conteudo (ver src/nucleo/conteudo.js).
import { Directory, File, Paths } from "expo-file-system";
import catalogoEmbutido from "../catalogo.json";
import concursosEmbutidos from "../concursos.json";
import idsAntigos from "../ids-antigos.json";
import { catalogoValido, migrarProgresso, nomeTexto, prepararCatalogo, urlArquivo, urlCatalogo, urlConcursos } from "../nucleo/conteudo.js";

const arquivoConcursos = new File(Paths.document, "concursos.json");
const arquivoProgresso = new File(Paths.document, "progresso.json");
const pastaCatalogos = new Directory(Paths.document, "catalogos");
const pastaAudios = (concurso) => new Directory(Paths.document, "audios", concurso);
const pastaTextos = (concurso) => new Directory(Paths.document, "textos", concurso);

function garantir(pasta) {
  if (!pasta.exists) pasta.create({ intermediates: true });
  return pasta;
}

function lerJSON(arquivo, padrao) {
  try {
    return arquivo.exists ? JSON.parse(arquivo.textSync()) : padrao;
  } catch {
    return padrao;
  }
}

function gravarJSON(arquivo, dados) {
  if (!arquivo.exists) arquivo.create({ intermediates: true });
  arquivo.write(JSON.stringify(dados));
}

async function buscarJSON(url) {
  const resposta = await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return resposta.json();
}

// Arquivos JSON pequenos por nome (sessão, estado da sincronização).
// Nenhuma falha aqui pode quebrar o app: na pior hipótese, nada é salvo.
export const lerArquivo = (nome, padrao) => lerJSON(new File(Paths.document, nome), padrao);

export function gravarArquivo(nome, dados) {
  try {
    gravarJSON(new File(Paths.document, nome), dados);
  } catch {
    // fica só na memória até a próxima gravação
  }
}

export function apagarArquivo(nome) {
  try {
    const f = new File(Paths.document, nome);
    if (f.exists) f.delete();
  } catch {
    // nada a fazer
  }
}

// ---------- Arquivos da versão 1.2 ----------

/**
 * Até a 1.2 tudo ficava em "aulas/" com os nomes antigos ("aula_1.1.1_..._roteiro_audio.mp3").
 * Os MP3 já baixados são movidos para audios/cgu-2026/<id>.mp3 (sem baixar de novo);
 * textos e o catálogo antigo são apagados (vêm de novo quando forem abertos).
 * Roda uma vez, ao abrir o app; sem a pasta antiga, não faz nada.
 */
export function migrarArquivosAntigos() {
  try {
    const antiga = new Directory(Paths.document, "aulas");
    if (antiga.exists) {
      for (const item of antiga.list()) {
        const id = item instanceof File && item.name.endsWith(".mp3") ? idsAntigos[item.name.slice(0, -4)] : null;
        const destino = id ? new File(garantir(pastaAudios("cgu-2026")), `${id}.mp3`) : null;
        if (destino && !destino.exists) item.move(destino);
      }
      antiga.delete();
    }
    const catalogoAntigo = new File(Paths.document, "catalogo.json");
    if (catalogoAntigo.exists) catalogoAntigo.delete();
  } catch {
    // Na pior hipótese, os áudios antigos precisam ser baixados de novo.
  }
}

// ---------- Concursos e catálogos ----------

const maisNovo = (salvo, embutido) => (salvo && (!embutido || salvo.versao >= embutido.versao) ? salvo : embutido);

/** Lista de concursos: a última baixada ou a que veio com o app (a mais nova). */
export function concursosLocal() {
  const salvo = lerJSON(arquivoConcursos, null);
  return maisNovo(Array.isArray(salvo?.concursos) ? salvo : null, concursosEmbutidos).concursos;
}

/** Busca a lista de concursos. Lança erro se estiver sem internet. */
export async function atualizarConcursos() {
  const dados = await buscarJSON(urlConcursos());
  if (!Array.isArray(dados?.concursos)) throw new Error("A lista de concursos recebida é inválida.");
  gravarJSON(arquivoConcursos, dados);
  return dados.concursos;
}

/** Catálogo do concurso já preparado para o app, ou null se nunca foi baixado. */
export function catalogoLocal(concurso) {
  const salvo = lerJSON(new File(pastaCatalogos, `${concurso}.json`), null);
  const embutido = catalogoEmbutido.concurso === concurso ? catalogoEmbutido : null;
  const escolhido = maisNovo(catalogoValido(salvo) ? salvo : null, embutido);
  return escolhido ? prepararCatalogo(escolhido) : null;
}

/** Busca o catálogo do concurso. Lança erro se estiver sem internet. */
export async function atualizarCatalogo(concurso) {
  let catalogo;
  try {
    catalogo = await buscarJSON(urlCatalogo(concurso));
  } catch (erro) {
    throw new Error(`Não consegui buscar a lista de aulas (${erro?.message || erro}).`);
  }
  if (!catalogoValido(catalogo) || catalogo.concurso !== concurso) throw new Error("A lista de aulas recebida é inválida.");
  gravarJSON(new File(pastaCatalogos, `${concurso}.json`), catalogo);
  return prepararCatalogo(catalogo);
}

// ---------- Áudios ----------

function arquivoAudio(aula) {
  return new File(pastaAudios(aula.concurso), `${aula.idLocal}.mp3`);
}

/** "baixada", "desatualizada" (o MP3 publicado mudou) ou "ausente". */
export function situacaoAudio(aula) {
  if (!aula.mp3) return "ausente";
  const f = arquivoAudio(aula);
  if (!f.exists) return "ausente";
  return aula.mp3Bytes && f.size !== aula.mp3Bytes ? "desatualizada" : "baixada";
}

export function uriAudio(aula) {
  return arquivoAudio(aula).uri;
}

/** Baixa o MP3 da aula. onProgresso(0..1). Cancelável com um AbortSignal. */
export async function baixarAudio(aula, onProgresso, signal) {
  garantir(pastaAudios(aula.concurso));
  await File.downloadFileAsync(aula.urlMp3, arquivoAudio(aula), {
    idempotent: true,
    signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      const total = totalBytes > 0 ? totalBytes : aula.mp3Bytes;
      if (total > 0) onProgresso?.(Math.min(1, bytesWritten / total));
    },
  });
}

export function excluirAudio(aula) {
  const f = arquivoAudio(aula);
  if (f.exists) f.delete();
}

/** Espaço ocupado pelos áudios baixados do concurso, em bytes. */
export function espacoUsado(concurso) {
  const pasta = pastaAudios(concurso);
  if (!pasta.exists) return 0;
  return pasta
    .list()
    .filter((i) => i instanceof File && i.name.endsWith(".mp3"))
    .reduce((soma, f) => soma + (f.size ?? 0), 0);
}

// ---------- Textos ----------

const NOME_TIPO = { roteiro: "texto", resumo: "resumo", texto: "texto" };

/**
 * Roteiro, resumo ou aula em texto formatado: do disco se já baixado na versão publicada (o hash está no nome
 * do arquivo); senão, do GitHub Pages. Sem internet, usa uma versão antiga, se houver.
 */
async function textoGuardado(aula, tipo) {
  const pasta = garantir(pastaTextos(aula.concurso));
  const f = new File(pasta, nomeTexto(aula, tipo));
  if (f.exists) return f.text();
  const prefixo = `${aula.idLocal}.${tipo}`;
  const antigas = pasta.list().filter((i) => i instanceof File && i.name.startsWith(prefixo));
  try {
    const resposta = await fetch(urlArquivo(aula, tipo));
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const texto = await resposta.text();
    f.create({ overwrite: true });
    f.write(texto);
    antigas.forEach((a) => a.delete());
    return texto;
  } catch (erro) {
    if (antigas.length) return antigas[0].text();
    throw new Error(`Não consegui baixar o ${NOME_TIPO[tipo]} da aula (${erro?.message || erro}).`);
  }
}

export const textoDaAula = (aula) => textoGuardado(aula, "roteiro");
export const resumoDaAula = (aula) => textoGuardado(aula, "resumo");
/** Aula em texto formatado (aula.md). */
export const aulaEmTexto = (aula) => textoGuardado(aula, "texto");

// ---------- Progresso ----------
// { aulas: { [concurso/id]: { posicao, total, concluida, paragrafo, atualizadoEm } }, ultima, concurso, velocidade, geralEm }
// geralEm: quando "ultima", "concurso" ou "velocidade" mudaram (para a sincronização saber qual é a mais nova).

export function lerProgresso() {
  const p = lerJSON(arquivoProgresso, {});
  // Progresso da 1.2 (ids sem concurso) é convertido na primeira leitura.
  return migrarProgresso({ aulas: {}, ultima: null, velocidade: 1, ...p }, idsAntigos);
}

export function gravarProgresso(progresso) {
  gravarJSON(arquivoProgresso, progresso);
}
