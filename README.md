# Orçamento de Jardinagem

Calculadora de orçamento para o **Cristiano Jardinagens**: mede o terreno em m², escolhe os serviços e gera a mensagem pronta para mandar no WhatsApp. Funciona no celular, sem internet (PWA), e guarda o histórico de orçamentos no aparelho.

## Como a tela é organizada

> O código do app fica em `frontend/`; os caminhos `src/` e `icons/` citados neste arquivo são relativos a ela.

- **Tela inicial**: ao abrir, aparece uma tela verde com um quadro no meio do lado esquerdo (centralizado no celular) e o botão **Entrar**, que mostra quem vai usar: **Cristiano** ou **Visitante**. _Cristiano_ usa a conta dele no Firebase Authentication (provedor _E-mail/senha_, `src/infra/firebase.js`): o e-mail e a senha são pedidos só na primeira vez em cada aparelho. Não há cadastro na tela: os usuários são criados no console da Firebase (Authentication → Users → Add user). Orçamentos, preços, telefone e Pix dele são sincronizados com o Cloud Firestore; cada conta só acessa os próprios dados (`backend/firestore.rules`). _Visitante_ usa o app sem conta, com dados separados que ficam só no aparelho. A escolha fica salva até tocar em **Sair**. A primeira conta que entra no aparelho herda o que já estava salvo nele. Para publicar as regras junto com o site: `firebase deploy --only hosting,firestore:rules`.

