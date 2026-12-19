# Orçamento de Jardinagem

PWA de orçamento do Cristiano Jardinagens: mede o terreno em m², escolhe serviços e produtos e gera o PDF e a mensagem do WhatsApp. JavaScript puro (ES modules), sem framework e sem build. Login e banco são do Firebase (Auth + Firestore). Texto da interface, comentários e commits em português do Brasil.

O README.md descreve telas, regras de cálculo, estrutura e créditos das fotos. Leia-o antes de mexer em algo que não conhece.

## Estrutura

- `frontend/`: o app (é o que vai para o ar). `src/domain` (regras puras), `src/app` (estado em `estado.js`, ações e sincronização), `src/infra` (localStorage, Firebase, service worker), `src/shared`, `src/ui` (HTML/SVG, PDF, telas). Testes em `frontend/tests` (unitários) e `frontend/e2e` (Playwright, um arquivo por assunto; o que é comum fica em `apoio.js`).
- `backend/firestore.rules`: única parte do lado do servidor. Testes das regras em `backend/tests` (emulador, precisa de Java: `npm run test:regras`; o CI roda).
- `scripts/`: servidor local, lista de arquivos do app e geração do `_site/` (ignorado pelo Git, nunca editar).
- `firebase.json` tem os cabeçalhos de segurança (CSP). Endereço de fora novo (biblioteca, API, imagem) precisa entrar lá, senão o navegador bloqueia; o servidor local manda os mesmos cabeçalhos e o e2e falha se algo for bloqueado.

## Comandos

Node 22+. Rodar na raiz do repositório.

- `npm start`: abre em http://localhost:5173 (abrir o `index.html` direto não funciona).
- `npm test`: unitários. `npm run test:e2e`: ponta a ponta.
- `npm run verificar`: lint, formatação, tipos, unitários e e2e. É o que o CI roda; rode antes de commitar.
- `npm run format`: Prettier (120 colunas, aspas simples).

Sem pedido do usuário, rode só os testes unitários relacionados à mudança.

## Regras da arquitetura

1. `domain/` não importa de `ui/`, `app/` ou `infra/` e não usa `document`/`window`. Toda conta de dinheiro mora aqui, nunca em `main.js`.
2. `ui/componentes*.js` e `ui/desenho-terreno.js` só devolvem texto (HTML/SVG), para serem testáveis no Node.
3. Estado imutável: as funções de `app/pedido.js` devolvem um pedido novo.
4. Todo texto digitado pelo usuário passa por `escaparHtml` antes de virar HTML.
5. Campo de número: `type="text" inputmode="decimal"`, nunca `type="number"` (o Chrome apaga a vírgula). Ler com `paraNumeroPositivo`, mostrar com `numeroParaCampo`.
6. ESLint com `--max-warnings 0`: complexidade 10, profundidade 3, 4 parâmetros, funções de até 60 linhas, arquivos de até 300. Tipos vêm de JSDoc (`checkJs` + `strict`).

## Regras de negócio que já foram decididas

- Serviço por m²: área × preço × fator de dificuldade. Sem área medida, o item fica "a combinar" (valor 0).
- Serviço por metro linear (limitador e manta bidim): metros digitados × preço, sem fator. Sem metros, fica "a combinar".
- Serviço por planta ou unidade: quantidade × preço, sem fator.
- Serviço marcado com preço 0 (ex.: remoção) conta como algo a cobrar, então o valor mínimo se aplica. Serviço "a combinar" só por falta de medida (sem área ou sem metros) não conta: um orçamento novo, que já vem com o corte marcado e sem terreno, fica em R$ 0. Sem nenhum serviço nem produto com valor, o total é 0.
- Produtos do catálogo: quantidade × preço; sem preço sai "a combinar" e não entra na soma. Materiais de acabamento são por saco, salvo exceção declarada no item (Moréia por balde, limitador e manta bidim por metro, pisante por unidade).
- Deslocamento, descarte e frete dos produtos são somados no fim.
- A unidade de serviços e itens do catálogo vem sempre do padrão; só nome e preço ficam salvos no aparelho.
- O PDF e o texto copiado listam serviços sem valor e produtos com valor.
- Todo orçamento salvo guarda os preços usados no cálculo (`pedido.precos`, via `resumirPrecos`). Do status Enviado em diante ele reabre com esses preços; Não enviado reabre com a tabela de hoje e avisa se o valor mudou. O botão "Usar os preços de hoje" recalcula (com Desfazer). Telefone e Pix são sempre os de hoje.
- O histórico guarda no máximo 300 orçamentos; passando disso o mais antigo é apagado (também da nuvem). A aba Salvos avisa a partir de 270.

Regra de negócio nova ou ambígua: pergunte ao Cristiano/usuário com as opções, não decida sozinho.

## Mudanças comuns

- Serviço novo: `CONFIG_PADRAO.servicos` em `frontend/src/domain/precos.js`, com `id` único e `unidade`. Unidade nova: `UNIDADES`, depois `calcularItemDeServico` (`orcamento.js`) e `renderizarServicos` (`componentes.js`).
- Item do catálogo: `NOMES` em `frontend/src/domain/catalogo.js` (string ou `{ nome, unidade?, preco? }`). Cada item precisa de foto em `frontend/img/catalogo/<id>.jpg` (240×240, JPEG) com crédito em `fotos-do-catalogo.js` e no README; um teste falha se faltar. Foto sem licença livre não entra; itens sem foto livre usam ilustração própria (`ILUSTRACOES`).
- Arquivo novo em `src/`, `css/`, `icons/` ou `img/`: nada a fazer, a lista `ARQUIVOS` do `frontend/sw.js` é preenchida na publicação por `scripts/arquivos-do-app.js` (não escreva a lista à mão). A versão do cache também é trocada sozinha.
- Mudou regra de cálculo, unidade ou tela: atualizar também a tabela "Regras de cálculo" do README.

## Segurança e dados

- Segredos e chaves fora do Git. Cada conta só acessa os próprios dados (`backend/firestore.rules`); não afrouxar essas regras.
- Não registrar nem copiar dados de clientes (nome, endereço, telefone, Pix) em logs, testes ou commits.
- Publicar regras junto com o site: `firebase deploy --only hosting,firestore:rules` (só quando o usuário pedir).

## Git

- Branch por assunto a partir da `main`, com pull request; o CI publica no Firebase Hosting (site e regras) ao entrar na `main`. O GitHub Pages não é mais usado.
- Mensagem de commit em português, sem acento, no imperativo na terceira pessoa ("Ajusta o PDF e o texto copiado"), com corpo curto explicando o porquê. Terminar com a linha `Co-Authored-By` indicada pelo ambiente.
- Só commitar, subir ou abrir PR quando o usuário pedir.
- Antes de todo commit, conferir a formatação do Prettier nos arquivos alterados (`npx prettier --check <arquivos>`) e corrigir com `--write`. O CI reprova o PR inteiro por formatação e nem roda os testes. No Windows, `npm run format:check` acusa quase todo arquivo por causa das quebras de linha CRLF do checkout; vale o que o Prettier diz sobre o conteúdo em LF (por exemplo `git show :<arquivo> | npx prettier --stdin-filepath <arquivo>` depois do `git add`).
