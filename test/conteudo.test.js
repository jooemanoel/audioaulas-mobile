import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogoValido, migrarProgresso, nomeTexto, prepararCatalogo, soTexto, urlArquivo, urlCatalogo } from "../src/nucleo/conteudo.js";

const publicado = {
  concurso: "cgu-2026",
  versao: "2026-12-02T00:00:00.000Z",
  audios: "https://github.com/jooemanoel/aulas-conteudo/releases/download/aulas-cgu-2026/",
  grupos: { 1: "Básicos", "1.4": "Administração" },
  aulas: [
    {
      id: "1.4.1-p2", item: "1.4.1", parte: 2, titulo: "Organização", modulo: "1", secao: "1.4",
      roteiro: "aulas/1.4.1-p2/roteiro.txt", roteiroHash: "aaa111",
      resumo: "aulas/1.4.1-p2/resumo.md", resumoHash: "bbb222",
      mp3: "1.4.1-p2.mp3", mp3Bytes: 10, mp3Hash: "ccc333",
    },
    { id: "1.4.2", item: "1.4.2", parte: null, titulo: "Sem áudio", modulo: "1", secao: "1.4", roteiro: "aulas/1.4.2/roteiro.txt", roteiroHash: "d", resumo: null, resumoHash: null, mp3: null, mp3Bytes: 0, mp3Hash: null },
  ],
};

test("prepararCatalogo põe o concurso no id e monta os endereços", () => {
  const [a, b] = prepararCatalogo(publicado).aulas;
  assert.equal(a.id, "cgu-2026/1.4.1-p2");
  assert.equal(a.idLocal, "1.4.1-p2");
  assert.equal(a.concurso, "cgu-2026");
  assert.equal(a.urlMp3, "https://github.com/jooemanoel/aulas-conteudo/releases/download/aulas-cgu-2026/1.4.1-p2.mp3");
  assert.equal(a.urlRoteiro, "https://jooemanoel.github.io/aulas-conteudo/concursos/cgu-2026/aulas/1.4.1-p2/roteiro.txt?v=aaa111");
  assert.equal(a.urlResumo, "https://jooemanoel.github.io/aulas-conteudo/concursos/cgu-2026/aulas/1.4.1-p2/resumo.md?v=bbb222");
  assert.equal(b.urlMp3, null);
  assert.equal(b.urlResumo, null);
  assert.equal(urlCatalogo("cgu-2026"), "https://jooemanoel.github.io/aulas-conteudo/concursos/cgu-2026/catalogo.json");
});

test("catalogoValido", () => {
  assert.equal(catalogoValido(publicado), true);
  assert.equal(catalogoValido({ aulas: [] }), false);
  assert.equal(catalogoValido(null), false);
});

test("nomeTexto muda com o hash", () => {
  const [a] = prepararCatalogo(publicado).aulas;
  assert.equal(nomeTexto(a, "roteiro"), "1.4.1-p2.roteiro.aaa111.txt");
  assert.equal(nomeTexto(a, "resumo"), "1.4.1-p2.resumo.bbb222.md");
});

const ANTIGOS = { "aula_1.1.1_estado_roteiro_audio": "1.1.1", "aula_1.4.1_org_parte2_roteiro_audio": "1.4.1-p2" };

test("migrarProgresso converte o progresso da 1.2", () => {
  const antigo = {
    aulas: { "aula_1.1.1_estado_roteiro_audio": { posicao: 5, atualizadoEm: 1 }, aula_x_sumiu: { atualizadoEm: 2 } },
    ultima: "aula_1.4.1_org_parte2_roteiro_audio",
    velocidade: 1.5,
    geralEm: 3,
  };
  const r = migrarProgresso(antigo, ANTIGOS);
  assert.deepEqual(r.aulas, { "cgu-2026/1.1.1": { posicao: 5, atualizadoEm: 1 } });
  assert.equal(r.ultima, "cgu-2026/1.4.1-p2");
  assert.equal(r.concurso, "cgu-2026");
  assert.equal(r.velocidade, 1.5);
  assert.equal(r.geralEm, 3);
});

test("migrarProgresso não mexe no que já está no formato novo", () => {
  const novo = { aulas: { "cgu-2026/1.1.1": { atualizadoEm: 1 } }, ultima: "cgu-2026/1.1.1", concurso: "cgu-2026" };
  assert.equal(migrarProgresso(novo, ANTIGOS), novo);
  const vazio = { aulas: {}, ultima: null, velocidade: 1 };
  assert.equal(migrarProgresso(vazio, ANTIGOS), vazio);
});

test("aula em texto formatado, sem áudio, que agrupa itens", () => {
  const c = prepararCatalogo({
    ...publicado,
    aulas: [{ id: "1.1.1", item: "1.1.1", itens: ["1.1.1", "1.1.2", "1.1.14"], parte: null, titulo: "Leitura", modulo: "1", secao: "1.1", texto: "aulas/1.1.1/aula.md", textoHash: "eee555", roteiro: null, roteiroHash: null, resumo: null, mp3: null, mp3Bytes: 0 }],
  });
  const [a] = c.aulas;
  assert.equal(a.urlTexto, "https://jooemanoel.github.io/aulas-conteudo/concursos/cgu-2026/aulas/1.1.1/aula.md?v=eee555");
  assert.equal(a.urlRoteiro, null);
  assert.equal(soTexto(a), true);
  assert.equal(urlArquivo(a, "texto"), a.urlTexto);
  assert.equal(nomeTexto(a, "texto"), "1.1.1.texto.eee555.md");
  assert.equal(soTexto(prepararCatalogo(publicado).aulas[0]), false);
  assert.deepEqual(prepararCatalogo(publicado).aulas[0].itens, ["1.4.1"], "catálogo antigo, sem itens");
});