- **Aba Orçamento**, em 5 passos (um por tela): **1 Terreno** → **2 Serviço** → **3 Plantas** → **4 Extras** → **5 Enviar**. A barra de passos no topo é clicável, e o rodapé mostra sempre a área, o total e o botão _Próximo_. No passo Enviar ficam o nome do cliente, o resumo e os botões de enviar o PDF, copiar o texto e salvar. O PDF (conteúdo em `src/domain/documento.js`, desenho em `src/ui/pdf.js`) abre o compartilhar do celular; no computador é baixado para anexar.
- **Aba Salvos**: o histórico, com filtros por situação e busca por cliente, bairro ou código. Cada orçamento tem uma situação (**Não enviado → Enviado → Aprovado → Feito → Pago**), um botão para o próximo passo e uma lista para corrigir; tudo com "Desfazer". Copiar ou mandar no WhatsApp marca como Enviado sozinho. _Abrir / reenviar_ leva direto ao passo Enviar. **Preços da época:** todo orçamento guarda os preços que valeram na hora de salvar. Do **Enviado** em diante ele reabre com esses preços (o cliente já viu aquele valor), com um aviso e o botão _Usar os preços de hoje_ no resumo (com "Desfazer"). Enquanto estiver **Não enviado**, reabre com a tabela de hoje e avisa se o valor mudou. Perto do limite de 300 orçamentos, a aba avisa que os mais antigos serão apagados (no aparelho e na nuvem).
- **Lucro (só o Cristiano vê)**: em cada orçamento da aba Salvos, embaixo do valor total, aparecem o **lucro dos serviços** (tudo que foi cobrado de serviço) e o **lucro dos produtos** (venda − compra, vezes a quantidade). O preço de compra de cada produto é preenchido na aba Preços, em **Preços de compra** (o visitante não vê essa seção). Produto sem preço de compra fica fora da conta e o cartão avisa. O valor é guardado na hora de salvar: mudar um preço depois não altera orçamentos já salvos (salvar de novo recalcula). Regras em `src/domain/lucro.js`.
- **Aba Rendimentos**: resumo do mês (orçado com % aprovado, aprovado, recebido e a receber, com setas para trocar de mês), a lista de quem falta pagar (o mais atrasado primeiro, com o botão do próximo passo) e os pagamentos que entraram no mês.
- **Aba Agenda**: compromissos do Cristiano, ligados a um orçamento ou avulsos (ex.: visita para medir o terreno). Cada um tem dia, quantos dias dura e **horário exato** (com duração) ou **período** (manhã 8h–12h, tarde 13h–17h, dia todo). Um orçamento pode ter vários compromissos; no cartão da aba Salvos o botão **Agendar** abre o formulário já com cliente e endereço, e aparece a etiqueta _Agendado dd/mm_ (não existe um status novo). Vistas **Próximos** (por dia, com os atrasados em destaque) e **Mês** (calendário com pontinhos). Cada compromisso tem _Marcar como feito_ (se for o último em aberto de um orçamento aprovado, ele passa para Feito, com Desfazer), _Remarcar_, _Rota_ (Google Maps), _Confirmar no WhatsApp_ (mensagem pronta para o cliente), _Google Agenda_ e _Apagar_. Dois compromissos que se cruzam no mesmo horário geram só um aviso, sem impedir. Regras em `src/domain/agenda.js`, `agenda-datas.js` e `agenda-exportar.js`.
- **Lembretes e Google Agenda**: sem servidor, não existe notificação com o app fechado. Na aba Conta, **Lembretes da agenda** (desligados por padrão) mostram uma notificação com o app aberto (ou ao abrir) no tempo escolhido antes do compromisso; o navegador pede a permissão só quando o interruptor é ligado. Com o app fechado, quem avisa é o alarme do calendário: o botão **Levar para o calendário** gera um arquivo `.ics` (com alarme) e cada compromisso tem um link que abre o Google Agenda já preenchido. Não há sincronização nos dois sentidos com o Google (exigiria login Google e projeto na nuvem).
- **Texto para copiar**: saúda o cliente pelo nome, lista os serviços sem valor, mostra o valor de cada produto, o total e o código no fim. O link ganha um cartão de prévia com o logo (marcações `og:` no `index.html`, com o endereço publicado).
- **Link para o cliente aprovar**: a mensagem do WhatsApp leva um link (`#ver=…`) com o orçamento dentro. O cliente abre, vê o orçamento com o logo e toca em **Aprovar** ou **Tenho uma dúvida**, que abrem o WhatsApp do Cristiano com a mensagem e o código prontos. Sem servidor, quem marca "Aprovado" no app é o Cristiano (o código ajuda a achar). Qualquer pessoa pode montar um link assim, então a aprovação vale pelo WhatsApp. Abrir o link não grava nada no celular do cliente.
- **Copiar chave Pix**: botão no passo Enviar (aparece quando o Pix está preenchido em Preços) e na página do cliente.
- **Voltar do celular**: o botão/gesto de voltar volta uma tela por vez em vez de fechar o app.
- **Catálogo de plantas e materiais** (passo Plantas): gramas, ornamentais, flores, forrações e materiais de acabamento, com busca sem acento e contadores. Grama é por m² (o primeiro + já usa a área medida), plantas por muda e materiais por saco, unidade, m² ou metro (Moréia por balde, limitador de grama e manta bidim por metro). Item sem preço sai "a combinar" e não muda o total. A lista fica em `src/domain/catalogo.js`.
- **Aba Preços**: tabela de preços dos serviços, preços do catálogo (por m², muda, balde, saco ou unidade), valor mínimo e fatores de dificuldade.
- **Aba Conta**: telefone/WhatsApp (para onde vai o "Aprovo" do cliente), chave Pix, o botão **Sair** (volta para a tela inicial; os dados continuam salvos) e, para o Cristiano, **Desconectar a conta deste aparelho** (volta a pedir a senha).

**Animações** (curtas, e desligadas com _reduzir movimento_): círculo que revela o app depois do login, cartões em cascata ao trocar de tela, esmaecer ao trocar de aba, totais que sobem contando e, no computador, cartões que sobem sob o mouse (`src/ui/transicoes.js` e `src/ui/animar-numero.js`).

A aba e o passo atuais ficam salvos, então ao reabrir o app ele volta onde estava.

## Logo e cores

**Logo "C canteiro":** o C de Cristiano desenhado como um terreno quadrado (o m² que o app mede), com uma folha nascendo no canto.

