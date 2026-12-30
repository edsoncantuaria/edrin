# Identidade: Duas Vias

Formulário em duas vias: a branca é de quem emite, a lilás é a cópia do cliente, separadas por picote. Fonte dos tokens: `design/tokens.json`.

- Cor: lilás `#C4B8F5`, lilás suave `#F1EDFF`, tinta `#28243D`, fundo `#F4F4F8`; temas automático, claro e escuro.
- Tipografia: Lexend nos títulos, Albert Sans na interface, números tabulares. Os PDFs usam Hanken Grotesk.
- Forma: raio 8px em controles e 12px em painéis; sombra só em camadas flutuantes.
- Navegação: barra lateral com grupos (trilho no editor, compacta no tablet), gaveta no celular, conta no menu do avatar.
- Ícones: IBM Carbon (Apache-2.0).
- Marca: duas folhas sobrepostas com a letra E. Gerada por `npm run logo`.
- Movimento: somente transform e opacity, desligado com redução de movimento.
- PDF: versões enviadas antes desta identidade continuam renderizando com as cores originais.

As seções abaixo são registro histórico de identidades anteriores.

---
# Identidade — renovação 17/42 (21/12/2026)

Mesa de fechamento: ardósia azulada profunda `#182230` na faixa superior e na landing, papel frio acinzentado `#EEF1F5` no trabalho, folha A4 branca central, cobalto contido `#1D4ED8` em ação primária/foco/aceite (verde só pago/aceito, âmbar só vencimento próximo, vermelho só erro/vencido). DM Sans Variable (@fontsource-variable, peso máximo 600, números tabulares), raio 4–6px, sem sombra decorativa. Navegação em faixa superior fina com destinos em texto sem contadores + busca; editor em seções + folha A4 + inspetor colapsável com estado lembrado; barra inferior no celular. Ícone próprio a partir de FileSignature (lucide-react) em quadrado ardósia/cobalto. Landing com prova interativa de interface real (montar folha, link, aceite, cobranças, cálculo real) e capturas reais do sistema; nenhuma ilustração inventada. Animação-assinatura: régua de fechamento desliza e selo de aceite assenta na folha, só transform/opacity, desligada em prefers-reduced-motion. O texto histórico abaixo descreve a identidade anterior (tinta editorial/creme/vermelho de revisão/Hanken), substituída nesta renovação.

---
# Identidade: Edrin (rebrand do Brio, 2026-12)

> **Esta seção vale hoje.** O restante do arquivo (nome Brio, logo do "b", amarelo-sinal, raios 6/12/16/24/32/40) é o registro da identidade anterior e fica como histórico. Fonte dos tokens: `design/tokens.json`.

## Por que mudou
O creme clarinho com amarelo repetia a cara dos outros sistemas. Edrin troca para **tinta preta editorial dominante** com **vermelho de revisão** contido: a metáfora é a proposta sendo revisada, não um app de produtividade.

## Nome
**Edrin**. Marca em UI, landing, metadados, manifest, logo, e-mails, READMEs e CHANGELOG. Identificadores internos mantidos de propósito para não quebrar instalações existentes (variáveis `BRIO_*`, arquivo `brio.db`, volume `brio-data`, cookie de sessão `brio_session`, contexto HKDF `brio-totp` dos segredos de autenticador). O formato de export passou a `edrin-export`; exports `brio-export` continuam importáveis. Links públicos do cliente (`/p/<token>`) e a verificação de assinatura (`/verificar/<código>`) não mudaram.

## Cor
| Papel | Claro | Escuro |
|---|---|---|
| Campo (casca do app, landing, capa) | `#14110D` | `#0C0A07` |
| Papel (superfícies de leitura) | `#ECE6D6`, cartão `#F8F4E9` | `#14110D`, cartão `#1E1A15` |
| Texto | `#14110D` | `#ECE6D6` |
| Vermelho de revisão (ação, destaque) | `#C8281E` (texto `#A81F16`) | `#D8402F` (texto `#F0584A`) |
| Vermelho sobre o campo | `#F0584A` | `#F0584A` |

O vermelho aparece em uma ação primária por bloco, filete, sublinhado e selo, nunca como fundo de página; avisos informativos e barras de gráfico usam tinta. Sombras quase planas; raios 4 / 6 / 8 px.

## Estados (ícone + rótulo, nunca só cor)
| Estado | Marca |
|---|---|
| Rascunho | contorno tracejado em tinta suave, lápis |
| Enviada | contorno vermelho, envio |
| Vista | vermelho com fundo suave, olho |
| Aceita (aprovada) | tinta cheia com visto (papel sobre campo) |
| Recusada | hachurada e riscada, círculo cortado |
| Expirada | contorno tracejado em tinta, relógio |

