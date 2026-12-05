# Revisão local do Plumaris

Abra [o sistema de revisão](http://127.0.0.1:5173/). O formulário inicial oferece login e cadastro em português. O perfil retornado pelo servidor determina a área que será aberta.

## Acessos neste computador

| Perfil | Usuário de demonstração | Primeira tela |
|---|---|---|
| Adotante de casa | `casa@demo.plumaris.invalid` | Descoberta, com preferência por gatos de 2 a 4 anos |
| Adotante de apartamento | `apartamento@demo.plumaris.invalid` | Descoberta, com pequenos antes de médios |
| Casa de adoção | `ipe@demo.plumaris.invalid` | Meus animais, do Abrigo do Ipê |
| Casa de adoção | `sol@demo.plumaris.invalid` | Meus animais, da Casa do Sol |
| Administrador | `admin@demo.plumaris.invalid` | Painel geral |

A senha de demonstração está em `acessos-locais.txt`, na raiz do clone. O script `demonstracao.ps1` gera a senha nesta máquina. As contas criadas pelo cadastro público usam o usuário e a senha escolhidos pela própria pessoa.

## Conferir o contato

1. Entre como adotante e escolha **Gostei** em um cartão. A confirmação identifica o animal e o abrigo. **Voltar** mantém o cartão na mesma posição.
2. Escolha **Gostei → Confirmar interesse**. O servidor registra a confirmação e devolve o contato do abrigo vinculado ao animal. **Copiar número** mostra **Número copiado**. **Continuar vendo animais** retoma a fila.
3. Troque para **Grade**, escolha um animal de outro abrigo e repita. Na demonstração, Caju pertence ao Abrigo do Ipê e Aurora à Casa do Sol. Use **Ver mais animais** para percorrer as páginas. Para encontrar rapidamente os dois registros, o administrador pode procurá-los por nome.

A página da descoberta traz até 12 animais por resposta e carrega as referências das fotos desses animais em lote. O cursor combina prioridade do porte, pontuação das preferências e ID. As decisões ficam no MySQL. Os interesses históricos continuam nos relatórios. O telefone só é liberado quando o próprio adotante confirma. O interesse mantém o animal disponível para as outras pessoas.

## Pesquisa aplicada à interface

- O Adopta destaca um retrato no celular. No Plumaris, o cartão tem foto vertical, nome e idade juntos e ações de decisão ao alcance do polegar. O login no celular traz o formulário diretamente. Na versão desktop, usa o retrato de Yumí, da Casa Pamala, que já fazia parte do repositório. Foram examinadas as larguras de 360 e 1440 pixels. [Adopta](https://www.adopta.com.br/)
- A grade do Amigo Não se Compra aproxima foto, nome e informações de identificação. O Adote Petz explicita o papel da ONG no processo. Essas referências orientaram a grade e o texto da confirmação. A página do Adote Petz pôde ser consultada em texto, mas negou acesso ao Chrome local nas duas larguras testadas. [Amigo Não se Compra](https://www.amigonaosecompra.com.br/) · [Adote Petz](https://www.adotepetz.com.br/quero-adotar)
- A marca da pluma, o verde-musgo e a fonte Atkinson Hyperlegible Next vêm do projeto. A descoberta usa nomes em serifada, com texto fora da foto. O painel administrativo abre com busca e filtros. As áreas de cada perfil carregam sob demanda. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Agent Skills](https://github.com/vercel-labs/agent-skills)
- A leitura do código de `react-swipeable` (licença MIT) orientou a distinção entre deslocamentos horizontal e vertical. A implementação usa Pointer Events, `touch-action: pan-y` e botões nativos. A primeira imagem recebe prioridade. As miniaturas têm dimensões reservadas e carregamento progressivo. [Implementação de referência](https://github.com/FormidableLabs/react-swipeable/blob/main/src/index.ts) · [W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) · [web.dev](https://web.dev/articles/browser-level-image-lazy-loading)
- O cadastro do abrigo oferece câmera, galeria e prévia. As fotos são reduzidas antes do envio e gravadas com o suporte JPEG/PNG existente. O servidor gera variantes de até 420 e 900 pixels no maior lado. O cache no MySQL identifica a versão da foto. Para URLs históricas, o cliente HTTP do backend permite resolver endereços públicos e limitar tempo, conexões e bytes por foto. O cliente HTTP Apache acrescentou aproximadamente 2,28 MB ao JAR do servidor. O frontend de produção usa as dependências que o projeto já tinha. Playwright foi adicionado às dependências de desenvolvimento para os testes. [Captura de imagens no navegador](https://web.dev/articles/media-capturing-images)

## Desempenho medido

Build de produção com Node 24.11.1 e Vite 8.3.1. O primeiro build do commit original `3910150` informou 94,26 kB gzip no console do Vite. Para a comparação abaixo, os dois builds foram medidos com o mesmo método, somando cada arquivo JavaScript de entrada e de `modulepreload` uma vez, comprimido com `node:zlib.gzipSync` padrão.

| JavaScript inicial | Original | Revisão local |
|---|---:|---:|
| Bytes gzip | 93.400 | 76.852 |
| Variação | | −17,7% |

Fotografias ao abrir a descoberta com o adotante de casa, em Chrome 158.0.8127.108, DPR 1, sem limitação de rede, antes de rolar a página. Cada medição usou um contexto novo, sessão autenticada pela API e cache do navegador desabilitado pelo protocolo do Chrome. O cache de variantes do servidor podia estar aquecido. Os bytes transferidos incluem cabeçalhos. Os tamanhos do corpo contam apenas as imagens exibidas pela página.

| Janela | Cartões, imagens / corpo / transferência | Grade, imagens / corpo / transferência |
|---|---:|---:|
| 360 × 800 | 1 / 107.506 B / 107.776 B | 11 / 192.378 B / 194.841 B |
| 768 × 1024 | 1 / 107.506 B / 107.776 B | 9 / 160.957 B / 162.982 B |
| 1440 × 900 | 1 / 107.506 B / 107.776 B | 11 / 192.378 B / 194.841 B |

O painel original abria em estatísticas. As medições de cartões e grade correspondem às duas visualizações implementadas. Na grade, as requisições observadas foram de variantes de 420 pixels. Em 360 pixels, o navegador também dispensou o download da foto de capa do login.

## Validações realizadas

- Os 50 testes Maven passaram, incluindo as suítes que criam bancos MySQL isolados. O build de produção e o ESLint do frontend passaram.
- O teste ponta a ponta fez cadastro público de adotante e abrigo, login de administrador, ajuste de escolhas incompatíveis, retorno à etapa anterior e edição posterior da moradia e das preferências. Percorreu todas as páginas para conferir moradia, prioridade de gatos adultos, desempate e ausência de saltos após passar animais.
- A inspeção das respostas do feed e a tentativa de consultar diretamente o contato antes da confirmação verificaram o sigilo do telefone. Foram exercitados cancelamento, falha de rede, nova tentativa, confirmações simultâneas, atualização da página e troca de modo. No MySQL, cada par adotante–animal testado tinha uma única confirmação.
- Duas fotos foram enviadas pelo formulário, incluindo uma horizontal. O animal com nome longo e peso ausente apareceu no abrigo correto, no feed e no painel administrativo. A outra casa de adoção recebeu recusa ao tentar alterar a disponibilidade ou consultar a foto pela gestão.
- Nos três tamanhos, verificamos ausência de rolagem horizontal do documento e foto vertical no cartão. Conferimos rolagem vertical por toque, gesto curto, gesto de curtir, uso pelo teclado, foco ao abrir e fechar diálogos, posição da grade ao fechar detalhes e os controles na falta de foto. O modo de movimento reduzido desativou a transição do arraste.
- A verificação automatizada de acessibilidade com axe não apontou violações nas regras WCAG A/AA exercitadas no login em duas larguras, nos cartões, na grade e na confirmação. O teste de envio usou o seletor de arquivos com fotos reais do projeto. A abertura da câmera física de um telefone permanece sem teste.
- A configuração passou em `docker compose config -q`. O Docker Desktop deste computador encerrou ao iniciar o serviço `dockerInference`. A execução de ponta a ponta usou o backend Spring Boot, MySQL 8.4.13 nativo e o frontend Vite no Windows. A revisão usa um diretório de dados próprio. O script 12 foi aplicado sobre a carga já existente e reaplicado durante os testes.

## Executar de novo

As decisões da rodada seguinte estão na [pesquisa de design e paridade funcional](PESQUISA-DESIGN.md).

Nesta máquina, rode `.\iniciar-revisao.ps1` na raiz do clone para reabrir a instância nativa preparada. Ela usa as portas 5173, 8080 e 3307. As instruções para bancos novos e para migração de volumes existentes estão no [README](README.md).

Para repetir os testes de navegador, use Google Chrome instalado e uma instância de demonstração para testes. A suíte cria animais, contas e decisões. Durante a revisão ficou disponível uma base de testes separada na porta 5174. Execute os comandos abaixo na pasta `frontend`.

```powershell
npm run lint
npm run build
$env:PLUMARIS_E2E_URL = 'http://127.0.0.1:5174'
npm run test:e2e
$env:PLUMARIS_E2E_URL = 'http://127.0.0.1:5173'
node e2e/medir.mjs
```

Para recriar uma instância de teste via Docker Compose, defina `COMPOSE_PROJECT_NAME=plumaris-validacao`, `MYSQL_PORT=3317`, `API_PORT=8082` e `FRONTEND_PORT=5174` em um terminal com essas portas livres. Rode `docker compose up --build -d` e `.\demonstracao.ps1` nesse terminal. Os testes Maven com MySQL aceitam `PLUMARIS_TEST_MYSQL_URL` no formato `jdbc:mysql://127.0.0.1:3317`, usuário e senha nas variáveis `PLUMARIS_TEST_MYSQL_USER` e `PLUMARIS_TEST_MYSQL_PASSWORD`. Execute `.\mvnw.cmd verify` na pasta `backend`.