| Arquivo                                    | Uso                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `icons/logo.svg`                           | Ícone com fundo Verde Mata (favicon SVG, tela de login)                                                            |
| `icons/simbolo-claro.svg`                  | Símbolo sem fundo, para fundos escuros                                                                             |
| `icons/simbolo-verde.svg`                  | Símbolo em uma cor (Verde Mata), para fundos claros e impressão                                                    |
| `icons/icon-192.png`, `icons/icon-512.png` | Ícones do app instalado (quadrado cheio; o símbolo fica na zona segura, então serve para ícone redondo do Android) |
| `icons/apple-touch-icon.png`               | Ícone na tela de início do iPhone                                                                                  |
| `icons/favicon.ico`                        | Favicon para navegadores antigos (16, 32 e 48 px)                                                                  |

**Paleta "Gramado Cortado" (60 / 30 / 10):**

| Cor         | Hex       | Onde                                                                                                             |
| ----------- | --------- | ---------------------------------------------------------------------------------------------------------------- |
| Névoa Verde | `#F2F5EC` | 60%: fundo das telas                                                                                             |
| Verde Mata  | `#1F4D2B` | 30%: topo, login, títulos, totais, botões secundários                                                            |
| Verde Broto | `#A8D14F` | 10%: só nas ações principais (Próximo, Entrar, WhatsApp) e no passo atual, **sempre com texto escuro `#1B2A10`** |

Regras de uso do logo: não esticar, não girar, não trocar as cores fora da paleta e deixar em volta um espaço livre de pelo menos a largura da folha. Tamanho mínimo: 16 px (favicon).

## Rodando

Precisa do **Node 22+**. O app em si não tem dependências; as de desenvolvimento são só ferramentas de qualidade.

```bash
npm install                        # ESLint, Prettier, TypeScript, Playwright
npx playwright install chromium    # só na primeira vez (testes de ponta a ponta)
npm start                          # abre em http://localhost:5173
```

| Comando                  | O que faz                                             |
| ------------------------ | ----------------------------------------------------- |
| `npm test`               | Testes unitários (`node:test`)                        |
| `npm run test:e2e`       | Testes de ponta a ponta no Chromium (Playwright)      |
| `npm run test:regras`    | Regras do Firestore no emulador (precisa do Java)     |
| `npm run lint`           | ESLint (falha com qualquer aviso)                     |
| `npm run format`         | Formata tudo com o Prettier                           |
| `npm run typecheck`      | Checagem de tipos pelo TypeScript, a partir do JSDoc  |
| `npm run verificar`      | **Tudo acima de uma vez** (rode antes de cada commit) |
| `npm run test:cobertura` | Testes unitários com relatório de cobertura           |
| `npm run site`           | Gera a pasta `_site/` como ela vai pro Firebase       |

> Abrir o `index.html` direto pelo explorador de arquivos **não funciona**: os módulos JavaScript (`import`) precisam de um servidor. Use `npm start`.

## Estrutura

O app roda inteiro no navegador (`frontend/`). Não há servidor próprio: login e banco são da Firebase, e a única
parte que vale do lado do servidor são as regras de segurança do banco (`backend/`).

