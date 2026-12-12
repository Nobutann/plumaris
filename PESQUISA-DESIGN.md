# Pesquisa de design do Plumaris

Revisão de 5 de dezembro de 2026. As duas tarefas investigadas foram encontrar um cadastro pelo celular e comparar a oferta de animais entre centros e raças. A referência funcional foi a `main` do GitHub no commit `3910150`. A pesquisa consistiu em examinar documentação, um componente público e a interface do projeto. A validação foi técnica, sem sessões de usabilidade com usuários.

## O que a pesquisa mudou

| Pergunta | Observação | Decisão no Plumaris |
| --- | --- | --- |
| Qual centro tem mais animais? | A consulta devolvia centros em ordem alfabética. O ONS recomenda ordenar por magnitude quando a pergunta envolve comparação. | O gráfico apresenta todos os centros do maior acervo para o menor. Empates ficam em ordem alfabética. A quantidade total e a divisão por disponibilidade continuam legíveis em texto. [ONS, ordenação de gráficos](https://service-manual.ons.gov.uk/data-visualisation/guidance/ordering-in-charts) |
| Quais raças concentram procura ou oferta? | O número de preferências explícitas e o de animais disponíveis medem coisas diferentes. Um centro pode ter mais animais disponíveis de uma raça com pouca procura. | O leitor pode alternar entre maior procura, maior oferta e nome. As séries mantêm a mesma escala a partir de zero. A procura representa as pessoas que indicaram a raça nas preferências. [ONS, gráficos de barras](https://service-manual.ons.gov.uk/data-visualisation/chart-types/bar-charts) |
| Como comparar espécies e idades numa tela estreita? | Os gráficos em colunas repartiam a largura entre vários rótulos. As faixas de idade já tinham uma sequência natural. | As barras horizontais dão uma linha a cada categoria, com o valor na mesma linha e escala comum dentro do gráfico. As faixas etárias mantêm sua sequência. [ONS, eixos e escalas](https://service-manual.ons.gov.uk/data-visualisation/guidance/axes-and-gridlines) |
| Como identificar o abrigo e a situação de um animal no celular? | A tabela do diretório repetia a apresentação desktop. O USWDS propõe empilhar campos de diretórios e manter os rótulos visíveis. Examinei o exemplo Twig no GitHub para conferir a associação entre cabeçalhos e células. | No celular, cada registro reúne o nome, os campos rotulados e as ações. No desktop, a tabela mantém suas colunas. O componente usa HTML e CSS do projeto. [Guia do USWDS](https://designsystem.digital.gov/components/table/) · [Implementação no GitHub](https://github.com/uswds/uswds/blob/029d6d792241b3b4107a630590a27ee951a152b5/packages/usa-table/src/usa-table--stacked/usa-table--stacked.twig) · [W3C, cabeçalhos de tabela](https://www.w3.org/WAI/tutorials/tables/two-headers/) |
| Como perceber o efeito de um filtro? | No celular, quatro controles precediam a primeira linha. O Carbon reúne busca e filtros junto dos dados. | A busca permanece visível. No celular, os demais filtros se expandem sob demanda e o botão indica quantos estão ativos. O contador informa quantos registros da coleção correspondem à consulta. A barra de disponibilidade considera os animais exibidos. O controle de limpeza restaura a coleção da aba. [Carbon, tabelas de dados](https://carbondesignsystem.com/components/data-table/usage/) |

## Preservação funcional

As seis áreas da gestão original seguem acessíveis pelo perfil de administrador em **Gestão e relatórios**. A navegação cobre Painel, Animais, Raças, Centros, Preferências e Relatórios. A revisão alterou a apresentação dos dados no frontend. O painel e os gráficos usam as respostas existentes da API. Os 15 relatórios e operações originais continuam no seletor, incluindo conclusão de adoção, redistribuição e histórico de interesses.

## Conferência

- Em Chrome a 360 × 800 no tema escuro e 1440 × 900 no tema claro, o teste abriu as seis áreas e selecionou as 15 opções de relatório. Conferiu as três ordenações de raças e o ranking de centros com a resposta da API. No celular, o primeiro registro ficou visível com os filtros recolhidos.
- A consulta administrativa passou pelos estados com dados, filtrado e vazio e recuperou a lista completa após a limpeza. A verificação automática com axe passou no diretório nas duas larguras.
- Os 50 testes do backend passaram, incluindo os que usam MySQL. No navegador, a suíte de adoção cobriu cadastro, ampliação das fotos, arraste, confirmação do interesse, telefone, gestão do abrigo e alternância de tema. A compilação e o lint do frontend passaram.
- A verificação de navegação nos relatórios abriu cada opção sem submeter operações administrativas como redistribuir animais e concluir adoções.

## Revisão com as referências das imagens

| Referências | Decisão aplicada |
| --- | --- |
| [HorizonX](https://horizonx.so/) · [affectUI](https://www.affectui.com/docs/accessibility) | Manter os componentes e as cores do Plumaris. Reutilizar o foco por teclado, os botões de decisão e a preferência de movimento reduzido. |
| [Inspora](https://www.inspora.design/info) · [Landbook](https://land-book.com/) · [SaaSpo](https://saaspo.com/) | Preservar a composição do login com as fotos das quatro casas e a ação Entrar em destaque. A seleção de conteúdo mantém os animais reais do projeto em primeiro plano. |
| [Bencho](https://bencho.dev/) · [60fps, gesto de deslizar](https://60fps.design/shots/julienne-swipe-cards-interaction) | Durante o arraste, indicar a direção e o momento em que soltar executará a ação. O cartão só sai após a resposta do servidor. Soltar à direita abre a confirmação de interesse. |
| [BoardUI](https://www.boardui.com/) | Mostrar quantos animais do abrigo correspondem aos filtros, usando a mesma coleção exibida na tela. |
| [Footer](https://www.footer.design/) | Usar um rodapé de duas ações úteis, com acesso aos créditos das fotografias e ao repositório do projeto. |

A revisão aplicou a skill `evitar-ai-slop` para avaliar o resultado pela tarefa, pelos estados de erro e pelos controles de teclado. A galeria pública preserva a troca automática de seis segundos.
