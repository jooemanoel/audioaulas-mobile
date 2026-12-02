// Markdown mínimo das aulas em texto (aula.md) e dos resumos (resumo.md), do repositório
// aulas-conteudo: concursos/<concurso>/aulas/<id>/. JS puro, testado em test/.
//
// Aceita: títulos (#, ##, ###), listas (- ou *, com recuo para subitens), listas numeradas
// ("1." ou "1)"), citações (> ...), separador (---), tabelas (| a | b | com a linha |---|),
// blocos de código (```), parágrafos, **negrito**, *itálico*, `código`, [links](https://...)
// e escapes (\[, \|, \*). O resto aparece como texto comum.
//
// Saída: [
//   { tipo: "titulo", nivel, partes } | { tipo: "item", nivel, numero?, partes } |
//   { tipo: "citacao", partes } | { tipo: "separador" } | { tipo: "paragrafo", partes } |
//   { tipo: "codigo", linguagem, texto } | { tipo: "tabela", cabecalho: [partes], linhas: [[partes]] }
// ]
// partes: [{ texto, negrito?, italico?, codigo?, link? }]
// Citações seguidas formam um só quadro: cada parágrafo da citação vem num bloco "citacao".

/** "a **b** *c* `d`" → [{texto:"a "}, {texto:"b", negrito:true}, ...] */
export function trechos(linha) {
  const partes = [];
  // Itálico: um asterisco colado ao texto dos dois lados ("*palavra*", não "2 * 3").
  // Escape | negrito | itálico | código | link
  const re = /\\([\\`*_[\]|#>-])|\*\*(.+?)\*\*|\*(?=\S)([^*]*?\S)\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let ultimo = 0;
  let m;
  while ((m = re.exec(linha))) {
    if (m.index > ultimo) partes.push({ texto: linha.slice(ultimo, m.index) });
    if (m[1] != null) {
      partes.push({ texto: m[1] });
    } else if (m[2] != null) {
      // Código ou itálico dentro do negrito: "**`denyAll`**", "**a *b* c**"
      for (const p of trechos(m[2])) partes.push({ ...p, negrito: true });
    } else if (m[3] != null) {
      for (const p of trechos(m[3])) partes.push({ ...p, italico: true });
    } else if (m[4] != null) {
      partes.push({ texto: m[4], codigo: true });
    } else {
      for (const p of trechos(m[5])) partes.push({ ...p, link: m[6] });
    }
    ultimo = re.lastIndex;
  }
  if (ultimo < linha.length) partes.push({ texto: linha.slice(ultimo) });
  // Junta pedaços de texto comum vizinhos (os escapes quebram o texto em pedaços).
  const juntas = [];
  for (const p of partes) {
    const ant = juntas.at(-1);
    if (ant && Object.keys(ant).length === 1 && Object.keys(p).length === 1) ant.texto += p.texto;
    else juntas.push({ ...p });
  }
  return juntas;
}

/** "| a | `b|c` | d \\| e |" → ["a", "`b|c`", "d \\| e"]: divide nas barras fora de código e sem escape. */
function celulas(linha) {
  const s = linha.trim().replace(/^\|/, "").replace(/\|$/, "");
  const saida = [];
  let atual = "";
  let emCodigo = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && s[i + 1] === "|") {
      atual += "\\|";
      i++;
    } else if (c === "`") {
      emCodigo = !emCodigo;
      atual += c;
    } else if (c === "|" && !emCodigo) {
      saida.push(atual.trim());
      atual = "";
    } else atual += c;
  }
  saida.push(atual.trim());
  return saida;
}

const SEPARADOR_TABELA = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