```
├── frontend/                   O app (é o que vai para o ar)
│   ├── index.html              Só a estrutura da tela (sem regras, sem estilos inline grandes)
│   ├── css/estilos.css         Visual
│   ├── src/
│   │   ├── inicio.js           Entrada: link do cliente (#ver=) abre só a página do cliente; senão carrega o main.js
│   │   ├── main.js             Liga a tela às regras: eventos → atualiza estado → redesenha
│   │   ├── domain/             Regras de negócio puras (não conhecem tela nem navegador)
│   │   ├── app/                Estado (estado.js), formulário, navegação, envio e sincronização
│   │   ├── infra/              localStorage, Firebase, rota do mapa e service worker
│   │   ├── shared/             Números e formatação (moeda, data, plural)
│   │   └── ui/                 Telas: HTML/SVG, mapa, PDF, avisos e navegação
│   ├── sw.js                   Service worker (offline); a lista de arquivos é preenchida na publicação
│   ├── manifest.webmanifest    Dados para instalar como app
│   ├── icons/                  Ícones do app
│   ├── img/                    Fotos do catálogo (créditos em src/ui/fotos-do-catalogo.js) e do login
│   ├── tests/                  Testes unitários (node:test)
│   └── e2e/                    Testes de ponta a ponta (node:test + Playwright), por assunto; apoio.js tem o que é comum
├── backend/
│   ├── firestore.rules         Regras de segurança do banco
│   └── tests/                  Testes das regras, no emulador do Firestore
├── scripts/
│   ├── servidor.js             Servidor local (npm start e testes e2e); manda os mesmos cabeçalhos do Hosting
│   ├── arquivos-do-app.js      Lista os arquivos do app (o que fica offline e o que é publicado)
│   └── gerar-site.js           Monta o _site/ para publicar, com versão nova do cache
├── firebase.json               Publicação do site, cabeçalhos de segurança (CSP) e regras
├── eslint.config.js            Regras de lint (bugs prováveis + código limpo)
├── jsconfig.json               Checagem de tipos do TypeScript sobre o JavaScript
└── .github/                    ci.yml (verificação e publicação automáticas) e dependabot.yml (atualização de dependências)
```

> Daqui para baixo, caminhos como `src/`, `sw.js`, `tests/` e `icons/` são relativos a `frontend/`.

### Regras da arquitetura

1. **`domain/` não importa nada de `ui/`, `app/`, `infra/` nem usa `document`/`window`.** É onde moram as regras, e é o que mais tem teste.
2. **`ui/componentes.js` e `ui/desenho-terreno.js` só devolvem texto** (HTML/SVG). Quem coloca na tela é o `main.js`. Por isso dá pra testá-los no Node.
3. **Estado imutável:** as funções de `app/pedido.js` devolvem um pedido novo em vez de alterar o atual. Isso é o que torna o "Desfazer" simples.
4. **Todo texto digitado pelo usuário passa por `escaparHtml`** antes de virar HTML (há testes de segurança pra isso).
5. **`main.js` não calcula nada.** Se você está escrevendo uma conta lá, ela pertence ao `domain/`. O que muda durante o uso (preços, histórico, pedido e resultado) fica no objeto de `app/estado.js`, que o `main.js` lê e troca.

## Regras de cálculo

| Situação                                                                                 | Como calcula                                                          |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Serviço por m² (corte, roçada e plantio de grama)                                        | área total × preço × fator de dificuldade                             |
| Serviço por m² sem área medida                                                           | "a combinar" (valor 0)                                                |
| Serviço por metro linear (aplicação do limitador e da manta bidim)                       | metros digitados × preço (sem fator)                                  |
| Serviço por planta (podas, plantio de plantas)                                           | quantidade × preço (sem fator)                                        |
| Deslocamento, descarte e frete dos produtos                                              | somados no final                                                      |
| Total abaixo do mínimo (com algum serviço de preço 0 ou com valor, ou produto com valor) | cobra o valor mínimo (e avisa na tela)                                |
| Só serviços "a combinar" por falta de medida, ou nenhum serviço/produto com valor        | total R$ 0 (não cobra o mínimo)                                       |
| Orçamento reaberto depois de **Enviado**                                                 | usa os preços guardados ao salvar (tabela da época), não a de hoje    |
| Orçamento reaberto ainda **Não enviado**                                                 | usa a tabela de hoje e avisa se o valor mudou                         |
| Lucro dos serviços (só aparece para o Cristiano em Salvos)                               | soma dos serviços; fora: deslocamento, descarte, frete e valor mínimo |
| Lucro dos produtos (idem)                                                                | quantidade × (venda − compra); sem preço de compra fica fora e avisa  |

Fatores padrão: normal ×1, mato alto ×1,3, difícil ×1,6. Todos os preços padrão são **de exemplo**: o usuário ajusta pela tela e fica salvo no aparelho.

## Como fazer mudanças comuns

