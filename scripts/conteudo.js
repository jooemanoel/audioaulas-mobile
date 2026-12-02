// Copia do repositório aulas-conteudo os arquivos que vão junto com o app, para ele abrir
// sem internet na primeira vez: a lista de concursos, o catálogo do concurso principal e a
// tabela de ids antigos (migração do progresso da versão 1.2).
//
// Uso: npm run conteudo [-- <pasta do aulas-conteudo>]   (padrão: ../aulas-conteudo)
// Rode antes de gerar um APK novo. Aulas novas não exigem APK: o app baixa o catálogo ao abrir.
const { copyFileSync, existsSync } = require("node:fs");
const { join, resolve } = require("node:path");

const CONCURSO_EMBUTIDO = "cgu-2026";
const origem = resolve(process.argv[2] ?? join(__dirname, "../../aulas-conteudo"));
const destino = join(__dirname, "../src");

const copias = [
  ["concursos.json", "concursos.json"],
  [`concursos/${CONCURSO_EMBUTIDO}/catalogo.json`, "catalogo.json"],
  [`concursos/${CONCURSO_EMBUTIDO}/ids-antigos.json`, "ids-antigos.json"],
];
for (const [de, para] of copias) {
  const arquivo = join(origem, de);
  if (!existsSync(arquivo)) throw new Error(`Não encontrei ${arquivo}`);
  copyFileSync(arquivo, join(destino, para));
  console.log(`${de} → src/${para}`);
}
