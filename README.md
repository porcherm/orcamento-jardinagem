# Orçamento de Jardinagem

Calculadora de orçamento para o **Cristiano Jardinagens**: mede o terreno em m², escolhe os serviços e gera a mensagem pronta para mandar no WhatsApp. Funciona no celular, sem internet (PWA), e guarda o histórico de orçamentos no aparelho.

## Como a tela é organizada

- **Login**: ao abrir, aparece uma tela verde com o quadro de login no meio do lado esquerdo (centralizado no celular). **Continuar com Google** usa o Firebase Authentication (`src/infra/firebase.js`) e, **por enquanto, aceita qualquer conta**. A sessão fica no aparelho até tocar em **Sair**. Orçamentos, preços, telefone e Pix são sincronizados com o Cloud Firestore; cada conta só acessa os próprios dados (`firestore.rules`). A primeira conta que entra no aparelho herda o que já estava salvo nele. Para publicar as regras junto com o site: `firebase deploy --only hosting,firestore:rules`.

- **Aba Orçamento**, em 5 passos (um por tela): **1 Terreno** → **2 Serviço** → **3 Plantas** → **4 Extras** → **5 Enviar**. A barra de passos no topo é clicável, e o rodapé mostra sempre a área, o total e o botão _Próximo_. No passo Enviar ficam o nome do cliente, o resumo e os botões de WhatsApp, copiar e salvar.
- **Aba Salvos**: o histórico, com filtros por situação e busca por cliente, bairro ou código. Cada orçamento tem uma situação (**Não enviado → Enviado → Aprovado → Feito → Pago**), um botão para o próximo passo e uma lista para corrigir; tudo com "Desfazer". Copiar ou mandar no WhatsApp marca como Enviado sozinho. _Abrir / reenviar_ leva direto ao passo Enviar.
- **Aba Rendimentos**: resumo do mês (orçado com % aprovado, aprovado, recebido e a receber, com setas para trocar de mês), a lista de quem falta pagar (o mais atrasado primeiro, com o botão do próximo passo) e os pagamentos que entraram no mês.
- **Mensagem do WhatsApp**: saúda o cliente pelo nome, mostra o valor de cada item, a validade (7 dias a partir da data do orçamento, em `DIAS_DE_VALIDADE`) e o código no fim. O link ganha um cartão de prévia com o logo (marcações `og:` no `index.html`, com o endereço publicado).
- **Link para o cliente aprovar**: a mensagem do WhatsApp leva um link (`#ver=…`) com o orçamento dentro. O cliente abre, vê o orçamento com o logo e toca em **Aprovar** ou **Tenho uma dúvida**, que abrem o WhatsApp do Cristiano com a mensagem e o código prontos. Sem servidor, quem marca "Aprovado" no app é o Cristiano (o código ajuda a achar). Qualquer pessoa pode montar um link assim, então a aprovação vale pelo WhatsApp. Abrir o link não grava nada no celular do cliente.
- **Copiar chave Pix**: botão no passo Enviar (aparece quando o Pix está preenchido em Preços) e na página do cliente.
- **Voltar do celular**: o botão/gesto de voltar volta uma tela por vez em vez de fechar o app.
- **Catálogo de plantas e materiais** (passo Plantas): gramas, ornamentais, flores, forrações e materiais de acabamento, com busca sem acento e contadores. Grama é por m² (o primeiro + já usa a área medida), plantas por muda e materiais por saco, unidade ou m² (Moréia por balde). Item sem preço sai "a combinar" e não muda o total. A lista fica em `src/domain/catalogo.js`.
- **Aba Preços**: tabela de preços dos serviços, preços do catálogo (por m², muda, balde, saco ou unidade), valor mínimo e fatores de dificuldade.
- **Aba Conta**: telefone/WhatsApp (para onde vai o "Aprovo" do cliente), chave Pix e o botão **Sair** (volta para o login; os dados do aparelho continuam salvos).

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
| `npm run lint`           | ESLint (falha com qualquer aviso)                     |
| `npm run format`         | Formata tudo com o Prettier                           |
| `npm run typecheck`      | Checagem de tipos pelo TypeScript, a partir do JSDoc  |
| `npm run verificar`      | **Tudo acima de uma vez** (rode antes de cada commit) |
| `npm run test:cobertura` | Testes unitários com relatório de cobertura           |
| `npm run site`           | Gera a pasta `_site/` como ela vai pro GitHub Pages   |

