/**
 * Testes de ponta a ponta: Montar o orçamento: passos, cálculo, números, catálogo, preços e o link do cliente.
 * Abrem o app de verdade num Chromium (Playwright) e usam a tela como o usuário usaria.
 *
 * Rodar: npm run test:e2e
 * (na primeira vez: npx playwright install chromium)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CELULAR,
  enderecoDoApp,
  esperarTransicao,
  irParaAba,
  irParaPasso,
  mensagem,
  navegador,
  pagina,
  PASSO,
  passoVisivel,
  recarregar,
  registrarGanchos,
  texto,
} from './apoio.js';

registrarGanchos();

describe('navegação em passos e abas', () => {
  it('começa no passo Terreno, com o total no rodapé e sem botão voltar', async () => {
    assert.equal(await passoVisivel(), '0');
    assert.equal(await texto('#barra-valor'), 'R$ 144,80');
    assert.equal(await pagina.locator('#voltar-passo').isVisible(), false);
    assert.equal(await pagina.getAttribute('#passos [data-ir-passo="0"]', 'aria-current'), 'step');
  });

  it('Próximo avança até o resumo e Voltar retorna', async () => {
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '1');
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '2', 'passo Plantas');
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '3');
    assert.match(await texto('#proximo-passo'), /Ver orçamento/);
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '4');
    assert.equal(await texto('#titulo-tela'), 'Orçamento pronto');
    assert.equal(await pagina.locator('#barra-total').isVisible(), false, 'no resumo o total fica na tela');

    await pagina.click('#voltar-passo');
    assert.equal(await passoVisivel(), '3');
  });

  it('o topo mostra o nome do passo, a contagem e uma barra de progresso que cabe na tela', async () => {
    await pagina.setViewportSize({ width: 320, height: 640 });
    await irParaPasso(PASSO.PLANTAS);
    assert.equal(await texto('#titulo-tela'), 'Plantas');
    assert.equal(await texto('#contagem-passo'), '3 de 5');
    const barra = pagina.locator('#passos ol');
    assert.ok(await barra.evaluate((ol) => ol.scrollWidth <= ol.clientWidth), 'nenhum passo sai da barra');
  });

  it('"Corrigir medidas" no resumo volta ao terreno', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('[data-passo="4"] [data-ir-passo="0"]');
    assert.equal(await passoVisivel(), '0');
  });

  it('as abas trocam a tela e o orçamento continua no passo em que parou', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await irParaAba('salvos');
    assert.equal(await texto('#titulo-tela'), 'Orçamentos salvos');
    assert.equal(await pagina.locator('#passos').isVisible(), false);
    assert.equal(await pagina.locator('#barra-total').isVisible(), false);
    assert.ok(await pagina.locator('#busca').isVisible());

    await irParaAba('precos');
    assert.ok(await pagina.locator('#valor-minimo').isVisible());

    await irParaAba('orcamento');
    assert.equal(await passoVisivel(), String(PASSO.EXTRAS));
  });

  it('depois de recarregar volta para a mesma tela', async () => {
    await irParaPasso(PASSO.SERVICO);
    await recarregar();
    assert.equal(await passoVisivel(), '1');
  });
});

describe('cálculo do orçamento', () => {
  it('na primeira vez mostra um orçamento de exemplo', async () => {
    // 12 × 8 = 96 m² × R$ 1 × 1,3 (mato alto) = 124,80 + 20 de deslocamento
    await irParaPasso(PASSO.ENVIAR);
    assert.equal(await texto('#area-total'), '96 m²');
    assert.equal(await texto('#total'), 'R$ 144,80');
  });

  it('recalcula enquanto digita as medidas', async () => {
    await pagina.fill('#medida-0-0', '20');
    // 20 × 8 = 160 m² × 1,3 = 208 + 20
    assert.equal(await texto('#barra-area'), '160 m² · total');
    assert.equal(await texto('#barra-valor'), 'R$ 228,00');
  });

  it('serviço por planta pede a quantidade e soma no total', async () => {
    await irParaPasso(PASSO.SERVICO);
    await pagina.check('[data-servico="poda"]');
    await pagina.fill('#quantidade-poda', '3');
    assert.equal(await texto('#barra-valor'), 'R$ 234,80'); // 144,80 + 3 × 30
    assert.match(await mensagem(), /Podas \(3 plantas\)/);
  });

  it('botões − e + mudam a quantidade de plantas', async () => {
    await irParaPasso(PASSO.SERVICO);
    await pagina.check('[data-servico="poda"]');
    await pagina.click('[data-ajustar-quantidade="poda"][data-diferenca="1"]');
    await pagina.click('[data-ajustar-quantidade="poda"][data-diferenca="1"]');
    assert.equal(await pagina.inputValue('#quantidade-poda'), '3');
    await pagina.click('[data-ajustar-quantidade="poda"][data-diferenca="-1"]');
    assert.equal(await pagina.inputValue('#quantidade-poda'), '2');
    assert.equal(await texto('#barra-valor'), 'R$ 204,80'); // 144,80 + 2 × 30
  });

  it('soma várias partes do terreno e permite remover', async () => {
    await pagina.click('#adicionar-parte');
    await pagina.click('[data-acao="trocar-forma"][data-parte="1"][data-forma="triangulo"]');
    await pagina.fill('#medida-1-0', '4');
    await pagina.fill('#medida-1-1', '5');
    assert.equal(await texto('#barra-area'), '106 m² · total'); // 96 + 10
    assert.ok(await pagina.locator('#desenho polygon').count(), 'desenha o triângulo');

    await pagina.click('[data-acao="remover-parte"][data-parte="1"]');
    assert.equal(await texto('#barra-area'), '96 m² · total');
  });

  it('extras entram no total', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await pagina.fill('#descarte', '15');
    assert.equal(await texto('#barra-valor'), 'R$ 159,80');
  });

  it('cobra o valor mínimo e avisa', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#novo');
    await pagina.fill('#medida-0-0', '5');
    await pagina.fill('#medida-0-1', '5');
    assert.equal(await texto('#barra-valor'), 'R$ 80,00');
    await irParaPasso(PASSO.ENVIAR);
    assert.ok(await pagina.locator('#aviso-minimo').isVisible());
  });
});

describe('ações do orçamento', () => {
  it('novo orçamento limpa tudo, volta ao terreno e pode ser desfeito', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Dona Lúcia');
    await pagina.click('#novo');
    assert.equal(await passoVisivel(), '0');
    assert.equal(await pagina.inputValue('#cliente'), '');
    assert.equal(await texto('#barra-valor'), 'R$ 0,00');

    await pagina.click('#aviso button');
    assert.equal(await pagina.inputValue('#cliente'), 'Dona Lúcia');
    assert.equal(await texto('#barra-valor'), 'R$ 144,80');
  });

  it('copiar coloca a mensagem na área de transferência e salva no histórico', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar');
    const copiado = await pagina.evaluate(() => navigator.clipboard.readText());
    // A área de transferência do Windows troca as quebras de linha por \r\n.
    assert.equal(copiado.replaceAll('\r\n', '\n'), await pagina.locator('#mensagem').inputValue());
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
  });

  it('Enviar PDF gera o arquivo, salva no histórico, e dá pra ver a mensagem antes', async () => {
    await irParaPasso(PASSO.ENVIAR);
    // Sem compartilhar arquivo (como num computador), o PDF é baixado.
    await pagina.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => false }));
    const [download] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#enviar-pdf')]);
    assert.match(download.suggestedFilename(), /^orcamento-[A-Z0-9]{6}\.pdf$/);
    const bytes = await readFile(await download.path());
    assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);

    assert.equal(await pagina.locator('#mensagem').isVisible(), false, 'começa escondida');
    await pagina.click('#detalhes-mensagem summary');
    assert.ok(await pagina.locator('#mensagem').isVisible());
  });

  it('o que está sendo preenchido continua lá depois de recarregar', async () => {
    await pagina.fill('#medida-0-0', '10');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Seu João');
    await recarregar();
    assert.equal(await pagina.inputValue('#cliente'), 'Seu João');
    assert.equal(await texto('#area-total'), '80 m²');
  });
});

describe('números digitados como no Brasil', () => {
  /** Digita tecla por tecla, como no celular (o fill() do teste pularia o problema do campo). */
  async function digitar(seletor, conteudo) {
    await pagina.fill(seletor, '');
    await pagina.click(seletor);
    await pagina.keyboard.type(conteudo);
  }

  it('vírgula decimal na medida: 12,5 × 8 = 100 m²', async () => {
    await digitar('#medida-0-0', '12,5');
    assert.equal(await pagina.inputValue('#medida-0-0'), '12,5', 'a vírgula não some');
    assert.equal(await texto('#barra-area'), '100 m² · total');
  });

  it('deslocamento com milhar e centavos', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await digitar('#deslocamento', '1.200,50');
    assert.equal(await texto('#barra-valor'), 'R$ 1.325,30'); // 124,80 + 1.200,50
  });

  it('preço com vírgula na tabela de preços aparece e calcula certo', async () => {
    await irParaAba('precos');
    assert.equal(await pagina.inputValue('[data-preco-do-servico="1"]'), '1,5');
    await digitar('[data-preco-do-servico="0"]', '1,25');
    await irParaAba('orcamento');
    assert.equal(await texto('#barra-valor'), 'R$ 176,00'); // 96 × 1,25 × 1,3 + 20
  });
});

