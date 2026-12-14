# Fluxen Pedidos — instruções para o Claude Code

Leia este arquivo inteiro antes de qualquer tarefa. Depois leia os arquivos da pasta `docs/` na ordem numérica.

## O que é este projeto

**Fluxen Pedidos** é um cardápio digital com sistema de pedidos para restaurantes, hamburguerias, pizzarias, açaiterias e lanchonetes. É um produto da **FLUXEN**, empresa que vende sites, cardápios digitais e agendamentos para comércios de Palhoça e Florianópolis (SC).

Este projeto é primeiro uma **demonstração para vitrine** no site da FLUXEN: precisa funcionar de verdade e impressionar o dono do restaurante em 30 segundos. Depois a mesma base vira projeto real para clientes, ligada ao Supabase.

Ele tem duas partes:
1. **Cardápio do cliente**: o cliente vê o cardápio, monta o carrinho, escolhe entrega, retirada ou mesa, e envia o pedido.
2. **Painel do restaurante**: o dono recebe os pedidos em tempo real, muda o status, gerencia o cardápio e vê o resumo do dia.

Já existe um projeto irmão, o **Fluxen Agendamento**, com a mesma arquitetura. Este segue o mesmo padrão: modo demonstração, várias empresas de exemplo e uma camada de dados que troca para o Supabase.

## Stack (não mude sem perguntar)

- **HTML + CSS + JavaScript puro com ES Modules** (`<script type="module">`). Sem React, sem build, sem npm.
- Site estático publicado na **Vercel** via GitHub, sem configuração.
- **Supabase** (Postgres, Auth, Realtime) só quando o projeto for real. Biblioteca: `@supabase/supabase-js@2` pela CDN jsDelivr.
- Fontes pela CDN (Fontsource no jsDelivr ou Google Fonts).
- Sem frameworks de CSS. CSS próprio com variáveis.

## Regra principal: modo demonstração primeiro

- Se `SUPABASE_URL` e `SUPABASE_ANON_KEY` em `js/config.js` estiverem vazios, o app roda em **modo demonstração**: dados de exemplo em memória e pedidos salvos no `localStorage`, sempre dentro de `try/catch`.
- Todo acesso a dados passa por **uma única interface** (`js/api/index.js`), que escolhe entre `api-local.js` e `api-supabase.js`. As telas nunca falam com o Supabase ou com o `localStorage` diretamente.
- As duas implementações têm exatamente os mesmos métodos e formatos de retorno. Veja `docs/03-banco-de-dados.md`.
- O modo demonstração simula o tempo real entre abas com o evento `storage`. Um pedido feito numa aba aparece no painel aberto em outra aba.

## Estrutura de pastas

```
index.html            cardápio do cliente (rota padrão)
painel.html           painel do restaurante (login + gestão)
pedido.html           acompanhamento do pedido pelo cliente (?codigo=...)
css/
  base.css            variáveis, reset, tipografia, botões, inputs
  cardapio.css        estilos do cardápio e do carrinho
  painel.css          estilos do painel
js/
  config.js           URL/chave do Supabase, fuso, opções gerais
  utils.js            formatação de moeda, datas, escape de HTML, máscara de telefone
  estado.js           carrinho e estado da tela do cliente
  api/
    index.js          exporta a api certa (local ou supabase)
    api-local.js      modo demonstração
    api-supabase.js   modo real
    seed.js           dados de exemplo dos 3 restaurantes
  cardapio/           telas do cliente (lista, produto, carrinho, checkout, sucesso)
  painel/             telas do painel (login, pedidos, cardapio, configuracoes, resumo)
  pedido/             página de acompanhamento
supabase/
  schema.sql          tabelas, RLS, funções e seed (etapa de Supabase)
assets/img/           imagens dos produtos de exemplo (se houver)
docs/                 especificação: leia antes de programar
```

Pode criar arquivos dentro dessas pastas conforme precisar. Não crie pastas novas na raiz sem perguntar.

## Regras de código

- Textos da interface em **português do Brasil**. Nomes de variáveis e funções também em português quando fizer sentido (`carrinho`, `adicionarItem`, `pedidos`), seguindo o projeto irmão.
- **Segurança:** todo texto vindo de dados (nome de produto, nome de cliente, observação) passa por `esc()` antes de entrar em HTML, ou usa `textContent`.
- **Preços:** no modo real, o preço final do pedido é **sempre recalculado no servidor** (função `criar_pedido`). O navegador só mostra a estimativa. Nunca confie no total enviado pelo cliente.
- **Dinheiro:** trabalhe em centavos (inteiros) no JS para evitar erro de arredondamento. Formate com `Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'})`.
- **Fuso:** America/Sao_Paulo (-03:00). Use `Intl.DateTimeFormat` com `timeZone` para exibir horas.
- **Mobile first:** 90% dos clientes pedem pelo celular. Teste sempre em 390px de largura. Botões com pelo menos 44px de altura.
- Acessibilidade básica: `aria-label` em botões só com ícone, foco visível e contraste bom.
- `prefers-reduced-motion` desliga as animações.
- Funções pequenas, um arquivo por tela. Sem dependências novas sem perguntar.

## Como trabalhar

- Siga as etapas de `docs/05-etapas.md`, **uma por vez**. Ao terminar cada etapa, pare, resuma o que foi feito e espere a aprovação antes da próxima.
- Antes de começar uma etapa, mostre um plano curto (arquivos que vai criar ou alterar).
- Para testar localmente, rode um servidor simples na raiz (`npx serve .` ou `python -m http.server 8000`). ES Modules não funcionam abrindo o arquivo direto pelo `file://`.
- Depois de cada etapa, confira no navegador: sem erros no console, funcionando em 390px e em 1280px.
- Se algo na especificação estiver ambíguo, pergunte em vez de inventar.

## O que NÃO fazer

- Não adicionar React, Vue, Tailwind, bundlers ou `package.json` com dependências.
- Não usar a chave `service_role` do Supabase em nenhum arquivo do site.
- Não colocar pagamento online real (Pix automático, cartão) nesta versão. O pagamento é informado no pedido e feito na entrega ou retirada. Pix online fica para depois (ver `docs/01-visao-geral.md`).
- Não usar `alert()`, `confirm()` ou `prompt()`. Faça diálogos na própria página.
- Não inventar avaliações, depoimentos ou números de clientes reais na demonstração.