> Abrir o `index.html` direto pelo explorador de arquivos **não funciona**: os módulos JavaScript (`import`) precisam de um servidor. Use `npm start`.

## Estrutura

```
├── index.html              Só a estrutura da tela (sem regras, sem estilos inline grandes)
├── css/estilos.css         Visual
├── src/
│   ├── inicio.js           Entrada: link do cliente (#ver=) abre só a página do cliente; senão carrega o main.js
│   ├── main.js             Liga a tela às regras: eventos → atualiza estado → redesenha
│   ├── domain/             Regras de negócio puras (não conhecem tela nem navegador)
│   │   ├── formas.js       Formatos de terreno e cálculo de área
│   │   ├── precos.js       Tabela de preços, dificuldades, configuração padrão
│   │   ├── orcamento.js    Cálculo do orçamento (área × preço × fator, mínimo, extras)
│   │   ├── mensagem.js     Texto do WhatsApp
│   │   ├── historico.js    Salvar / apagar / buscar orçamentos
│   │   ├── status.js       Situação do orçamento (Não enviado → … → Pago) e datas
│   │   ├── resumo.js       Resumo do mês
│   │   └── link-do-cliente.js  Link do orçamento para o cliente (codifica, valida o que vem de fora)
│   ├── app/
│   │   ├── pedido.js       Estado do formulário e alterações imutáveis
│   │   └── navegacao.js    Aba e passo atuais (regras de avançar/voltar, o que aparece em cada tela)
│   ├── infra/
│   │   ├── armazenamento.js    localStorage à prova de erro
│   │   └── service-worker.js   Registro do sw.js
│   ├── shared/             Números e formatação (moeda, data, plural)
│   └── ui/                 Geração de HTML/SVG (funções puras), aviso com "Desfazer" e navegação na tela
├── sw.js                   Service worker (offline)
├── manifest.webmanifest    Dados para instalar como app
├── icons/                  Ícones do app
├── img/catalogo/           Fotos do catálogo (passo Plantas); créditos em src/ui/fotos-do-catalogo.js
├── scripts/
│   ├── servidor.js         Servidor local (npm start e testes e2e)
│   └── gerar-site.js       Monta o _site/ para publicar, com versão nova do cache
├── tests/                  Testes unitários (node:test)
├── e2e/                    Testes de ponta a ponta (node:test + Playwright)
├── eslint.config.js        Regras de lint (bugs prováveis + código limpo)
├── jsconfig.json           Checagem de tipos do TypeScript sobre o JavaScript
└── .github/workflows/ci.yml   Verificação e publicação automáticas
```

### Regras da arquitetura

1. **`domain/` não importa nada de `ui/`, `app/`, `infra/` nem usa `document`/`window`.** É onde moram as regras, e é o que mais tem teste.
2. **`ui/componentes.js` e `ui/desenho-terreno.js` só devolvem texto** (HTML/SVG). Quem coloca na tela é o `main.js`. Por isso dá pra testá-los no Node.
3. **Estado imutável:** as funções de `app/pedido.js` devolvem um pedido novo em vez de alterar o atual. Isso é o que torna o "Desfazer" simples.
4. **Todo texto digitado pelo usuário passa por `escaparHtml`** antes de virar HTML (há testes de segurança pra isso).
5. **`main.js` não calcula nada.** Se você está escrevendo uma conta lá, ela pertence ao `domain/`.

## Regras de cálculo

| Situação                                                                               | Como calcula                              |
| -------------------------------------------------------------------------------------- | ----------------------------------------- |
| Serviço por m² (corte, roçada, plantio de grama, aplicação de limitador e manta bidim) | área total × preço × fator de dificuldade |
| Serviço por planta (podas, plantio de plantas)                                         | quantidade × preço (sem fator)            |
| Deslocamento e descarte                                                                | somados no final                          |
| Total abaixo do mínimo                                                                 | cobra o valor mínimo (e avisa na tela)    |
| Nenhum serviço ou nenhuma medida                                                       | total R$ 0 (não cobra o mínimo)           |

Fatores padrão: normal ×1, mato alto ×1,3, difícil ×1,6. Todos os preços padrão são **de exemplo**: o usuário ajusta pela tela e fica salvo no aparelho.

## Como fazer mudanças comuns

