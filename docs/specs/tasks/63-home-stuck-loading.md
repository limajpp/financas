# 63 — Home: o texto de carregamento fica preso junto do conteúdo

Issue: #63 · Design: [Anti-metas](../v1-design.md#anti-metas-o-que-faz-o-joão-largar-o-app)

## Objetivo

Quem entra na home por um link, pelo menu ou depois de salvar nunca vê o texto de carregamento junto do conteúdo pronto. Hoje, às vezes, aparecem "Olá" acima de "Olá, Ana Teste" e "Carregando o resumo do mês…" acima do resumo, até recarregar a página.

## Causa

1. A pessoa salva um lançamento e volta para a home, que abre com os textos de carregamento.
2. Ela sai antes de a home terminar de carregar, por exemplo para registrar outro gasto.
3. Com `cacheComponents`, o Next guarda a home escondida (`<Activity>`), e os dados chegam com ela oculta.
4. O React mostra o conteúdo, mas às vezes não remove os textos de carregamento. No registro de uma falha, a remoção estava marcada na árvore do React, mas não tinha sido feita na página.
5. Na visita seguinte, a mesma home volta, com as sobras.

O defeito está no React que vem dentro do Next, e não no nosso código. O Next 16.5.3 também tem.

### Medição

Um script fez esse caminho no build de produção, no Chromium, com as respostas do servidor atrasadas e entregues em pedaços:

| Versão                         | Visitas | Com sobras |
| ------------------------------ | ------- | ---------- |
| Atual (Next 16.4.6)            | 575     | 22         |
| Next 16.5.3                    | 45      | 1          |
| Atual, com a correção proposta | 599     | 0          |

Em Lançamentos, Faturas e Contas, com um caminho parecido, foram 0 em 293. Essas telas têm um só bloco de carregamento, e a home tem cinco.

## Comportamento

- **Entrar na home por um link, pelo menu ou depois de salvar** monta a home de novo, em vez de reaproveitar a que estava escondida. As sobras vão embora com a tela antiga.
- **Voltar e avançar do navegador** continuam trazendo a tela como estava, enquanto o Next ainda a guarda. Por isso, **pelo voltar as sobras ainda podem aparecer** (ver "Resultado").
- **Trocar de mês** (`?mes=`) continua sem remontar a tela.
- Nada muda na aparência: hoje a volta à home já mostra os textos de carregamento enquanto os dados chegam.

### Como