**Adicionar um serviço:** inclua em `CONFIG_PADRAO.servicos` (`src/domain/precos.js`), com `id` único e `unidade` (`UNIDADES.METRO_QUADRADO` ou `UNIDADES.PLANTA`). Quem já usa o app recebe o serviço novo automaticamente (`mesclarComPadrao`).

**Adicionar uma unidade nova** (o metro linear do limitador é o exemplo: `UNIDADES.METRO_LINEAR`): adicione em `UNIDADES`, trate em `calcularItemDeServico` (`orcamento.js`) e ajuste o texto do campo de quantidade em `renderizarServicos` (`componentes.js`).

**Campos de número:** use `type="text" inputmode="decimal"`, nunca `type="number"`: no Chrome o `type="number"` apaga a vírgula ("12,5" vira 125). A conversão fica em `paraNumeroPositivo` (`src/shared/numeros.js`), e para mostrar um número num campo use `numeroParaCampo`.

**Adicionar um formato de terreno:** nova entrada em `FORMAS` (`src/domain/formas.js`) e o desenho em `DESENHOS` (`src/ui/desenho-terreno.js`).

**Criou um arquivo novo em `src/`, `css/`, `icons/` ou `img/`?** Não precisa fazer nada: `scripts/arquivos-do-app.js` lista essas pastas e escreve a lista em `ARQUIVOS` do `sw.js` na publicação (e o servidor local faz o mesmo ao entregar o `sw.js`). Essa lista define o que fica offline **e** o que é publicado. Arquivo de outra pasta (ou na raiz, além do `index.html` e do manifest) precisa entrar em `PASTAS_DO_APP`/`ARQUIVOS_NA_RAIZ` desse script.

**Versão do cache:** não precisa mexer. A publicação troca `VERSAO_DO_CACHE` pelo hash do commit sozinha.

## Qualidade de código

- **Testes unitários** (`tests/`): leitura de números do jeito brasileiro ("12,5", "1.234,56", "R$ 20"), servidor local (não sai da pasta, não trava com endereço malformado), manifest, cálculo de área e orçamento, mensagem do WhatsApp, histórico, dados salvos corrompidos, armazenamento com erro, HTML gerado (incluindo XSS), desenho do terreno, geração do site e a lista do service worker.
- **Testes das regras do Firestore** (`backend/tests/`, `npm run test:regras`): conta alheia, visitante sem login, formato e tamanho do que se grava e caminhos não liberados.
- **Testes de ponta a ponta** (`e2e/`, separados por assunto: login, orçamento, salvos e telas): abrem o app num Chromium e usam a tela de verdade: navegar pelos passos e abas (inclusive depois de recarregar), digitar medidas, várias partes, podas com − e +, extras, valor mínimo, novo/desfazer, copiar, WhatsApp, histórico (salvar, reabrir, buscar, apagar), preços, rascunho após recarregar, vírgula digitada tecla por tecla, foco do teclado ao trocar de tela, nomes enormes, funcionamento sem internet e, no celular, nenhuma tela com rolagem lateral e o rodapé sempre à vista. Cada teste também falha se a página tiver qualquer erro de JavaScript.
- **ESLint** (`eslint.config.js`): além de bugs prováveis, limita complexidade (10), profundidade (3), parâmetros (4) e tamanho de função (60 linhas) e de arquivo (300). Roda com `--max-warnings 0`.
- **Prettier** (`.prettierrc.json`): 120 colunas, aspas simples, vírgula no final.
- **Tipos** (`jsconfig.json`): o TypeScript confere o JavaScript de `src/` usando os tipos escritos em JSDoc (`checkJs` + `strict`). No VS Code os erros aparecem enquanto você digita.

## Integração e publicação contínuas

`.github/workflows/ci.yml` roda em todo pull request e em todo push na `main`:

1. **Verificar:** `npm ci`, lint, formatação, tipos, testes unitários e de ponta a ponta.
2. **Regras do Firestore:** sobe o emulador (Java) e testa `backend/firestore.rules`.
3. **Publicar** (só na `main` e só se os dois jobs acima passaram): gera o `_site/` com a versão nova do cache e publica o site e as regras no Firebase Hosting.