export function blocosMarkdown(texto) {
  const blocos = [];
  let paragrafo = [];
  let citacao = null; // linhas do parágrafo de citação em andamento
  const fecharParagrafo = () => {
    if (paragrafo.length) blocos.push({ tipo: "paragrafo", partes: trechos(paragrafo.join(" ")) });
    paragrafo = [];
  };
  const fecharCitacao = () => {
    if (citacao?.length) blocos.push({ tipo: "citacao", partes: trechos(citacao.join(" ")) });
    citacao = null;
  };
  let codigo = null; // { linguagem, recuo, linhas } do bloco ``` aberto
  let tabela = []; // linhas "| ... |" seguidas
  const fecharTabela = () => {
    if (!tabela.length) return;
    if (tabela.length >= 2 && SEPARADOR_TABELA.test(tabela[1])) {
      const [cab, , ...resto] = tabela;
      blocos.push({ tipo: "tabela", cabecalho: celulas(cab).map(trechos), linhas: resto.map((l) => celulas(l).map(trechos)) });
    } else {
      // sem a linha |---|, não é tabela: vira parágrafo
      blocos.push({ tipo: "paragrafo", partes: trechos(tabela.map((l) => l.trim()).join(" ")) });
    }
    tabela = [];
  };
  for (const bruta of String(texto ?? "").replace(/\r\n/g, "\n").split("\n")) {
    const linha = bruta.trimEnd();
    const cerca = /^(\s*)```\s*([\w+-]*)\s*$/.exec(linha);
    if (codigo) {
      if (cerca) {
        blocos.push({ tipo: "codigo", linguagem: codigo.linguagem, texto: codigo.linhas.join("\n") });
        codigo = null;
      } else codigo.linhas.push(linha.startsWith(codigo.recuo) ? linha.slice(codigo.recuo.length) : linha.trimStart());
      continue;
    }
    if (cerca) {
      fecharParagrafo();
      fecharCitacao();
      fecharTabela();
      codigo = { linguagem: cerca[2], recuo: cerca[1], linhas: [] };
      continue;
    }
    if (/^\s*\|/.test(linha)) {
      fecharParagrafo();
      fecharCitacao();
      tabela.push(linha);
      continue;
    }
    fecharTabela();
    const cita = /^\s*>\s?(.*)$/.exec(linha);
    if (cita) {
      fecharParagrafo();
      // "> " sozinho separa parágrafos dentro da mesma citação.
      if (!cita[1].trim()) fecharCitacao();
      else (citacao ??= []).push(cita[1].trim());
      continue;
    }
    fecharCitacao();
    const titulo = /^(#{1,3})\s+(.*)$/.exec(linha);
    const item = /^(\s*)[-*]\s+(.*)$/.exec(linha);
    const numerado = /^(\s*)(\d{1,3})[.)]\s+(.*)$/.exec(linha);
    if (!linha.trim()) {
      fecharParagrafo();
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(linha)) {
      fecharParagrafo();
      blocos.push({ tipo: "separador" });
    } else if (titulo) {
      fecharParagrafo();
      blocos.push({ tipo: "titulo", nivel: titulo[1].length, partes: trechos(titulo[2]) });
    } else if (item) {
      fecharParagrafo();
      blocos.push({ tipo: "item", nivel: item[1].length >= 2 ? 2 : 1, partes: trechos(item[2]) });
    } else if (numerado) {
      fecharParagrafo();
      blocos.push({ tipo: "item", nivel: numerado[1].length >= 2 ? 2 : 1, numero: numerado[2], partes: trechos(numerado[3]) });
    } else if (blocos.at(-1)?.tipo === "item" && /^\s+\S/.test(linha) && !paragrafo.length) {
      // continuação de um item quebrado em mais de uma linha
      blocos.at(-1).partes.push(...trechos(" " + linha.trim()));
    } else {
      paragrafo.push(linha.trim());
    }
  }
  if (codigo) blocos.push({ tipo: "codigo", linguagem: codigo.linguagem, texto: codigo.linhas.join("\n") });
  fecharTabela();
  fecharCitacao();
  fecharParagrafo();
  return blocos;
}