> Substituído pelo [ajuste](#ajuste-remontar-também-no-voltar): não usa mais o `bfcacheId`.

Um componente de cliente pequeno, `FreshOnVisit`, envolve o conteúdo da home e usa o `useRouter().bfcacheId` do Next como `key`. Esse identificador muda numa navegação nova e se mantém no `refresh()`, na troca de parâmetros e, enquanto o Next guarda a tela, no voltar/avançar.

## Critérios de aceite

- [x] CA1 — Ao sair da home e entrar de novo por um link, a tela é montada de novo (e2e, no Chromium e no WebKit: um elemento marcado na primeira visita não existe na segunda).
- [x] CA2 — No voltar do navegador, a home é a mesma de antes (e2e, com o mesmo elemento marcado). **Substituído pelo CA6.**
- [x] CA3 — Trocar de mês não monta a tela de novo (e2e).
- [x] CA4 — O script da medição, repetido na versão final ao lado da atual e com a mesma carga, em pelo menos 200 visitas de cada: nenhuma sobra na final, e pelo menos uma na atual, para provar que o teste pega o defeito. Os números ficam nesta spec.
- [x] CA5 — A suíte e2e completa, sem novas tentativas, não falha por "Olá" duplicado (no Chromium; no CI, que cobre o WebKit, há novas tentativas).

## Casos de borda

- Sair e voltar várias vezes seguidas, antes de a home carregar.
- Voltar para a home depois de salvar offline: o aviso da fila continua aparecendo, porque fica no layout, fora da home.

## Decisões

- **Só na home.** O defeito não apareceu nas outras telas medidas. A de registro depende de ser guardada entre visitas.
- **(Substituída pelo ajuste)** **`bfcacheId`, apesar de o Next o recomendar só como último recurso.** As alternativas que ele sugere servem para limpar formulários, e aqui o que sobra é do próprio React.
- **Não subir para o Next 16.5.3 por causa disto:** ele tem o mesmo defeito.
- **O teste automático confere a remontagem, e não o defeito em si,** que depende de milissegundos e só aparece em cerca de 4% das visitas, mesmo forçado.
- **A nota da task 26 sobre o "Olá" duplicado será corrigida:** ela diz que dura um quadro, e dura até recarregar.

## Fora do escopo

- Corrigir o React ou o Next, ou relatar o defeito a eles.
- Mudar os textos de carregamento.

## Resultado

O mesmo script, com a versão final e a `develop` rodando lado a lado:

| Caminho de volta à home | `develop` | Com a correção |
| ----------------------- | --------- | -------------- |
| Por um link (CA4)       | 11 em 246 | 0 em 276       |
| Pelo voltar             | 6 em 118  | 8 em 113       |

- **As sobras não somem sozinhas:** todas continuavam na tela 10 segundos depois.
- **O voltar continua como hoje.** Ele traz a mesma tela, como pede o CA2, e com ela as sobras. Resolver também esse caminho exige remontar a home no voltar, ou seja, mudar o CA2. O João decidiu mudar: ver o [ajuste](#ajuste-remontar-também-no-voltar).
- **E2e completo no Chromium:** 71 de 71, sem novas tentativas. O teste desta task falhava antes da correção.

## Revisão

O revisor (Opus, effort high) aprovou com nits, sem bloqueios. Corrigido:

- **A spec prometia mais do que a correção entrega:** o caminho do voltar foi medido e está descrito acima.
- **O e2e podia falhar com um clique antes da hidratação, ou passar por causa de um carregamento completo da página.** Agora espera o React e confere que a página é a mesma.
- **"Fica igual no voltar/avançar" tinha exceções:** o Next guarda poucas telas, e um `refresh()` em outra tela as descarta. O texto foi ajustado.

## Ajuste: remontar também no voltar

Pedido do João depois do primeiro PR (#64). **Substitui o CA2**, a parte do voltar em "Comportamento" e a decisão sobre o `bfcacheId`. O resto da spec continua valendo.

### Comportamento

- **Toda vez que a home reaparece,** por link, menu, depois de salvar ou pelo voltar/avançar, a tela é montada de novo. As sobras somem em todos os caminhos.
- **No voltar, a rolagem fica onde estava,** e o texto de carregamento não pisca quando a home já tinha carregado.
- **O que se perde no voltar:** o que a pessoa abriu na home, como "Ver todas as categorias" e "Ver os números", volta fechado. Se a página fica mais curta por isso, a mesma rolagem mostra outro ponto dela. O gráfico de evolução é desenhado de novo, no mesmo espaço.
- **Trocar de mês** continua sem remontar.

### Como

O `FreshOnVisit` deixa de usar o `bfcacheId`. O React roda a limpeza dos efeitos quando o Next esconde a tela e roda os efeitos de novo quando ela reaparece. Um `useLayoutEffect` percebe a volta e troca a `key` antes de o navegador pintar a tela.

### Medição do protótipo

Mesmo script, as três versões lado a lado. A `develop` já tem a correção do PR #64:

| Caminho de volta à home | `develop` | A: remonta ao reaparecer | B: remonta ao esconder |
| ----------------------- | --------- | ------------------------ | ---------------------- |
| Pelo voltar             | 7 em 252  | 0 em 254                 | 0 em 249               |
| Por um link             | 0 em 202  | 0 em 200                 | 0 em 195               |

Com a home carregada e a tela de celular no Chromium, as três mantiveram a rolagem no voltar (6 de 6) e nenhuma piscou texto de carregamento.

### Critérios de aceite

- [x] CA6 (substitui o CA2) — No voltar do navegador, a home é montada de novo (e2e, no Chromium e no WebKit, com o elemento marcado).
- [x] CA7 — No voltar, a rolagem fica onde estava (e2e, na tela de celular, no Chromium e no WebKit).
- [x] CA8 — A medição, repetida na versão final ao lado da `develop`, em pelo menos 200 visitas de cada pelo voltar e pelo link: nenhuma sobra na final, e pelo menos uma na `develop` pelo voltar.
- [x] CA1, CA3 e CA5 continuam passando.

### Decisões

- **Forma A, e não B.** As duas zeraram o defeito. A forma B monta a tela nova ainda escondida, e dados que cheguem nessa hora poderiam, em tese, repetir o problema. Na A, só a tela antiga recebe dados escondida, e ela é descartada.
- **Um mecanismo só.** O `bfcacheId` fica desnecessário, e saímos de uma API que o Next recomenda só como último recurso.

### Resultado

| Caminho de volta à home | `develop` | Versão final |
| ----------------------- | --------- | ------------ |
| Pelo voltar             | 14 em 315 | 0 em 317     |
| Por um link             | 0 em 228  | 0 em 229     |

E2e completo no Chromium: 72 de 72, sem novas tentativas. O teste do CA6 falhava antes da mudança. O WebKit roda no CI.

### Revisão

O revisor (Opus, effort high) aprovou com nits, sem bloqueios. Corrigido:

- **O teste do CA7 podia passar por causa de um carregamento completo da página.** Agora espera o React, confere que a rolagem zerou no registro e que a página é a mesma.
- **O teste do CA3 podia oscilar no servidor de dev,** onde o Strict Mode monta a home mais uma vez ao carregar.
- **A spec** tinha partes antigas que contradiziam o ajuste, e não dizia o que acontece com a rolagem quando algo estava aberto.
