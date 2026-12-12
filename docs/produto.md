# Produto (Etapa A, para aprovação)

Nome: **Edrin** (rebrand de 2026-12; antes **Brio**, aprovado pelo Edson; funciona em PT e EN, regra B7; ver `identidade.md`). Antes se chamou "Fechou", "Firma" e "Pronto" (descartados na checagem). Repositório: `proposta-pdf` (issue #41).

## 1. Pessoa-alvo

**Quem cobra por projeto, sozinha ou sozinho.** Designer, desenvolvedora, fotógrafo, redator, consultor. Fecha de 2 a 6 projetos por mês, em PT-BR, às vezes em EN.

Descrição de cenário (não é pesquisa com usuário; foi escrita a partir do pedido do Edson, que é a primeira pessoa a usar):

- **Onde usa:** escreve no notebook, com calma. Confere status e responde follow-up no celular, entre uma tarefa e outra, e manda o link pelo WhatsApp.
- **O que faz hoje sem o sistema:** documento no editor de texto ou numa ferramenta de design, exporta PDF, anexa no e-mail ou WhatsApp, anota o valor numa planilha.
- **O que perde com isso:**
  1. Não sabe se o cliente abriu. Cobra no escuro ou não cobra.
  2. Esquece o follow-up e a validade vence sem ninguém ver.
  3. Escreve do zero toda vez; o preço de um item muda de proposta para proposta.
  4. Soma na mão: desconto, parcelas e total divergem entre o PDF e o que ela fala por mensagem.
  5. Edita um PDF "final" e manda a versão errada.
  6. Não sabe quanto fecha: sem taxa, sem valor médio, sem tempo de resposta.

## 2. Jornada em verbos

| # | Verbo | O que a pessoa faz | Telas |
|---|---|---|---|
| 1 | **Escreve.** | Monta a proposta a partir de um modelo, cliente e itens do catálogo; o total e as parcelas se calculam sozinhos; o preview A4 mostra o PDF de verdade | Editor, Clientes, Catálogo, Modelos |
| 2 | **Envia.** | Copia o link (ou baixa o PDF) e manda por WhatsApp ou e-mail. A versão enviada trava | Enviar, Link público |
| 3 | **Acompanha.** | Vê quando abriram, o que foi comentado e o que vence; recebe a lista "pede atenção hoje" | Hoje, Propostas |
| 4 | **Fecha.** | O cliente aceita no link (nome, data, hash do documento) ou recusa com motivo; o PDF aceito leva o selo | Link público, Proposta aceita |
| 5 | **Reaproveita.** | Duplica, salva como modelo, itens voltam do catálogo, cliente recorrente já preenchido; vê quanto fecha | Modelos, Catálogo, Resultados |

Cada tela principal pertence a um desses passos. O que não está no fio (contrato, fatura, agenda) não entra.

## 3. Primeiro uso em menos de 2 minutos

Meta: da conta criada à primeira proposta enviada em **< 120 s**, só pela interface.

1. **Criar conta** (e-mail e senha). 15 s.
2. **Seus dados** (nome ou estúdio, moeda, idioma; logo opcional). 20 s.
3. **Primeira proposta** a partir do modelo "Projeto de site", já com itens de exemplo editáveis e o preview A4 ao lado. 45 s.
4. **Enviar:** copiar o link, abrir em outra aba como cliente. 20 s.

Sem tela vazia fria: depois do passo 4, "Hoje" já mostra a proposta enviada e o que acontece a seguir ("Você será avisada quando abrirem"). O teste cronometrado sai em `docs/revisao.md` (Etapa D).

## 4. Dia 30: por que voltar

- **Hoje** abre com "Esperando resposta" (soma em R$ das propostas enviadas e vistas) e **"Pede atenção hoje"**: vista há N dias sem resposta, vence amanhã, rascunho parado há 7 dias.
- **Follow-up pronto:** cada item da lista tem a mensagem sugerida (editável) para copiar para o WhatsApp.
- **Resumo semanal por e-mail**: o que abriu, o que venceu, o que fechou. **Não entrou na v0.1.0** (precisa de driver de e-mail real); vai para a v0.2. Hoje o papel dele é feito pela tela Hoje.
- **Resultados**, com o tamanho da amostra sempre visível ("5 de 8 aceitas nos últimos 90 dias"): taxa de fechamento, valor médio, tempo até a resposta. Com menos de 5 propostas enviadas, o produto diz "ainda é cedo" em vez de mostrar porcentagem.
- **Reaproveitar** reduz o custo de cada proposta nova: o dia 30 é mais rápido que o dia 1.

## 5. Escopo

### Dentro (v0.3.0, uso real)
- **Conta e acesso:** cadastro, login, logout, recuperar senha, autenticador opcional (TOTP RFC 6238 com códigos de recuperação), sessão em cookie `HttpOnly`. Um papel: dono. O banco já guarda `workspace_id`, para a equipe vir depois sem migração dolorosa.
- **Clientes**, **catálogo** (itens com unidade e preço), **modelos** (editáveis, em branco ou do exemplo).
- **Proposta completa:** contexto, objetivos, abordagem, escopo, entregáveis, fora do escopo, premissas, fases/cronograma, itens agrupados, opcionais interativos (cliente marca e o total recalcula), desconto (% ou valor), imposto configurável (somado ou incluso), parcelas (com primeira parcela diferenciada opcional, sem linguagem de sinal), validade em dias, moeda (BRL ou USD), idioma PT ou EN, duas paletas do PDF (Papel e Tinta), cláusulas com presets e rascunho opcional por IA (OpenRouter).
- **Versões, comparação e histórico:** enviada trava; editar abre v2 com comparação visual (diff de valor e itens); histórico de eventos; comentários do cliente com resposta do emissor.
- **Assinatura eletrônica avançada (Lei 14.063/2020)** com selo Ed25519 e página `/verificar`, além de **anexo opcional de PDF assinado no gov.br / ICP-Brasil** (verificação PAdES).
- **Notificações e envio por e-mail:** alerta no app (sino + atividade recente em Hoje) e por e-mail quando o cliente abre, comenta, aceita, recusa ou paga parcela; envio direto da proposta e de lembrete por e-mail via SMTP.
- **Cobrança por boleto ligada às parcelas da proposta aceita:** cada parcela vira uma cobrança (`aberto`, `pago`, `vencido`, `cancelado`) visível na proposta, em Hoje ("vence amanhã", "pago ontem"), em Resultados e no link público do cliente. Modo **manual** (linha digitável 47/48 dígitos com validação de DVs, extração de banco/vencimento/valor, PDF anexo e baixa manual — declarando que não existe consulta pública para boleto de terceiros) e modo **automático** via interface `BoletoProvider` (driver inicial Asaas com sandbox, webhook autenticado/idempotente e botão "Conferir agora").
- **Operação diária:** tela Hoje em 2 colunas com onboarding guiado, busca global (`Ctrl+K`), atalhos de teclado, troca rápida de tema claro/escuro, relatório com funil e recebimentos, exportar/importar JSON e CSV, backup SQLite e apagar conta.
- **PWA instalável**, claro e escuro, PT e EN na interface, landing com prints reais.

### Próximos passos (pós-v0.3.0)
- Novos drivers de `BoletoProvider`: Efí Bank (OAuth2 + mTLS) e Banco Inter V3 (OAuth2 + mTLS).
- Equipe com papéis (`workspace_id` já previsto no banco).

### Fora (de propósito)
- Pix, cartão de crédito e emissão de nota fiscal (decisão explícita do Edson: cobrança aqui é por boleto ligado às parcelas).
- Emissão direta de certificado ICP-Brasil e carimbo de tempo de terceiro (o anexo de PDF assinado externamente cobre o uso com gov.br/ICP-Brasil).
- Disparo de e-mail em massa.
- IA obrigatória: o rascunho por IA é opcional (desligado sem chave); o produto funciona inteiro sem ela.
- Depoimento, avaliação ou métrica inventados.

## 6. Regras de negócio (cada uma nasce com teste)

1. **Dinheiro em centavos inteiros.** Nunca `float`. Arredondamento half-up, uma vez, no fim.
2. **Total** = soma(qtd × preço) − desconto + imposto (se somado). Desconto percentual aplica sobre o subtotal; valor fixo não passa do subtotal.
3. **Parcelas:** N parcelas iguais; a diferença de centavos vai para a **última** (a soma das parcelas é sempre igual ao total). Entrada opcional em % ou valor.
4. **Validade:** conta a partir do **envio**, em dias corridos. Passou da data: `expirada`, automaticamente (job interno, e também conferida na leitura, para não depender de relógio de servidor ligado).
5. **Estados e transições permitidas:**
   `rascunho → enviada → vista → aceita | recusada`; `enviada | vista → expirada`; `expirada → enviada` (prorrogar cria nova versão). Qualquer outra transição é erro 409.
6. **Versão enviada é imutável.** Editar cria v+1 em rascunho; o link antigo passa a mostrar "há uma versão mais nova" e não aceita aceite.
7. **"Vista":** primeira abertura do link por quem **não** é o dono logado, ignorando pré-visualizadores de mensagem (user-agents conhecidos de link preview) e requisições `HEAD`. Heurística, não prova; a tela diz "vista", nunca "lida".
8. **Aceite:** só em proposta `enviada` ou `vista`, dentro da validade, uma vez (idempotente: segunda tentativa devolve o mesmo resultado). Registra nome, data/hora, hash do documento naquela versão, hash do IP. Aceite simples.
9. **Link público:** token aleatório de 128 bits, expira com a proposta, revogável. Rate limit por IP. Sem enumeração.
10. **Métricas só com n.** Percentual só com ao menos 5 enviadas no período.

## 7. Segurança e dados

- Senha com `scrypt` (módulo nativo do Node, sem dependência). Sessão em cookie `HttpOnly`, `SameSite=Lax`, `Secure` em produção. Verificação de `Origin` nas mutações. Rate limit em login e no link público. Resposta de login e de "esqueci a senha" iguais para e-mail existente e inexistente.
- Validação na borda com `zod`. Toda consulta filtra por `workspace_id`; 404 (não 403) para recurso de outro workspace.
- Banco: SQLite com migrações versionadas, chaves estrangeiras ligadas, `WAL`.
- **Apagar conta** exige digitar o e-mail e remove tudo em uma transação.
- Segredos só de variável de ambiente.

## 8. Teste de reprovação (Parte A do padrão): respondido

| Pergunta | Resposta |
|---|---|
| Dá para esgotar o sistema em 3 telas? | **Não.** Hoje, Propostas, Editor, Link público, Clientes, Catálogo, Modelos, Resultados, Conta e dados: 9 telas, cinco jornadas |
| A demo só funciona com o seed? | **Não.** O primeiro uso parte de conta vazia e de um modelo; o seed só serve para prints e para a demo pública |
| Há motivo para abrir amanhã? | **Sim:** "pede atenção hoje" e o resumo semanal. Se uma proposta vence amanhã, o produto diz |
| Falta login, persistência, vazio/erro ou fluxo ponta a ponta? | Entram todos na v0.1.0; evidência em `docs/relatorio.md` |
| A tela principal é uma tabela CRUD sem decisão de produto? | **Não.** A principal é "Hoje", feita de decisões: quem cobrar, o que prorrogar |

## 9. Glossário (checado no CI)

| Não usar | Usar |
|---|---|
| Dashboard | Hoje |
| Template | Modelo |
| Lead, deal, pipeline | Cliente, proposta |
| Webhook, token, API, slug | (não aparece; "link da proposta") |
| Signature, e-signature | Assinatura eletrônica (ou aceite) |
| Draft, sent, viewed | Rascunho, enviada, vista |
| Follow-up (na interface) | Lembrar o cliente |
| Expire | Vencer, vence em |
| Submit | Enviar |

## 10. Medidas de sucesso (para a Etapa D)

- Primeira proposta enviada em < 120 s (roteiro cronometrado).
- Lighthouse mobile >= 95 em landing, entrar, Hoje, Propostas, editor e link público.
- Cinco jornadas em Playwright (primeiro uso, enviar e acompanhar, aceite pelo cliente, reaproveitar, dados e apagar conta), com axe sem violação séria.
- PDF: nenhuma linha cortada em proposta de 1 e de 12 itens; texto extraível; fonte embutida.
