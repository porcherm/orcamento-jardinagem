# Orçamento de Jardinagem

Calculadora de orçamento para o **Cristiano Jardinagens**: mede o terreno em m², escolhe os serviços e gera a mensagem pronta para mandar no WhatsApp. Funciona no celular, sem internet (PWA), e guarda o histórico de orçamentos no aparelho.

## Rodando

Precisa só do **Node 22+**. Não tem dependências para instalar.

```bash
npm start        # abre em http://localhost:5173
npm test         # roda os testes
npm run test:watch
npm run test:cobertura
```

> Abrir o `index.html` direto pelo explorador de arquivos **não funciona**: os módulos JavaScript (`import`) precisam de um servidor. Use `npm start`.

## Estrutura

```
├── index.html              Só a estrutura da tela (sem regras, sem estilos inline grandes)
├── css/estilos.css         Visual
├── src/
│   ├── main.js             Liga a tela às regras: eventos → atualiza estado → redesenha
│   ├── domain/             Regras de negócio puras (não conhecem tela nem navegador)
│   │   ├── formas.js       Formatos de terreno e cálculo de área
│   │   ├── precos.js       Tabela de preços, dificuldades, configuração padrão
│   │   ├── orcamento.js    Cálculo do orçamento (área × preço × fator, mínimo, extras)
│   │   ├── mensagem.js     Texto do WhatsApp
│   │   └── historico.js    Salvar / apagar / buscar orçamentos
│   ├── app/pedido.js       Estado do formulário e alterações imutáveis
│   ├── infra/armazenamento.js  localStorage à prova de erro
│   ├── shared/             Números e formatação (moeda, data, plural)
│   └── ui/                 Geração de HTML/SVG (funções puras) e aviso com "Desfazer"
├── sw.js                   Service worker (offline)
├── manifest.webmanifest    Dados para instalar como app
├── icons/                  Ícones do app
├── scripts/servidor.js     Servidor local de desenvolvimento (sem dependências)
└── tests/                  Testes (node:test)
```

### Regras da arquitetura

1. **`domain/` não importa nada de `ui/`, `app/`, `infra/` nem usa `document`/`window`.** É onde moram as regras, e é o que mais tem teste.
2. **`ui/componentes.js` e `ui/desenho-terreno.js` só devolvem texto** (HTML/SVG). Quem coloca na tela é o `main.js`. Por isso dá pra testá-los no Node.
3. **Estado imutável:** as funções de `app/pedido.js` devolvem um pedido novo em vez de alterar o atual. Isso é o que torna o "Desfazer" simples.
4. **Todo texto digitado pelo usuário passa por `escaparHtml`** antes de virar HTML (há testes de segurança pra isso).
5. **`main.js` não calcula nada.** Se você está escrevendo uma conta lá, ela pertence ao `domain/`.

## Regras de cálculo

| Situação | Como calcula |
|---|---|
| Serviço por m² (corte, roçada, limpeza, plantio de grama) | área total × preço × fator de dificuldade |
| Serviço por planta (podas, plantio de plantas) | quantidade × preço (sem fator) |
| Deslocamento e descarte | somados no final |
| Total abaixo do mínimo | cobra o valor mínimo (e avisa na tela) |
| Nenhum serviço ou nenhuma medida | total R$ 0 (não cobra o mínimo) |

Fatores padrão: normal ×1, mato alto ×1,3, difícil ×1,6. Todos os preços padrão são **de exemplo**: o usuário ajusta pela tela e fica salvo no aparelho.

## Como fazer mudanças comuns

**Adicionar um serviço:** inclua em `CONFIG_PADRAO.servicos` (`src/domain/precos.js`), com `id` único e `unidade` (`UNIDADES.METRO_QUADRADO` ou `UNIDADES.PLANTA`). Quem já usa o app recebe o serviço novo automaticamente (`mesclarComPadrao`).

**Adicionar uma unidade nova** (ex.: metro linear para cerca viva): adicione em `UNIDADES`, trate em `calcularItemDeServico` (`orcamento.js`) e ajuste o texto do campo de quantidade em `renderizarServicos` (`componentes.js`).

**Adicionar um formato de terreno:** nova entrada em `FORMAS` (`src/domain/formas.js`) e o desenho em `DESENHOS` (`src/ui/desenho-terreno.js`).

**Criou um arquivo novo em `src/`, `css/` ou `icons/`?** Adicione-o em `ARQUIVOS` no `sw.js`. O teste `service-worker.test.js` falha se esquecer.

**Publicou uma versão nova?** Aumente `VERSAO_DO_CACHE` no `sw.js` (ex.: `orcamento-v2` → `orcamento-v3`), senão os celulares continuam com a versão antiga.

## Testes

Usam o executor nativo do Node (`node:test`), sem dependências. Cobrem cálculo de área e orçamento, mensagem do WhatsApp, histórico, validação de dados salvos/corrompidos, armazenamento com erro, geração de HTML (incluindo XSS), desenho do terreno e se o service worker lista todos os arquivos.

O que **não** é coberto por teste automatizado: o `main.js` (ligação com o DOM) e o `ui/aviso.js`. Ao mexer neles, teste na mão com `npm start`.

O GitHub Actions (`.github/workflows/testes.yml`) roda `npm test` a cada push na `main` e em todo pull request.

## Publicar (GitHub Pages)

1. Suba o repositório no GitHub.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
3. O app fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

Instalar no celular: abrir o link no **Chrome (Android)** → ⋮ → *Instalar app*; no **Safari (iPhone)** → Compartilhar → *Adicionar à Tela de Início*.

## Dados

Preços, Pix, telefone, rascunho e histórico ficam no `localStorage` do aparelho, com o prefixo `orcamento-jardinagem:`. Trocar de celular ou limpar os dados do navegador apaga tudo. Sincronizar entre aparelhos exige um backend (próxima etapa do roadmap).

## Próximos passos sugeridos

- ESLint + Prettier (`npm i -D eslint prettier`) para padronizar o estilo automaticamente.
- Testes de ponta a ponta com Playwright cobrindo o `main.js`.
- Migrar para TypeScript: os tipos já estão descritos em JSDoc, então dá pra começar com `// @ts-check` nos arquivos.
