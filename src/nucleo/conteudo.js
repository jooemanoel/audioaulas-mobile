// Conteúdo das aulas (repositório aulas-conteudo): endereços e preparo do catálogo.
// Cada aula tem um roteiro para áudio (roteiro.txt, com ou sem MP3), um texto formatado
// (aula.md, para ler na tela) ou os dois. Uma aula pode cobrir vários itens do edital (itens).
// JS puro, testado em test/conteudo.test.js.
//
// Roteiros, resumos e catálogos vêm do GitHub Pages; os MP3, da release "aulas-<concurso>".
// O catálogo publicado usa o id local da aula ("1.4.1-p2"). No app, o id passa a levar o
// concurso ("cgu-2026/1.4.1-p2"): é a chave do progresso, dos downloads e da tela aberta.

export const URL_CONTEUDO = "https://jooemanoel.github.io/aulas-conteudo/";

/** Endereço de um arquivo do aulas-conteudo, com o hash para furar o cache do Pages. */
const urlDoConcurso = (concurso, caminho, hash) => `${URL_CONTEUDO}concursos/${concurso}/${caminho}${hash ? `?v=${hash}` : ""}`;

export const urlCatalogo = (concurso) => `${URL_CONTEUDO}concursos/${concurso}/catalogo.json`;
export const urlConcursos = () => `${URL_CONTEUDO}concursos.json`;

/** Confere o formato mínimo de um catálogo publicado. */
export function catalogoValido(c) {
  return !!c && typeof c.concurso === "string" && typeof c.audios === "string" && Array.isArray(c.aulas);
}

/** Catálogo publicado → catálogo usado no app (ids com o concurso e endereços prontos). */
export function prepararCatalogo(c) {
  const concurso = c.concurso;
  return {
    ...c,
    aulas: c.aulas.map((a) => ({
      ...a,
      id: `${concurso}/${a.id}`,
      idLocal: a.id,
      concurso,
      urlMp3: a.mp3 ? c.audios + a.mp3 : null,
      itens: a.itens?.length ? a.itens : [a.item],
      urlTexto: a.texto ? urlDoConcurso(concurso, a.texto, a.textoHash) : null,
      urlRoteiro: a.roteiro ? urlDoConcurso(concurso, a.roteiro, a.roteiroHash) : null,
      urlResumo: a.resumo ? urlDoConcurso(concurso, a.resumo, a.resumoHash) : null,
    })),
  };
}

/**
 * Converte o progresso salvo pelo app até a 1.2 (ids sem concurso, só da CGU) para os ids
 * novos. idsAntigos: { "aula_1.1.1_..._roteiro_audio": "1.1.1" }. Ids já novos ficam como estão;
 * antigos sem correspondência são descartados. Se algo foi convertido e o concurso ainda não
 * foi escolhido, escolhe o concurso das aulas convertidas.
 */
export function migrarProgresso(progresso, idsAntigos, concurso = "cgu-2026") {
  const converter = (id) => (id?.includes("/") ? id : idsAntigos[id] ? `${concurso}/${idsAntigos[id]}` : null);
  const ids = Object.keys(progresso.aulas ?? {});
  const precisa = ids.some((id) => !id.includes("/")) || (progresso.ultima && !progresso.ultima.includes("/"));
  if (!precisa) return progresso;
  const aulas = {};
  for (const id of ids) {
    const novo = converter(id);
    const p = progresso.aulas[id];
    if (novo && (!aulas[novo] || (p?.atualizadoEm ?? 0) > (aulas[novo].atualizadoEm ?? 0))) aulas[novo] = p;
  }
  const ultima = converter(progresso.ultima);
  return { ...progresso, aulas, ultima, concurso: progresso.concurso ?? concurso };
}

const HASH = { roteiro: "roteiroHash", resumo: "resumoHash", texto: "textoHash" };
const CAMPO_URL = { roteiro: "urlRoteiro", resumo: "urlResumo", texto: "urlTexto" };

/** Endereço do roteiro (para áudio), do resumo ou da aula em texto formatado. */
export const urlArquivo = (aula, tipo) => aula[CAMPO_URL[tipo]];

/** Nome do arquivo de texto guardado no aparelho: muda quando o publicado muda. */
export function nomeTexto(aula, tipo) {
  const hash = aula[HASH[tipo]];
  return `${aula.idLocal}.${tipo}${hash ? `.${hash}` : ""}.${tipo === "roteiro" ? "txt" : "md"}`;
}

/** Aula para ler na tela (aula.md), sem áudio nem roteiro para a voz do aparelho. */
export const soTexto = (aula) => !!aula.urlTexto && !aula.mp3;