**Adicionar um serviço:** inclua em `CONFIG_PADRAO.servicos` (`src/domain/precos.js`), com `id` único e `unidade` (`UNIDADES.METRO_QUADRADO` ou `UNIDADES.PLANTA`). Quem já usa o app recebe o serviço novo automaticamente (`mesclarComPadrao`).

**Adicionar uma unidade nova** (ex.: metro linear para cerca viva): adicione em `UNIDADES`, trate em `calcularItemDeServico` (`orcamento.js`) e ajuste o texto do campo de quantidade em `renderizarServicos` (`componentes.js`).

**Campos de número:** use `type="text" inputmode="decimal"`, nunca `type="number"`: no Chrome o `type="number"` apaga a vírgula ("12,5" vira 125). A conversão fica em `paraNumeroPositivo` (`src/shared/numeros.js`), e para mostrar um número num campo use `numeroParaCampo`.

**Adicionar um formato de terreno:** nova entrada em `FORMAS` (`src/domain/formas.js`) e o desenho em `DESENHOS` (`src/ui/desenho-terreno.js`).

**Criou um arquivo novo em `src/`, `css/`, `icons/` ou `img/`?** Adicione-o em `ARQUIVOS` no `sw.js`. Essa lista define o que fica offline **e** o que é publicado. O teste `service-worker.test.js` falha se esquecer.

**Versão do cache:** não precisa mexer. A publicação troca `VERSAO_DO_CACHE` pelo hash do commit sozinha.

## Qualidade de código

- **Testes unitários** (`tests/`): leitura de números do jeito brasileiro ("12,5", "1.234,56", "R$ 20"), servidor local (não sai da pasta, não trava com endereço malformado), manifest, cálculo de área e orçamento, mensagem do WhatsApp, histórico, dados salvos corrompidos, armazenamento com erro, HTML gerado (incluindo XSS), desenho do terreno, geração do site e a lista do service worker.
- **Testes de ponta a ponta** (`e2e/`): abrem o app num Chromium e usam a tela de verdade: navegar pelos passos e abas (inclusive depois de recarregar), digitar medidas, várias partes, podas com − e +, extras, valor mínimo, novo/desfazer, copiar, WhatsApp, histórico (salvar, reabrir, buscar, apagar), preços, rascunho após recarregar, vírgula digitada tecla por tecla, foco do teclado ao trocar de tela, nomes enormes, funcionamento sem internet e, no celular, nenhuma tela com rolagem lateral e o rodapé sempre à vista. Cada teste também falha se a página tiver qualquer erro de JavaScript.
- **ESLint** (`eslint.config.js`): além de bugs prováveis, limita complexidade (10), profundidade (3), parâmetros (4) e tamanho de função (60 linhas) e de arquivo (300). Roda com `--max-warnings 0`.
- **Prettier** (`.prettierrc.json`): 120 colunas, aspas simples, vírgula no final.
- **Tipos** (`jsconfig.json`): o TypeScript confere o JavaScript de `src/` usando os tipos escritos em JSDoc (`checkJs` + `strict`). No VS Code os erros aparecem enquanto você digita.

## Integração e publicação contínuas

`.github/workflows/ci.yml` roda em todo pull request e em todo push na `main`:

1. **Verificar:** lint, formatação, tipos, testes unitários e de ponta a ponta.
2. **Publicar** (só na `main` e só se a verificação passou): gera o `_site/` com a versão nova do cache e publica no GitHub Pages.

Para funcionar, o Pages precisa estar configurado **uma vez**: Settings → Pages → Source: **GitHub Actions**.

O app fica em `https://porcherm.github.io/orcamento-jardinagem/`.

Instalar no celular: abrir o link no **Chrome (Android)** → ⋮ → _Instalar app_; no **Safari (iPhone)** → Compartilhar → _Adicionar à Tela de Início_.

## Dados

O `localStorage` do aparelho (prefixo `orcamento-jardinagem:`) é a cópia de trabalho, e funciona sem internet. Histórico, preços, Pix e telefone também vão para o Firestore, em `usuarios/{uid}`; o rascunho e a tela atual ficam só no aparelho. Mudanças feitas sem internet são enviadas quando o app volta a conectar.

## Próximos passos sugeridos

- Commitar o `package-lock.json` gerado pelo primeiro `npm install` (instalações reproduzíveis e cache no CI).
- Proteger a branch `main` exigindo que o job **Lint, tipos e testes** passe antes do merge.
