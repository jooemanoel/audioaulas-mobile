// Mescla do progresso local com o da aulas-api. JS puro, testado em test/sincronia.test.js.
// mesclar() e trazNovidade() são iguais aos de aulas-api/src/progresso.js.
//
// No aparelho o progresso é { aulas, ultima, concurso, velocidade, geralEm }; na API, { aulas, geral }.
// Os ids das aulas levam o concurso ("cgu-2026/1.4.1-p2").
// Cada aula e o "geral" (última aula, concurso escolhido e velocidade) guardam a data da
// última mudança, e a mescla fica com a versão mais recente de cada um.

const maisNova = (a, b) => (!a ? b : !b ? a : (b.atualizadoEm ?? 0) > (a.atualizadoEm ?? 0) ? b : a);

/** Junta dois progressos ({ aulas, geral }) ficando, em cada aula e no "geral", com o mais recente. */
export function mesclar(a, b) {
  const aulas = { ...(a?.aulas ?? {}) };
  for (const [id, p] of Object.entries(b?.aulas ?? {})) aulas[id] = maisNova(aulas[id], p);
  return { aulas, geral: maisNova(a?.geral ?? null, b?.geral ?? null) };
}

/** true se b traz alguma coisa mais nova que a. */
export function trazNovidade(a, b) {
  if (b?.geral && (b.geral.atualizadoEm ?? 0) > (a?.geral?.atualizadoEm ?? 0)) return true;
  return Object.entries(b?.aulas ?? {}).some(([id, p]) => (p.atualizadoEm ?? 0) > (a?.aulas?.[id]?.atualizadoEm ?? 0));
}

const CAMPOS_AULA = ["posicao", "total", "concluida", "paragrafo", "paragrafos", "modo", "atualizadoEm"];

function limparAula(p) {
  const limpa = {};
  for (const c of CAMPOS_AULA) if (p[c] != null) limpa[c] = p[c];
  return limpa;
}

/**
 * O que enviar à API: as aulas e o "geral" que mudaram depois de `desde` (ms).
 * Com desde = 0 (primeiro envio da conta neste aparelho), vai tudo.
 */
export function paraEnvio(progresso, desde = 0) {
  const aulas = {};
  for (const [id, p] of Object.entries(progresso.aulas ?? {})) {
    if (p?.atualizadoEm > desde) aulas[id] = limparAula(p);
  }
  const geralEm = progresso.geralEm ?? 0;
  const geral =
    geralEm > desde
      ? {
          atualizadoEm: geralEm,
          velocidade: progresso.velocidade ?? 1,
          ...(progresso.ultima ? { ultima: progresso.ultima } : {}),
          ...(progresso.concurso ? { concurso: progresso.concurso } : {}),
        }
      : null;
  return { aulas, geral };
}

/** Há mudanças locais que ainda não foram enviadas? */
export function temPendencias(progresso, desde = 0) {
  const { aulas, geral } = paraEnvio(progresso, desde);
  return geral != null || Object.keys(aulas).length > 0;
}

/** Aplica no progresso local o que veio da API (fica o mais recente de cada aula). */
export function aplicarRecebido(progresso, recebido) {
  const local = {
    aulas: progresso.aulas ?? {},
    geral: progresso.geralEm
      ? { atualizadoEm: progresso.geralEm, ultima: progresso.ultima, concurso: progresso.concurso, velocidade: progresso.velocidade }
      : null,
  };
  if (!trazNovidade(local, recebido)) return progresso;
  const { aulas, geral } = mesclar(local, recebido);
  const novo = { ...progresso, aulas };
  if (geral && geral !== local.geral) {
    novo.geralEm = geral.atualizadoEm;
    if (geral.ultima) novo.ultima = geral.ultima;
    if (geral.velocidade) novo.velocidade = geral.velocidade;
    if (geral.concurso) novo.concurso = geral.concurso;
  }
  return novo;
}