Cobranças seguem o mesmo sistema: aberto (vermelho, relógio), pago (tinta cheia, visto), vencido (vermelho cheio, alerta), cancelado (hachurado e riscado).

## Logo
Um "E" feito de três linhas de texto (a do meio mais curta) sobre um filete vermelho, em quadrado de 8/64 de raio. Versões: `mark.svg` (tinta), `mark-paper.svg` (papel, para fundo escuro), `logo*.svg` com o nome, mono, contorno e favicon sem filete (que borra em 16 px). Gerado por `npm run logo`.

## Landing
Campo de tinta; a página é uma folha em revisão: manchete com sublinhado vermelho, folha de papel com a captura do editor e notas de margem, diário de revisões numerado (Escreve, Envia, Acompanha, Fecha), faixa de papel para "para quem" e perguntas, fechamento no campo.

## Mobile
Convenção intacta: barra inferior, voltar, alvos de toque de 44 px, formulários e acessibilidade. Só o visual mudou (barra inferior em tinta, item ativo com filete vermelho; o cabeçalho de cada tela e o topo da entrada também são em tinta).

---

# Identidade: Brio (aprovada pelo Edson em 2026-12-03)

## Nome (regra B7: nome que funciona em PT e EN)

O produto é bilíngue, então o nome precisa funcionar nos dois idiomas. O nome de trabalho original, **"Fechou"**, é gíria só do português: sem sentido e sem boa pronúncia para quem lê em inglês (e ainda colide com o app Fechou, `fechou.pro`, de orçamento de obra). Foi trocado, e a primeira troca (**"Firma"**) também foi reprovada na checagem de disponibilidade, abaixo.

### Candidatos avaliados (busca e checagens de 2026-12-03)

| Nome | Em português | Em inglês | Pronúncia | Disponibilidade | Veredito |
|---|---|---|---|---|---|
| **Pronto** | "pronto": pronto, terminado; "Pronto." = feito | "pronto": sem demora, já (advérbio informal; Merriam-Webster, Oxford e Britannica; vem do espanhol) | PT *PRÔN-tu*, EN *PRON-toh*: próximas | Repo `edsoncantuaria/pronto` livre; `pronto.edsondev.com.br` sem registro DNS; busca **não achou produto de proposta**, mas há vários "Pronto" em outros ramos (POS, chat corporativo, serviços domésticos) | **Recomendado** |
| **Brio** | "brio": vigor, dignidade, amor-próprio (Dicio) | "brio": vigor, vivacidade ("with brio"; Merriam-Webster, Dictionary.com) | PT *BRI-u*, EN *BREE-oh*: próximas | Repo e subdomínio livres; busca não achou produto de proposta | Viável. Mesma palavra e sentido positivo nos dois, mas **sem ligação com proposta**; existe o carro Honda Brio `[LIKELY]`, não verifiquei |
| **Pacto** | "pacto": acordo | não é palavra inglesa, mas lê-se como *pact* | PT *PAC-tu*, EN *PAK-toh* | Repo e subdomínio livres; já existem apps "Pacto" de condomínio e de proteção veicular; nenhum de proposta | Viável. Sentido ótimo (acordo), porém formal e com leve ar de "pacto com o diabo" no inglês |
| ~~Firma~~ | assinatura, empresa | *firm* (não é a palavra "firma") | ok | **Reprovado.** Existe o **Firma.dev** (API de assinatura eletrônica, EUA) e o "Firma Digital" (app do Bitrix24); em espanhol, "firma digital" é e-sign genérico. Colisão direta e promete assinatura avançada, que o produto não faz | Descartado |
| ~~Propoz~~ | soa como "propõe" | soa como *propose* | ok | **Reprovado.** Existe o **Propoze** (gestão de propostas para freelancers, BetaList e Product Hunt) | Descartado |
| ~~Forma~~ | forma | *form*, "pro forma" | ok | **Reprovado.** Existe o **Forma** (proposta-ao-pagamento para freelancer, Product Hunt) | Descartado |
| ~~Aprove~~ | "aprove" (imperativo de aprovar) | parece "approve" digitado errado | pronúncia diverge (*a-PRO-vi* x *uh-PROOV*) | Apps de aprovação e de rastreamento com o mesmo nome | Descartado |

