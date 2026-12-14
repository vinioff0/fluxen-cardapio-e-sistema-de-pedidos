# Fluxen Pedidos

Cardápio digital com sistema de pedidos para restaurantes, hamburguerias, pizzarias e açaiterias, um produto da **FLUXEN**.

> **Status:** projeto montado, ainda não desenvolvido. A especificação completa está em `docs/` e as instruções para o Claude Code estão em `CLAUDE.md`.

## Como começar no Claude Code

1. Abra esta pasta no Claude Code (no terminal, no VS Code ou no Antigravity).
2. O Claude Code lê o `CLAUDE.md` automaticamente. Para começar, cole:

   > Leia o CLAUDE.md e todos os arquivos de docs/. Faça a Etapa 1 de docs/05-etapas.md. Mostre o plano antes de começar.

3. Ao final de cada etapa, teste, aprove e cole o prompt da próxima (estão todos em `docs/05-etapas.md`).

## Para testar localmente

O projeto usa ES Modules, então precisa de um servidor simples, não dá para abrir o arquivo direto:

```
npx serve .
```
ou
```
python -m http.server 8000
```

Depois abra `http://localhost:3000` (serve) ou `http://localhost:8000` (python).

## Documentos

| Arquivo | Conteúdo |
|---|---|
| `CLAUDE.md` | Regras, stack e estrutura (o Claude Code lê primeiro) |
| `docs/01-visao-geral.md` | Objetivo, público, escopo do MVP e critérios de pronto |
| `docs/02-funcionalidades.md` | Todas as telas e fluxos (cliente, acompanhamento e painel) |
| `docs/03-banco-de-dados.md` | Modelo de dados, interface da API e segurança no Supabase |
| `docs/04-design.md` | Tipografia, cores, componentes e responsivo |
| `docs/05-etapas.md` | As 8 etapas, com os prompts prontos |
| `docs/06-dados-de-exemplo.md` | Cardápios dos 3 restaurantes fictícios da demo |

## Publicar

Depois da Etapa 7: suba a pasta num repositório do GitHub e importe na Vercel (site estático, sem build).