describe('preços', () => {
  it('Pix e telefone aparecem na mensagem', async () => {
    await irParaAba('conta');
    await pagina.fill('#pix', 'cris@pix.com');
    await pagina.fill('#telefone', '(51) 99999-0000');
    const conteudo = await mensagem();
    assert.match(conteudo, /Pix: cris@pix\.com/);
    assert.match(conteudo, /Contato: \(51\) 99999-0000/);
  });

  it('mudar o preço muda o total', async () => {
    await irParaAba('precos');
    await pagina.fill('[data-preco-do-servico="0"]', '2');
    assert.equal(await texto('#total'), 'R$ 269,60'); // 96 × 2 × 1,3 + 20
  });

  it('preços ficam salvos depois de recarregar', async () => {
    await irParaAba('precos');
    await pagina.fill('#valor-minimo', '500');
    await recarregar();
    await irParaAba('orcamento');
    assert.equal(await texto('#barra-valor'), 'R$ 500,00');
  });
});

describe('catálogo de plantas e materiais', () => {
  /** Preço de um item do catálogo na aba Preços (a categoria abre se precisar). */
  async function definirPreco(id, preco) {
    await irParaAba('precos');
    const campo = pagina.locator(`[data-preco-do-item="${id}"]`);
    if (!(await campo.isVisible())) {
      await campo.locator('xpath=ancestor::details').locator('summary').click();
    }
    await campo.fill(preco);
  }

  /** Toca + (ou −) num item, abrindo a categoria se estiver fechada. */
  async function tocar(id, diferenca = 1) {
    const botao = pagina.locator(`[data-mudar-item="${id}"][data-diferenca="${diferenca}"]`);
    if (!(await botao.isVisible())) await botao.locator('xpath=ancestor::details').locator('summary').click();
    await botao.click();
  }

  it('tem o passo Plantas entre Serviço e Extras, com as 5 categorias', async () => {
    await pagina.click('#proximo-passo');
    await pagina.click('#proximo-passo');
    assert.equal(await texto('#titulo-plantas'), 'Vai plantar ou levar material?');
    assert.equal(await pagina.locator('#catalogo-orcamento details').count(), 5);
    assert.match(await texto('#escolhidos'), /Nada escolhido/);
  });

  it('o primeiro + numa grama usa a área medida; com preço, entra no total', async () => {
    await definirPreco('grama-esmeralda', '12,50');
    await irParaPasso(PASSO.PLANTAS);
    await tocar('grama-esmeralda');
    assert.equal(await pagina.inputValue('[data-quantidade-item="grama-esmeralda"]'), '96');
    assert.equal(await texto('#barra-valor'), 'R$ 1.344,80'); // 144,80 + 96 × 12,50
    assert.match(await texto('#escolhidos'), /Grama-esmeralda \(96 m²\)\s*R\$ 1\.200,00/);
  });

  it('item sem preço sai "a combinar" no resumo, na mensagem e na página do cliente', async () => {
    await irParaPasso(PASSO.PLANTAS);
    await tocar('casca-de-pinus');
    await tocar('casca-de-pinus');
    await irParaPasso(PASSO.ENVIAR);
    assert.match(await texto('#detalhamento'), /Casca de pinus \(2 sacos\)\s*a combinar/);
    assert.match(await mensagem(), /\*Produtos:\*\nCasca de pinus \(2 sacos\): a combinar/);
    assert.equal(await texto('#total'), 'R$ 144,80', 'sem preço não muda o total');
  });

  it('digitar a quantidade funciona, e − até zero tira do orçamento', async () => {
    await definirPreco('agapanto', '15');
    await irParaPasso(PASSO.PLANTAS);
    const campo = '[data-quantidade-item="agapanto"]';
    await pagina.locator(campo).locator('xpath=ancestor::details').locator('summary').click();
    await pagina.fill(campo, '3');
    assert.equal(await texto('#barra-valor'), 'R$ 189,80'); // 144,80 + 3 × 15
    await tocar('agapanto', -1);
    await tocar('agapanto', -1);
    await tocar('agapanto', -1);
    assert.equal(await texto('#barra-valor'), 'R$ 144,80');
    assert.match(await texto('#escolhidos'), /Nada escolhido/);
  });

  it('busca sem acento encontra a espécie', async () => {
    await irParaPasso(PASSO.PLANTAS);
    await pagina.fill('#busca-catalogo', 'moreia');
    assert.equal(await pagina.locator('.item-catalogo').count(), 1);
    assert.match(await texto('#catalogo-orcamento'), /Moréia/);
  });

  it('o que foi escolhido fica salvo e volta ao reabrir o orçamento', async () => {
    await definirPreco('agapanto', '15');
    await irParaPasso(PASSO.PLANTAS);
    await tocar('agapanto');
    await tocar('agapanto');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    await pagina.click('#novo');
    await irParaAba('salvos');
    await pagina.click('[data-acao="abrir"]');
    assert.match(await texto('#detalhamento'), /Agapanto \(2 mudas\)\s*R\$ 30,00/);
    await recarregar();
    assert.match(await texto('#detalhamento'), /Agapanto \(2 mudas\)/);
  });

  it('a categoria mostra quantos itens já têm preço enquanto digita', async () => {
    await definirPreco('agapanto', '15');
    assert.match(await texto('details:has([data-preco-do-item="agapanto"]) summary'), /3 de 12 com preço/);
  });
});