O app fica em `https://cristiano-jardinagens.web.app/`. O GitHub Pages **não é mais usado**: quem ainda tiver o endereço antigo (`porcherm.github.io/orcamento-jardinagem`) precisa abrir o novo e instalar de novo (dados do aparelho ficam presos ao endereço; quem entra como Cristiano recupera tudo pela nuvem).

**Segurança dos cabeçalhos:** `firebase.json` manda uma política de segurança de conteúdo (CSP) que só deixa o app carregar scripts, estilos, imagens e conexões dos endereços que ele usa (Firebase, jsPDF, Leaflet, OpenStreetMap, Google Fonts). O servidor local manda os mesmos cabeçalhos, e os testes e2e falham se o navegador bloquear algo. Ao usar um endereço de fora novo, acrescente-o no `firebase.json`.

Instalar no celular: abrir o link no **Chrome (Android)** → ⋮ → _Instalar app_; no **Safari (iPhone)** → Compartilhar → _Adicionar à Tela de Início_.

O Dependabot (`.github/dependabot.yml`) abre pull requests semanais com as dependências e as ações do CI.

## Dados

O `localStorage` do aparelho (prefixo `orcamento-jardinagem:`) é a cópia de trabalho, e funciona sem internet. Histórico, agenda, preços, Pix e telefone também vão para o Firestore, em `usuarios/{uid}` (os compromissos da agenda ficam na subcoleção `usuarios/{uid}/compromissos`, por isso as regras novas precisam ser publicadas antes do site); o rascunho e a tela atual ficam só no aparelho. Mudanças feitas sem internet são enviadas quando o app volta a conectar.

## Próximos passos sugeridos

- Proteger a branch `main` exigindo que os jobs **Lint, tipos e testes** e **Regras do Firestore** passem antes do merge.
- Desligar o GitHub Pages do repositório (Settings → Pages) só depois de um tempo: os links de orçamento que o Cristiano já mandou pelo WhatsApp apontam para o endereço antigo e continuam abrindo a última versão publicada lá.

## Créditos das fotos

Fotos do catálogo do Wikimedia Commons, com licença livre (exigem crédito ao autor):

