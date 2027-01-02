# 68 — E2E: um só `visit`, que cobre "Frame load interrupted"

Issue: #68 · Design: não muda (só testes)

## Objetivo

Os testes e2e deixam de falhar no WebKit quando a recarga do Next interrompe um `page.goto`, qualquer que seja a mensagem do erro. O código que trata isso passa a existir num lugar só.

## Causa

1. O teste salva um gasto e volta para a home, que aparece antes de a requisição de dados terminar.
2. O `page.goto` aborta essa requisição, e o Next responde com um carregamento completo de "/".
3. Esse carregamento interrompe o `goto`. A mensagem depende do momento:
   - **Antes de a resposta do `goto` chegar:** "interrupted by another navigation", escrita pelo Playwright.
   - **Junto com a resposta:** "Frame load interrupted", escrita pelo próprio WebKit. O Playwright só a repassa.

O `visit` só reconhece a primeira.

### Medição

Com o WebKit da imagem oficial do Playwright 1.64.1, a versão do projeto:

| Cenário                                                             | `goto` | "another navigation" | "Frame load interrupted" |
| ------------------------------------------------------------------- | ------ | -------------------- | ------------------------ |
| Página mínima, com a recarga no instante em que a resposta chega    | 910    | 447                  | 19                       |
| Página mínima, sem a recarga (controle)                             | 303    | 0                    | 0                        |
| O app (build de produção): salvar um gasto e abrir Estabelecimentos | 126    | 2                    | 0                        |

- Nos 19 casos, um segundo `goto` funcionou.
- No app, o registro das requisições mostrou a sequência acima: dados de "/" abortados, `goto` cancelado e carregamento completo de "/".
- **O que não foi visto:** a mensagem nova no app, fora do CI. O CI não guardou o trace daquela falha. A ligação com ela vem da página mínima, do mesmo ponto do teste e da mesma mensagem.

## Comportamento

- O `visit` de `e2e/helpers.ts` tenta de novo quando o erro contém "interrupted by another navigation" ou "Frame load interrupted".
- O limite continua em 3 tentativas. Na terceira, o erro aparece no teste.
- Qualquer outro erro aparece na hora, sem nova tentativa.
- Os cinco arquivos com cópia importam o helper: `subscriptions-screen`, `counterparties-screen`, `invoices`, `reconcile` e `onboarding`. As cópias são idênticas ao helper, linha por linha; só os comentários variam.

## Critérios de aceite

- [ ] CA1 — O `visit` tenta de novo em cada uma das duas mensagens, e termina bem se a tentativa seguinte funcionar.
- [ ] CA2 — Com a interrupção em todas as tentativas, o `visit` para na terceira e lança o erro.
- [ ] CA3 — Outro erro (ex.: conexão recusada) é lançado na primeira tentativa.
- [ ] CA4 — A função `visit` e os textos das mensagens só existem em `e2e/helpers.ts`.
- [ ] CA5 — Nenhum teste removido, pulado ou enfraquecido: os de hoje continuam na lista do Playwright.
- [ ] CA6 — Lint e `format:check` passam, e o e2e passa no Chromium e no WebKit do CI sem teste instável por essa causa.

CA1 a CA3 ficam em `e2e/helpers.spec.ts`, com uma página falsa que devolve os erros.

## Casos de borda

- O WebKit também pode usar "Frame load interrupted" quando uma navegação é recusada por outro motivo. Se ela se repetir, o erro aparece na terceira tentativa.

## Decisões

- **Testar com uma página falsa.** A mensagem nova só apareceu em 2% das tentativas, mesmo com o momento forçado. Um teste com o navegador real oscilaria.
- **Comparar o texto das mensagens.** O Playwright não oferece um código para esse erro.

## Em aberto

- **Os `page.goto` diretos logo depois do cadastro ou de salvar** (em `cards`, `accounts`, `transfers`, `register` e outros) correm o mesmo risco, porque também saem da home recém-aberta. Nenhum falhou por isso nas 9 rodadas de CI conferidas. Proposta: trocá-los por `visit` nesta task. O de `errors.spec.ts:11` fica, porque usa a resposta do `goto`.

## Fora do escopo

- Mudar o app ou o Next.
- `transactions-list.spec.ts:94`, instável no WebKit por outra causa: o clique em "Mês anterior" esgota o tempo, e no registro um aviso (toast) está na frente do botão.
