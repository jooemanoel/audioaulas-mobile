// Markdown mínimo dos resumos das aulas (aulas-conteudo: concursos/<concurso>/aulas/<id>/resumo.md). JS puro, testado em test/.
//
// Aceita: títulos (#, ##, ###), listas (- ou *, com recuo para subitens), parágrafos,
// **negrito** e `código`. O resto aparece como texto comum.
//
// Saída: [{ tipo: "titulo", nivel, partes } | { tipo: "item", nivel, partes } | { tipo: "paragrafo", partes }]
// partes: [{ texto, negrito?, codigo? }]

/** "a **b** `c`" → [{texto:"a "}, {texto:"b", negrito:true}, {texto:" "}, {texto:"c", codigo:true}] */
export function trechos(linha) {
  const partes = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let ultimo = 0;
  let m;
  while ((m = re.exec(linha))) {
    if (m.index > ultimo) partes.push({ texto: linha.slice(ultimo, m.index) });
    if (m[1] != null) {
      // Código dentro do negrito: "**`denyAll`**"
      for (const p of trechos(m[1])) partes.push({ ...p, negrito: true });
    } else {
      partes.push({ texto: m[2], codigo: true });
    }
    ultimo = re.lastIndex;
  }
  if (ultimo < linha.length) partes.push({ texto: linha.slice(ultimo) });
  return partes;
}

export function blocosMarkdown(texto) {
  const blocos = [];
  let paragrafo = [];
  const fecharParagrafo = () => {
    if (paragrafo.length) blocos.push({ tipo: "paragrafo", partes: trechos(paragrafo.join(" ")) });
    paragrafo = [];
  };
  for (const bruta of String(texto ?? "").replace(/\r\n/g, "\n").split("\n")) {
    const linha = bruta.trimEnd();
    const titulo = /^(#{1,3})\s+(.*)$/.exec(linha);
    const item = /^(\s*)[-*]\s+(.*)$/.exec(linha);
    if (!linha.trim()) {
      fecharParagrafo();
    } else if (titulo) {
      fecharParagrafo();
      blocos.push({ tipo: "titulo", nivel: titulo[1].length, partes: trechos(titulo[2]) });
    } else if (item) {
      fecharParagrafo();
      blocos.push({ tipo: "item", nivel: item[1].length >= 2 ? 2 : 1, partes: trechos(item[2]) });
    } else if (blocos.at(-1)?.tipo === "item" && /^\s+\S/.test(linha) && !paragrafo.length) {
      // continuação de um item quebrado em mais de uma linha
      blocos.at(-1).partes.push(...trechos(" " + linha.trim()));
    } else {
      paragrafo.push(linha.trim());
    }
  }
  fecharParagrafo();
  return blocos;
}