describe('copiar chave Pix', () => {
  it('o botão só aparece com Pix configurado e copia só a chave', async () => {
    await irParaPasso(PASSO.ENVIAR);
    assert.equal(await pagina.locator('#copiar-pix').isVisible(), false, 'sem Pix, sem botão');
    await irParaAba('conta');
    await pagina.fill('#pix', 'cris@pix.com');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar-pix');
    assert.equal(await pagina.evaluate(() => navigator.clipboard.readText()), 'cris@pix.com');
    assert.match(await texto('#aviso'), /Chave Pix copiada/);
  });
});

describe('link para o cliente aprovar', () => {
  /** Prepara um orçamento com nome, telefone e Pix e devolve o link que vai na mensagem. */
  async function pegarLink(cliente = 'Dona Lúcia') {
    await irParaAba('conta');
    await pagina.fill('#telefone', '(51) 99999-0000');
    await pagina.fill('#pix', 'cris@pix.com');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', cliente);
    const linha = (await mensagem()).split('\n').find((parte) => parte.includes('#ver='));
    assert.ok(linha, 'a mensagem leva o link');
    return linha;
  }

  /** Abre o link num navegador "do cliente" (sem nada salvo, sem login). */
  async function abrirComoCliente(link) {
    const contextoDoCliente = await navegador.newContext({ viewport: CELULAR, serviceWorkers: 'block' });
    await contextoDoCliente.route(/fonts\.(googleapis|gstatic)\.com/, (rota) => rota.abort());
    const paginaDoCliente = await contextoDoCliente.newPage();
    const erros = [];
    paginaDoCliente.on('pageerror', (erro) => erros.push(erro.message));
    await paginaDoCliente.goto(link);
    await paginaDoCliente.waitForFunction(() => document.documentElement.dataset.pronto === 'cliente');
    return { contextoDoCliente, paginaDoCliente, erros };
  }

  it('o cliente vê o orçamento, sem login, e o Aprovar vai pro WhatsApp do Cristiano com o código', async () => {
    const link = await pegarLink();
    const codigo = (await mensagem()).match(/Orçamento nº ([A-Z0-9]{6})/)?.[1];
    const { contextoDoCliente, paginaDoCliente, erros } = await abrirComoCliente(link);

    assert.equal(await paginaDoCliente.locator('#tela-login').isVisible(), false);
    const paginaInicial = await paginaDoCliente.locator('#tela-cliente').innerText();
    assert.match(paginaInicial, /Para Dona Lúcia/);
    assert.match(paginaInicial, /Corte de grama/);
    assert.doesNotMatch(paginaInicial, /Válido até/);
    assert.equal((await paginaDoCliente.locator('#total-cliente').innerText()).replace(/\u00a0/g, ' '), 'R$ 144,80');

    const aprovar = await paginaDoCliente.getAttribute('#aprovar', 'href');
    assert.ok(aprovar?.startsWith('https://wa.me/5551999990000?text='));
    assert.match(decodeURIComponent(aprovar.split('text=')[1]), new RegExp(`Aprovo o orçamento ${codigo}`));

    const salvoNoCliente = await paginaDoCliente.evaluate(() => Object.keys(localStorage));
    assert.deepEqual(salvoNoCliente, [], 'abrir o link não grava nada no celular do cliente');
    assert.deepEqual(erros, []);
    await contextoDoCliente.close();
  });

  it('nome com HTML aparece como texto, sem executar nada', async () => {
    const link = await pegarLink('<img src=x onerror="window.invadido=1">');
    const { contextoDoCliente, paginaDoCliente } = await abrirComoCliente(link);
    assert.match(await paginaDoCliente.locator('.cliente-para').innerText(), /<img src=x/);
    assert.equal(await paginaDoCliente.evaluate(() => 'invadido' in window), false);
    await contextoDoCliente.close();
  });

  it('link quebrado mostra um aviso em vez do app', async () => {
    const { contextoDoCliente, paginaDoCliente } = await abrirComoCliente(`${enderecoDoApp}#ver=quebrado`);
    assert.match(await paginaDoCliente.locator('#tela-cliente').innerText(), /Não deu para abrir este orçamento/);
    assert.equal(await paginaDoCliente.locator('#tela-login').isVisible(), false);
    await contextoDoCliente.close();
  });
});

describe('voltar do celular (botão/gesto de voltar)', () => {
  it('volta um passo por vez, e avançar de novo funciona', async () => {
    await pagina.click('#proximo-passo');
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '2');
    await pagina.goBack();
    await esperarTransicao();
    assert.equal(await passoVisivel(), '1');
    await pagina.goBack();
    await esperarTransicao();
    assert.equal(await passoVisivel(), '0');
    await pagina.goForward();
    await esperarTransicao();
    assert.equal(await passoVisivel(), '1');
  });

  it('de uma aba, voltar leva para a tela anterior em vez de fechar o app', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await irParaAba('salvos');
    await pagina.goBack();
    await esperarTransicao();
    assert.equal(await texto('#titulo-tela'), 'Extras');
    assert.equal(await passoVisivel(), String(PASSO.EXTRAS));
  });
});
