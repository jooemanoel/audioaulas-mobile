// Markdown mínimo das aulas em texto (aula.md) e dos resumos (resumo.md), do repositório
// aulas-conteudo: concursos/<concurso>/aulas/<id>/. JS puro, testado em test/.
//
// Aceita: títulos (#, ##, ###), listas (- ou *, com recuo para subitens), listas numeradas
// ("1." ou "1)"), citações (> ...), separador (---), parágrafos, **negrito**, *itálico* e
// `código`. O resto aparece como texto comum.
//
// Saída: [
//   { tipo: "titulo", nivel, partes } | { tipo: "item", nivel, numero?, partes } |
//   { tipo: "citacao", partes } | { tipo: "separador" } | { tipo: "paragrafo", partes }
// ]
// partes: [{ texto, negrito?, italico?, codigo? }]
// Citações seguidas formam um só quadro: cada parágrafo da citação vem num bloco "citacao".

/** "a **b** *c* `d`" → [{texto:"a "}, {texto:"b", negrito:true}, ...] */
export function trechos(linha) {
  const partes = [];
  // Itálico: um asterisco colado ao texto dos dois lados ("*palavra*", não "2 * 3").
  const re = /\*\*(.+?)\*\*|\*(?=\S)([^*]*?\S)\*|`([^`]+)`/g;
  let ultimo = 0;
  let m;
  while ((m = re.exec(linha))) {
    if (m.index > ultimo) partes.push({ texto: linha.slice(ultimo, m.index) });
    if (m[1] != null) {
      // Código ou itálico dentro do negrito: "**`denyAll`**", "***ênfase***"
      for (const p of trechos(m[1])) partes.push({ ...p, negrito: true });
    } else if (m[2] != null) {
      for (const p of trechos(m[2])) partes.push({ ...p, italico: true });
    } else {
      partes.push({ texto: m[3], codigo: true });
    }
    ultimo = re.lastIndex;
  }
  if (ultimo < linha.length) partes.push({ texto: linha.slice(ultimo) });
  return partes;
}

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
  for (const bruta of String(texto ?? "").replace(/\r\n/g, "\n").split("\n")) {
    const linha = bruta.trimEnd();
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
  fecharCitacao();
  fecharParagrafo();
  return blocos;
}