Checagens que fiz: repositório `edsoncantuaria/<nome>` (GitHub API), subdomínio (`dig <nome>.edsondev.com.br`; sem curinga na zona), contas GitHub homônimas (existem, mas irrelevantes: o repositório fica sob `edsoncantuaria`), e busca de produto. Sem acento, sem cedilha, 5 a 6 letras, fácil de digitar.

### Escolhido: **Brio** (decisão do Edson; a recomendação inicial era Pronto)
- **Significa nos dois idiomas** a mesma coisa: vigor, capricho, amor ao ofício (PT "ter brio"; EN "with brio"). Combina com proposta bem acabada. Sem acento, 4 letras.
- **Tagline se traduz, o nome não:** PT "Proposta bem feita, do envio ao aceite." / EN "Proposals done with brio, from send to signed off."
- **Slug:** `brio.edsondev.com.br` (sem registro DNS em 2026-12-03). O repositório continua `proposta-pdf` (issue #41).
- **Limites honestos:** "Brio" existe como nome em outros ramos (o carro Honda Brio `[LIKELY]`, não verifiquei) e a busca não achou produto de proposta com ele, o que não prova ausência. INPI e domínio próprio não consultados. A palavra não diz "proposta" por si; quem diz é a tagline.

## Logo (B6 do padrão): 3 caminhos explorados

Conceito comum: o produto **leva do envio ao aceite**. Arquivos em `docs/rascunhos/logo/`; testes de tamanho em `teste-tamanhos.png` (caminhos A, B, C) e na imagem do teste do "p" (128, 48, 32, 16 px, preto e branco, fundo escuro). Os três caminhos foram desenhados quando o nome ainda começava com "f"; o caminho C foi refeito para o "p" de Pronto (`pronto-p-assinatura.svg`) e para o "b" de Brio (`brio-b-assinatura.svg`).

| Caminho | Ideia | 16 px | Preto e branco | Fundo escuro | Veredito |
|---|---|---|---|---|---|
| **A. Folha com aceite** (`a-folha-aceite.svg`) | Folha A4 com canto dobrado e um visto amarelo que vaza da folha | Lê-se como documento com visto | Funciona | **Some** (folha em tinta sobre preto) | Genérica: o visto lembra app de tarefas |
| **B. Ponto final** (`b-ponto-final.svg`) | Quadrado amarelo com um ponto de tinta | Legível | Funciona | Funciona | Ambígua: parece câmera ou bateria |
| **C. Inicial sobre a linha de assinatura** | A inicial do nome assentada sobre a linha onde se assina um aceite | Legível | Funciona | Funciona | **Escolhida** |

### Escolha: C aplicada ao "b" (`brio-b-assinatura.svg`)
- **Conceito em uma frase:** o "b" de brio assentado sobre a linha onde se assina o aceite.
- **Forma:** quadrado de cantos arredondados (raio 16/64) amarelo `#F2C230`; haste e bojo do b em tinta `#1E1A10` (traço 7); linha de assinatura (traço 3,5). Não é um "b" tipográfico (a haste termina na linha): é um símbolo geométrico.
- **2 cores** (amarelo e tinta), sem gradiente nem sombra.
- **Fundo claro e escuro:** o quadrado amarelo sustenta o símbolo nos dois (amarelo sobre preto 13,3:1). Monocromática: tinta, ou branco sobre escuro.
- **Teste:** o b se lê em 16 px, em preto e branco e sobre preto. Hipótese `[GUESS]`: a linha de 3,5 é o detalhe mais fino; se o favicon real da Etapa C borrar, o favicon usa o símbolo sem a linha.
- **Risco assumido:** "inicial em quadrado" é um formato comum de ícone de app. O que distingue é a linha de assinatura e o amarelo; não afirmo que seja único.
- **Versão com nome:** símbolo + "brio" em minúsculas, Hanken Grotesk 800, tracking −0,025 em. Respiro: metade da largura do símbolo em volta.
- **Entregáveis (Etapa C, em `design/logo/`):** SVG do símbolo, versão com nome, claro, escuro, monocromática, favicon, ícones PWA 192/512 e maskable, OG 1280×640. Usadas no app, na landing, no PDF e no README.
- Os arquivos `c-f-assinatura.svg` e `c2-f-assinatura-2cores.svg` ficam como histórico da exploração.

## Cor

**Amarelo-sinal** (marca-texto). Motivo: a proposta é um documento que se **marca** (aceito, visto); o amarelo é a cor do marca-texto e, no PDF, o destaque do valor. É distinto de tudo do portfólio:

| Projeto | Cor de marca |
|---|---|
| AestheticFlow | rosa `#ED5EA5` / azul |
| Site do Edson | verde `#0b6b4f` |
| Agenda do salão (tentativa de 2026-12-03) | argila `#E8825A` |
| Tentativa antiga de proposta | cobre `#b87333` + carvão |
| **Brio** | **amarelo `#F2C230` + tinta `#1E1A10`** |

Gramática igual à do AestheticFlow: claro tingido pela marca, cartão branco, escuro AMOLED, `primary` para fundos e botões, `primary-text` para a marca como texto.

### Tokens e contrastes (medidos em script nesta sessão, WCAG)

| Token | Claro | Escuro |
|---|---|---|
| background | `#FBF9F2` | `#000000` |
| foreground | `#1E1A10` | `#FAFAFA` |
| card | `#FFFFFF` | `#0A0A0A` |
| muted-foreground | `#6B6450` | `#A3A3A3` |
| border | `#E8E2D0` | `#1F1F1F` |
| primary | `#F2C230` | `#F5C93A` |
| primary-foreground | `#231B00` | `#231B00` |
| primary-text | `#6F5200` | `#F5C93A` |
| ring (foco) | `#6F5200` | `#F5C93A` |
| success / warning / destructive / info | `#0A7F55` / `#B4470C` / `#C81E1E` / `#0369A1` | `#36D399` / `#FB923C` / `#F87171` / `#38BDF8` |

| Par | Razão |
|---|---|
| texto sobre fundo (claro) | 16,47:1 |
| texto de apoio sobre fundo / cartão (claro) | 5,59 / 5,89:1 |
| `primary-text` sobre fundo / cartão (claro) | 6,91 / 7,28:1 |
| `primary-foreground` sobre `primary` (claro / escuro) | 10,21 / 10,83:1 |
| status sobre cartão branco (claro) | 5,02 a 5,93:1 |
| texto sobre preto (escuro) | 20,12:1 |
| `primary` sobre preto (escuro) | 13,30:1 |
| status sobre cartão (escuro) | 7,16 a 10,31:1 |

**Armadilha medida:** `primary` (`#F2C230`) sobre o fundo claro dá **1,59:1**. Passa como fundo de botão (texto escuro dentro, 10,21:1), mas **não** serve como borda de campo nem anel de foco (precisa de 3:1). Regras:
- foco e contorno de controle usam `ring`/`primary-text` (6,91:1), nunca `primary`;
- amarelo nunca é cor de texto sobre claro;
- status sempre com texto, nunca só cor. `warning` é laranja-queimado (`#B4470C`), não amarelo, para não se confundir com a marca. **O primeiro rascunho do Stitch errou nisso** (selos "Vista" e "Enviada" em tons de amarelo).

Fixadas e **verificadas por teste no CI** na Etapa C.

## Tipografia

**Hanken Grotesk** (Google Fonts, licença OFL), **uma família só**, pesos 400, 600, 700, 800 (estáticos, WOFF2 no próprio app; sem pedido a terceiros).

Por que esta e não outra, com evidência medida (fontkit sobre os arquivos estáticos do `@fontsource`):
- O PDF é gerado pelo `@react-pdf/renderer`, que não aceita fonte variável (docs oficiais) e para o qual **não encontrei** suporte a `font-feature-settings`/`tnum` na documentação (não testei; hipótese `[LIKELY]`). Por prudência, coluna de valores precisa de algarismos de largura igual **por padrão**.
- Das 12 famílias testadas, só **Hanken Grotesk** e **Familjen Grotesk** têm algarismos de largura uniforme sem recurso OpenType. Familjen não está no catálogo do Stitch nem tem pesos 800/900 (tem 400 a 700); Hanken tem 100 a 900.
- Outfit (AestheticFlow) e Figtree (tentativa do salão) ficam de fora: já em uso no portfólio, e Figtree não tem algarismos uniformes por padrão.
- Fica registrado: no Stitch, o rascunho usa Hanken porque ela está no catálogo do gerador.

Escala (igual à gramática do padrão): títulos 700 a 800 com tracking −0,025 em; corpo 14 px/400; legenda 12 px; rótulo 12 px/700 em escrita normal. **Sem caixa alta com letra espaçada** (o primeiro rascunho do Stitch usou em "PROPOSTA COMERCIAL" e "CLIENTE"; sai).

## Forma, sombra e movimento
Raios 6 / 12 / 16 / 24 / 32 / 40; barra inferior flutuante em pílula no celular e barra lateral no computador; vidro fosco só na barra e no cartão de destaque; sombras largas e suaves; ícones Lucide, traço 2, em caixa tingida a 10 a 15%; janela grande é bottom sheet de 85% com cantos de 40 px; aviso no topo, um por vez. Movimento de 120 a 240 ms, sem bounce, `prefers-reduced-motion` respeitado.

Menu por intenção:

| Grupo | Itens |
|---|---|
| Dia | Hoje, Propostas, Clientes |
| Reaproveitar | Catálogo, Modelos, Resultados |
| Conta | Conta e dados |

## PDF: duas paletas no máximo

| Paleta | Uso | Cores |
|---|---|---|
| **Papel** (padrão) | Miolo e capa clara | fundo `#FBF9F2`, texto `#1E1A10`, filete `#E8E2D0`, destaque `#6F5200` para texto e amarelo só como fundo de selo |
| **Tinta** | Capa escura de página cheia, miolo em papel | fundo `#1E1A10`, texto `#FBF9F2`, valor em `#F2C230` |

Tipografia do PDF igual à do app. A capa mostra título do projeto, cliente, total, prazo e validade; o miolo, escopo, tabela, totais, condições e o registro de assinaturas eletrônicas (v0.2.0).

## Landing: seções escolhidas do repertório

| Seção do repertório | Decisão |
|---|---|
| Cabeçalho enxuto | **Sim** |
| Hero com promessa concreta | **Sim** ("A proposta de quem cobra por projeto, do envio ao aceite.") |
| Capítulos da jornada (verbo com ponto) | **Sim**: Escreve. Envia. Acompanha. Fecha. Reaproveita. |
| Faixa de funcionalidades em movimento | **Não.** Marquee infinito é slop pela regra do Edson (2026-12-02) |
| Para quem recebe (o outro lado) | **Sim**: abrir, escolher e aceitar, 3 capturas do link público |
| Por dentro (galeria de 6 telas) | **Sim**, curta |
| Em qualquer tela | Fundida na galeria (computador e celular juntos) |
| Para a sua área (nichos) | **Não.** A pessoa é uma só; nicho seria enchimento |
| Experimente (demo interativa) | **Sim**: criar uma proposta de exemplo sem cadastro, com aviso "nada é enviado" |
| Prova (depoimentos) | **Não.** Não há depoimento real; nada inventado |
| FAQ de objeções reais | **Sim** |
| CTA final e rodapé | **Sim**, com link para edsondev.com.br |

Prints **reais** do produto rodando, em moldura própria. **O Stitch gerou uma foto de notebook com um print falso em inglês: descartado.**

## Stitch: o que aconteceu, com erros exatos

- O servidor `stitch` está conectado; na primeira busca ele não tinha carregado (as ferramentas só apareceram depois da sua correção).
- Projeto criado: `projects/4759343047216227276`. Design system `assets/4635026648363494742` (criado quando o nome de trabalho ainda era "Fechou"; Hanken Grotesk, `customColor #F2C230`). Os prints do Stitch mostram "fechou" no logotipo por isso.
- `generate_screen_from_text` com o modelo padrão devolveu `The operation timed out.` duas vezes (lista de propostas e editor). **A lista de propostas foi gerada mesmo assim** e a recuperei pela miniatura do projeto (`get_project` + `download_file`).
- `list_screens` devolve `{}` o tempo todo, **mesmo com telas existentes**. Não consegui enumerar telas por esse caminho.
- Com `modelId: GEMINI_3_5_FLASH_LITE` o retorno chegou dentro do prazo para a página pública mobile, PDF PT, PDF EN, catálogo e landing (topo).
- **Editor:** três tentativas, duas com resposta só em texto (sem tela) e uma com `The operation timed out.`. Caí para HTML estático nos tokens (`docs/rascunhos/editor.html`, print `editor-1440.png`), como o brief permite.
- O Stitch converteu a cor de marca `#F2C230` em `primary: #755b00` (mostarda escura) no design system dele. Em algumas telas os botões saíram mostarda escura em vez de amarelo. Rascunho, não produto: nos tokens do projeto o botão principal é `#F2C230`.

### Stitch após a troca de nome (2026-12-03)
Projeto e design system renomeados para "Pronto" (nome intermediário; o aprovado é Brio, renomeado de novo adiante); landing, as duas provas de PDF, catálogo e lista de propostas regeradas/editadas com a marca "p". A edição da tela mobile do link público deu timeout e **não foi confirmada**; o arquivo `publica-mobile.png` continua com a marca antiga ("fechou") e está só como referência de layout. Defeitos que persistem nas telas do Stitch (não entram no produto): lista de propostas sem os rótulos de grupo da barra lateral, datas de 2025 e valor duplicado na linha, três cards de métrica em vez de um número principal, pílulas amarelas. O app real segue `tokens.css` e `editor.html`, não os prints.