- Grama-esmeralda: Michael Rivera, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:University_of_Georgia,_Research_and_Education_Garden_grass_3.JPG)
- Grama São Carlos: Forest & Kim Starr, CC BY 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Starr_040812-0041_Axonopus_compressus.jpg)
- Grama-batatais: Domínio público · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Paspalum_notatum.jpg)
- Grama-bermuda: Bidgee, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cynodon_dactylon_2.jpg)
- Grama Santo Agostinho: Stickpen, Domínio público · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Staugustinegrass.JPG)
- Grama-coreana: Gihan Jayaweera, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Zoysia_matrella_at_Peradeniya_Botanical_Garden.jpg)
- Moréia: Sanjay Acharya, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Fortnight_Lily_flower.jpg)
- Agapanto: Victorrocha, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Agapanthus_Postbloom.jpg)
- Primavera: Forest & Kim Starr, CC BY 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Starr_030418-0061_Bougainvillea_spectabilis.jpg)
- Hibisco: Andy / Andrew Fogg from near Cambridge, UK, CC BY 2.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hibiscus_Brilliant.jpg)
- Clúsia: Sigried, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Clusia_fluminensis.jpg)
- Buxinho: Juan de Vojníkov, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Vrtbovsk%C3%A1_zahrada,_buxus_prvn%C3%ADho_parteru.JPG)
- Azaleia: Lany pirna, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rhododendron_simsii-bunga_2-Lany_pirna.jpg)
- Camélia: Fir0002, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Camellia_japonica_%27Pink_Perfection%27.jpg)
- Clívia: JMK, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Clivia_miniata,_blomme_en_vrugte,_Manie_van_der_Schijff_BT,_a.jpg)
- Aspidistra: KENPEI, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Aspidistra_elatior1.jpg)
- Asplênio: Obsidian Soul, CC0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Asplenium_nidus_(Bukidnon,_Philippines)_02.jpg>)
- Lanterninha: f99aq, CC BY-SA 2.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Abutilon_megapotamicum2500604731.jpg)
- Petúnia: Rocksmoker 007, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:PetuniaFlower.JPG)
- Gerânio: Andreas Dobler, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pelargonium_flower.jpg)
- Amor-perfeito: Osnat Ravid Amir, CC BY-SA 4.0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:PansyScan_(cropped).jpg>)
- Begônia: Dinkum, CC0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Begonia_semperflorens_1.JPG)
- Gazânia: Alvesgaspar, CC BY 2.5 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gazania_rigens-2.jpg)
- Zínia: Ermell, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Zinnienbl%C3%BCte_Zinnia_elegans_stack15_20190722-RM-7222254.jpg)
- Hortênsia: belvedere04, CC BY 4.0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:(Natural)_Hydrangea_macrophylla,_Iwafune,_Isumi,_Chiba,_Japan_2.jpg>)
- Roseira: Roozitaa, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rosa_Peace_1945.jpg)
- Tagetes: Joydeep, CC BY-SA 3.0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Tagetes_patula_05012015_(1).jpg>)
- Verbena: Kızıl, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Verbena_hybrida%E2%80%93IMG_6604_02.jpg)
- Margarida-do-campo: Andrés González, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Aspilia_montevidensis_poster_Uruguay.jpg)
- Lírio-dos-ventos: Bageense, CC BY 4.0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Carapitaia_(nome_prov._de_origem_tupi),_Zephyranthes_candida_02.jpg>)
- Grama-preta: Shabicht, CC0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Japonska_ka%C4%8Dja_brada.jpg)
- Grama-amendoim: Vitor dos Santos, CC BY 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Arachis_repens_-_Vitor_dos_Santos_-_349258280.jpeg)
- Liríope: Qwert1234, CC BY-SA 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Liriope_muscari_4.JPG)
- Trapoeraba-roxa: O Tupinólogo, CC BY 4.0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Trapoeraba-roxa_(do_tupi_*tarapoeraba)_em_Bag%C3%A9,_RS,_Brasil_-_55378584901.jpg>)
- Bacopa-amarela: Nativeplants garden, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mecardonia_procumbens_2.jpg)
- Verbena-vermelha: Diego Delso, CC BY-SA 3.0 · [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Margarita_punz%C3%B3_(Glandularia_peruviana),_jard%C3%ADn_del_molino,_Sierra_de_San_Felipe,_Set%C3%BAbal,_Portugal,_2012-05-11,_DD_0201.JPG>)
- Casca de pinus: Luksongm MWLLOPPEE, CC0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:HK_%E4%B8%AD%E7%92%B0_Central_%E6%B0%91%E8%80%80%E8%A1%97_Man_Yiu_Street_%E6%81%92%E5%9F%BA%E5%9C%B0%E7%94%A2_Henderson_Land_Development_Central_Yards_%E8%A1%8C%E4%BA%BA%E5%A4%A9%E6%A9%8B_footbridge_pine_bark_chips_texture_March_2026_N13P_01.jpg)
- Pedras decorativas: Z3lvs, CC0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gravel_court_with_moss-covered_stones,_Sand_and_Stone_Garden,_Portland_Japanese_Garden.jpg)
- Seixos naturais: Sovxx, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gravel_in_river_in_Alaska.jpg)
- Brita branca: Shixart1985, CC BY 2.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_vibrant_garden_corner_showcases_neatly_trimmed_bushes_surrounded_by_white_stones_and_mulch.jpg)
- Terra vegetal: Shixart1985, CC BY 2.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Child_hand_are_holding_black_garden_soil_in_closeup.jpg)
- Substrato: Neslihan Gunaydin, CC0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Trowel.jpg)
- Húmus de minhoca: Red58bill, CC BY 3.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Worm.casts.jpg)
- Adubo orgânico: Ksd5, CC0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Compost_pile.JPG)
- Manta bidim: Mrfrossard, CC BY-SA 4.0 · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Geot%C3%AAxtil_Bidim.png)
