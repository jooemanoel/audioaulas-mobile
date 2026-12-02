import assert from "node:assert/strict";
import { test } from "node:test";
import { aplicarRecebido, mesclar, paraEnvio, temPendencias } from "../src/nucleo/sincronia.js";

const local = {
  aulas: {
    a: { modo: "audio", posicao: 120, total: 900, atualizadoEm: 1000 },
    b: { concluida: true, posicao: 0, atualizadoEm: 3000 },
    c: { modo: "voz", paragrafo: 4, paragrafos: 40 }, // sem data (versão antiga): não vai
  },
  ultima: "a",
  velocidade: 1.5,
  geralEm: 2000,
};

test("paraEnvio manda só o que mudou depois do último envio", () => {
  const tudo = paraEnvio(local, 0);
  assert.deepEqual(Object.keys(tudo.aulas).sort(), ["a", "b"]);
  assert.deepEqual(tudo.geral, { atualizadoEm: 2000, velocidade: 1.5, ultima: "a" });
  const depois = paraEnvio(local, 2500);
  assert.deepEqual(Object.keys(depois.aulas), ["b"]);
  assert.equal(depois.geral, null);
  assert.equal(temPendencias(local, 3000), false);
  assert.equal(temPendencias(local, 2999), true);
});

test("aplicarRecebido fica com o mais recente de cada aula e do geral", () => {
  const recebido = {
    aulas: {
      a: { modo: "audio", posicao: 500, total: 900, atualizadoEm: 5000 }, // outro aparelho, mais novo
      b: { posicao: 30, atualizadoEm: 100 }, // mais antigo: fica o local
      d: { concluida: true, atualizadoEm: 4000 }, // aula que só o outro aparelho ouviu
    },
    geral: { ultima: "d", velocidade: 2, atualizadoEm: 4000 },
  };
  const r = aplicarRecebido(local, recebido);
  assert.equal(r.aulas.a.posicao, 500);
  assert.equal(r.aulas.b.concluida, true);
  assert.equal(r.aulas.d.concluida, true);
  assert.equal(r.aulas.c.paragrafo, 4);
  assert.equal(r.ultima, "d");
  assert.equal(r.velocidade, 2);
  assert.equal(r.geralEm, 4000);
});

test("aplicarRecebido sem novidade devolve o mesmo objeto (não regrava)", () => {
  assert.equal(aplicarRecebido(local, { aulas: { a: local.aulas.a }, geral: null }), local);
});

test("mesclar não perde aulas de nenhum lado", () => {
  const r = mesclar({ aulas: { x: { atualizadoEm: 1 } }, geral: null }, { aulas: { y: { atualizadoEm: 2 } }, geral: null });
  assert.deepEqual(Object.keys(r.aulas).sort(), ["x", "y"]);
});

test("o concurso escolhido vai e volta no bloco geral", () => {
  const comConcurso = { aulas: {}, ultima: "cgu-2026/1.1.1", concurso: "cgu-2026", velocidade: 1, geralEm: 10 };
  assert.deepEqual(paraEnvio(comConcurso, 0).geral, { atualizadoEm: 10, velocidade: 1, ultima: "cgu-2026/1.1.1", concurso: "cgu-2026" });
  const r = aplicarRecebido(comConcurso, { aulas: {}, geral: { concurso: "ms-pss-2026-analista", velocidade: 1, atualizadoEm: 20 } });
  assert.equal(r.concurso, "ms-pss-2026-analista");
  assert.equal(r.ultima, "cgu-2026/1.1.1", "sem ultima no recebido, fica a local");
});
