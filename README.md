# Aulas (mobile)

App Android/iOS (React Native + Expo SDK 58) para estudar as **aulas do concurso da CGU**, hoje em áudio e texto.
Até a versão 1.0.2 se chamava Audioaulas (`com.jooemanoel.audioaulas`); a partir da 1.1.0 o pacote é `com.jooemanoel.aulas` e instala como app novo.
O APK é leve: os áudios ficam na release [`audioaulas`](https://github.com/jooemanoel/estudos/releases/tag/audioaulas) do repositório **estudos** e o app baixa cada aula quando você pedir, para ouvir **offline**.

- Player com tela de bloqueio, áudio em segundo plano, ±15/30 s, barra de posição e velocidade de 0,8x a 2x.
- Continua de onde parou em cada aula; marca aulas concluídas.
- Mostra o texto da aula junto com o áudio.
- Aulas sem MP3 (ou ainda não baixadas) podem ser ouvidas com a **voz do aparelho**, parágrafo a parágrafo, com o trecho lido destacado.
- **Conta opcional** (a mesma do Listas, do Fatura e do Questões): com login, o progresso é sincronizado pela [aulas-api](https://github.com/jooemanoel/aulas-api) e continua em outro aparelho. Sem conta ou sem internet, tudo funciona com o progresso no aparelho.
- Aulas novas aparecem sozinhas: o app busca o `catalogo.json` da release ao abrir, sem precisar de APK novo.

## Como funciona

```mermaid
flowchart LR
  subgraph PC[No computador]
    A[estudos/aulas<br/>TXT + MP3] --> C[npm run publicar-aulas]
    T[estudos/conteudo.md<br/>títulos] --> C
  end
  C -->|gh release upload| R[(Release audioaulas<br/>em jooemanoel/estudos)]
  subgraph Cel[No celular]
    R -->|catalogo.json ao abrir| L[Lista de aulas]
    R -->|MP3 sob demanda| P[Player expo-audio]
    R -->|TXT| V[Texto / voz do aparelho expo-speech]
  end
```

## Publicar aulas novas

1. Coloque o TXT (e o MP3, se houver) em `estudos/aulas`, no padrão `aula_<item>_<nome>[_parteN][_roteiro_audio].txt` e `.mp3` com o mesmo nome.
2. Rode:

   ```
   npm run publicar-aulas
   ```

   O script gera o catálogo (títulos tirados do `conteudo.md`), cria a release se não existir e envia **só** os arquivos novos ou que mudaram de tamanho. O `catalogo.json` vai por último.
3. No app, a aula aparece ao abrir (ou em **Atualizar lista**).

Para só regenerar o catálogo embutido no app (`src/catalogo.json`), sem enviar nada: `npm run catalogo`.

## Versão nova do app

Ao abrir e ao voltar para o app (no máximo uma vez por hora), o app consulta a release marcada como
*Latest* neste repositório. Se a versão dela for maior que a do `app.json`, aparece no topo da lista um
cartão com o botão **Atualizar agora**: o app baixa o APK sozinho (sem passar pelo navegador, cujo
download às vezes trava em 100%) e abre o instalador do Android. Na primeira vez, o Android pede para
permitir que o Aulas instale apps (permissão `REQUEST_INSTALL_PACKAGES`). Se o download falhar,
o botão abre o APK no navegador.

Por isso, cada versão nova precisa ser publicada como release com a tag `vX.Y.Z` igual ao `version`
do [app.json](app.json), com o `.apk` anexado (aumente também o `android.versionCode`).

## Progresso sincronizado

O progresso fica sempre no aparelho (`progresso.json`), e o app funciona offline. Com login na
[contas-api](https://github.com/jooemanoel/contas-api), as mudanças vão para a aulas-api (`POST /progresso`)
ao abrir o app, ao entrar na conta, ao sair do app e, com ele aberto, no máximo uma vez por minuto.
Cada aula guarda a data da última mudança, e a mescla fica com a mais recente (`src/nucleo/sincronia.js`).
Ao entrar, o progresso feito sem conta neste aparelho vai para a conta; sair não apaga nada.
Sem internet, a barra mostra **Offline** e o envio fica para depois.

## Estrutura

```
App.js                       lista ↔ aula, mini player, atualização do catálogo
src/estado/useReprodutor.js  player do MP3 (expo-audio) e leitura em voz (expo-speech); salva a posição
src/estado/useDownloads.js   fila de downloads com progresso e cancelamento
src/estado/useProgresso.js   progresso por aula, última aula e velocidade (progresso.json)
src/estado/useSincronia.js   envio e recebimento do progresso (aulas-api), com login
src/estado/sessao.js         sessão da conta única (sessao.json)
src/servicos/api.js          contas-api (entrar, criar conta, renovar) e aulas-api
src/nucleo/sincronia.js      mescla do progresso local com o do servidor, testada em test/
src/telas/Login.js           entrar ou criar conta (opcional)
src/servicos/armazenamento.js URLs da release, arquivos no aparelho, catálogo e textos
src/nucleo/formatos.js       funções puras (tempo, MB, parágrafos, agrupamento), testadas em test/
src/telas/Lista.js           aulas por seção do edital, downloads, "Continuar"
src/telas/Aula.js            player, velocidade, texto, concluída, excluir áudio
scripts/catalogo.js          gera src/catalogo.json a partir de estudos/aulas
scripts/publicar-aulas.js    envia as aulas para a release audioaulas
```

## Desenvolvimento

```
npm install
npm test          # testes das funções puras e do gerador de catálogo
npm run lint
npm run apk:local # APK de release em android/app/build/outputs/apk/release
```

O build local usa o plugin `plugins/cmake-recente.js` (CMake 3.31.6) por causa do limite de 260 caracteres nos caminhos do Windows.

## Limitações

- A leitura com a voz do aparelho depende do motor de voz instalado (Google, Samsung...) e é controlada pelo app: a tela fica ligada enquanto lê. Para ouvir com a tela apagada, use o MP3.
- Os áudios baixados ficam na pasta interna do app: desinstalar o app apaga os áudios e, sem conta, o progresso.
