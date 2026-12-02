import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";
import { blocosMarkdown, trechos } from "../src/nucleo/markdown.js";

test("trechos separa negrito e código", () => {
  assert.deepEqual(trechos("a **b** `c`"), [{ texto: "a " }, { texto: "b", negrito: true }, { texto: " " }, { texto: "c", codigo: true }]);
  assert.deepEqual(trechos("**`denyAll`**"), [{ texto: "denyAll", codigo: true, negrito: true }]);
  assert.deepEqual(trechos("sem marcas"), [{ texto: "sem marcas" }]);
});

test("blocosMarkdown reconhece títulos, itens e parágrafos", () => {
  const b = blocosMarkdown("# Título\n\n## Bloco\n\nUm parágrafo\nem duas linhas.\n\n- item **forte**\n  - subitem\n");
  assert.deepEqual(
    b.map((x) => [x.tipo, x.nivel ?? null]),
    [["titulo", 1], ["titulo", 2], ["paragrafo", null], ["item", 1], ["item", 2]],
  );
  assert.equal(b[2].partes[0].texto, "Um parágrafo em duas linhas.");
  assert.deepEqual(b[3].partes[1], { texto: "forte", negrito: true });
});

test("o resumo piloto não sobra marcação sem interpretar", () => {
  const arquivo = new URL("../../aulas-conteudo/concursos/cgu-2026/aulas/3.2.2/resumo.md", import.meta.url);
  if (!existsSync(arquivo)) return;
  const blocos = blocosMarkdown(readFileSync(arquivo, "utf8"));
  const soltos = blocos.flatMap((b) => b.partes).filter((p) => /\*\*|`/.test(p.texto));
  assert.deepEqual(soltos, []);
  assert.ok(blocos.filter((b) => b.tipo === "titulo").length >= 2);
});

test("trechos reconhece itálico sem confundir com multiplicação", () => {
  assert.deepEqual(trechos("a palavra *casa* é"), [{ texto: "a palavra " }, { texto: "casa", italico: true }, { texto: " é" }]);
  assert.deepEqual(trechos("2 * 3 * 4"), [{ texto: "2 * 3 * 4" }]);
  assert.deepEqual(trechos("**a *b* c**"), [{ texto: "a ", negrito: true }, { texto: "b", italico: true, negrito: true }, { texto: " c", negrito: true }]);
});

test("blocosMarkdown reconhece lista numerada, citação e separador", () => {
  const b = blocosMarkdown("1. primeiro\n2) segundo\n\n> linha um\n> continua\n>\n> outro parágrafo\n\n---\n\ntexto");
  assert.deepEqual(
    b.map((x) => [x.tipo, x.numero ?? null]),
    [["item", "1"], ["item", "2"], ["citacao", null], ["citacao", null], ["separador", null], ["paragrafo", null]],
  );
  assert.equal(b[2].partes[0].texto, "linha um continua");
  assert.equal(b[3].partes[0].texto, "outro parágrafo");
});

test("item com '*' no início e itálico no começo do parágrafo", () => {
  const b = blocosMarkdown("* item\n\n*Itálico* no início.");
  assert.deepEqual(b.map((x) => x.tipo), ["item", "paragrafo"]);
  assert.deepEqual(b[1].partes[0], { texto: "Itálico", italico: true });
});

test("trechos reconhece link e escapes", () => {
  assert.deepEqual(trechos("ver [edital](https://exemplo.gov.br/a.pdf) já"), [
    { texto: "ver " },
    { texto: "edital", link: "https://exemplo.gov.br/a.pdf" },
    { texto: " já" },
  ]);
  assert.deepEqual(trechos("v\[meio\] e a \| b"), [{ texto: "v[meio] e a | b" }]);
  assert.deepEqual(trechos("[não é link](sem-protocolo)"), [{ texto: "[não é link](sem-protocolo)" }]);
});

test("blocosMarkdown reconhece tabela, com barra dentro de código", () => {
  const b = blocosMarkdown("Antes\n| Tipo | Uso |\n| --- | :---: |\n| `a|b` | **x** |\n|  | v\[i\] |\nDepois");
  assert.deepEqual(b.map((x) => x.tipo), ["paragrafo", "tabela", "paragrafo"]);
  assert.deepEqual(b[1].cabecalho, [[{ texto: "Tipo" }], [{ texto: "Uso" }]]);
  assert.deepEqual(b[1].linhas[0], [[{ texto: "a|b", codigo: true }], [{ texto: "x", negrito: true }]]);
  assert.deepEqual(b[1].linhas[1], [[], [{ texto: "v[i]" }]]);
});

test("linhas com barra sem separador não viram tabela", () => {
  const b = blocosMarkdown("| só uma linha |");
  assert.deepEqual(b.map((x) => x.tipo), ["paragrafo"]);
});

test("blocosMarkdown preserva bloco de código com recuo e sem interpretar marcas", () => {
  const b = blocosMarkdown("Texto\n\n```java\nif (a) {\n    b(**x**);\n}\n```\n\n- item\n\n```\nsem linguagem\n```");
  assert.deepEqual(b.map((x) => x.tipo), ["paragrafo", "codigo", "item", "codigo"]);
  assert.equal(b[1].linguagem, "java");
  assert.equal(b[1].texto, "if (a) {\n    b(**x**);\n}");
  assert.equal(b[3].linguagem, "");
  assert.equal(b[3].texto, "sem linguagem");
});

test("as aulas em texto formatado não deixam marcação sem interpretar", () => {
  const base = new URL("../../aulas-conteudo/concursos/", import.meta.url);
  for (const caminho of ["cgu-2026/aulas/3.1.1/aula.md", "cgu-2026/aulas/3.1.2/aula.md", "cgu-2026/aulas/3.1.3/aula.md", "ms-pss-2026-analista/aulas/1.1.1/aula.md"]) {
    const arquivo = new URL(caminho, base);
    if (!existsSync(arquivo)) continue;
    const blocos = blocosMarkdown(readFileSync(arquivo, "utf8"));
    const partes = blocos.flatMap((b) => (b.tipo === "tabela" ? [...b.cabecalho, ...b.linhas.flat()].flat() : b.partes ?? []));
    const soltos = partes.filter((p) => !p.codigo && /\*\*|`|\]\(|^\||<\/?[a-z]+>/.test(p.texto)).map((p) => p.texto);
    assert.deepEqual(soltos, [], caminho);
  }
});
