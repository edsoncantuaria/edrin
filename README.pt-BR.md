<a id="readme-top"></a>

<div align="center">

<picture><source media="(prefers-color-scheme: dark)" srcset="./design/logo/logo-dark.svg"><img src="./design/logo/logo.svg" alt="Logo do Edrin" width="160"></picture>

# Edrin

<p align="center">
  <b>Propostas comerciais: escreve, envia por link ou PDF A4, acompanha, fecha.</b><br />
  Para quem cobra por projeto e quer saber quando abriram a proposta, o que vence e o que fechou.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-14110D.svg" alt="Licença: MIT"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Português</b> · <a href="README.es.md">Español</a>
</p>

</div>

> [!IMPORTANT]
> Versão 0.3.1, instância única (um dono por espaço), pronta para uso em produção no seu servidor. A proposta usa assinatura eletrônica avançada (Lei 14.063/2020) com anexo opcional de PDF assinado no gov.br/ICP-Brasil, e cobrança por boleto ligada às parcelas (manual ou via Asaas). Defina `BRIO_SMTP_URL` para os e-mails chegarem às pessoas; sem isso vão para um arquivo de log. Veja [docs/runbook.md](docs/runbook.md).

<div align="center">
  <img src="./docs/screenshots/landing-1440.png" alt="Landing do Edrin no desktop" width="760">
</div>

## O que é

O Edrin é um sistema de propostas, não um formulário que imprime PDF. Você escreve a proposta a partir de um modelo, escolhe o cliente, puxa itens do catálogo, e total, desconto, imposto e parcelas se calculam sozinhos. A prévia ao lado do formulário é o PDF de verdade (português ou inglês, duas paletas).

Ainda sem conta? Abra `/demo` ("Gerar PDF sem conta" na landing): preencha emissor, cliente, escopo, itens, validade, parcelas (metade na entrada, se quiser) e condições, veja a prévia A4 real e baixe o PDF em português ou inglês, paleta papel ou tinta, com seu logo na capa. Nada sai do navegador; as últimas propostas da sessão ficam listadas na página, e o próprio PDF avisa que é demonstração, não contrato assinado.

Você envia um link. O cliente lê, comenta, aceita ou recusa sem criar conta. A versão enviada trava; editar abre a versão 2 e o link antigo avisa. A tela Hoje mostra quanto espera resposta e o que pede atenção, cada item com uma mensagem sugerida para copiar.

Stack: Next.js 16 (App Router, TypeScript), SQLite via `node:sqlite`, `@react-pdf/renderer` no navegador. A IA é opcional e vem desligada.

## Capturas

| Editor da proposta com a prévia real do PDF A4 | Lista de propostas com filtro por status |
| --- | --- |
| ![Editor do Edrin: formulário de itens à esquerda e a prévia do PDF A4 à direita](./docs/screenshots/editor.jpg) | ![Lista de propostas do Edrin filtrada por status](./docs/screenshots/propostas.jpg) |

| Landing (desktop) | Tela Hoje |
| --- | --- |
| ![Landing do Edrin no desktop](./docs/screenshots/landing-1440.png) | ![Tela Hoje do Edrin com valores esperando resposta](./docs/screenshots/hoje.jpg) |

<p align="center"><img src="./docs/screenshots/landing-390.png" alt="Landing do Edrin no celular" width="260"><br>Landing (celular)</p>

## O que não é

- Rascunho por IA (opcional): descreva a proposta e receba um rascunho editável; modelo grátis do OpenRouter primeiro, DeepSeek barato de reserva. O texto vai ao provedor: não coloque segredo de cliente.
- Autenticador (TOTP) opcional para enviar e assinar, com códigos de recuperação.
- gov.br / ICP-Brasil opcional: assine o PDF fora do Edrin e anexe; o Edrin confere documento e integridade da assinatura e mostra o assinante (a cadeia do certificado quem confere é o validador do ITI).
- Assinatura eletrônica: quem emite assina ao enviar (senha da conta); o cliente assina com nome, CPF/CNPJ e código de 6 dígitos por e-mail; registro com selo Ed25519 e página pública de verificação. Sem ICP-Brasil e sem carimbo de tempo de terceiro. Não é aconselhamento jurídico: peça a um advogado para revisar os modelos de cláusula.
- Cobrança por boleto ligada às parcelas: cada parcela da proposta aceita vira uma cobrança (`aberto`, `pago`, `vencido`, `cancelado`) no modo manual (linha digitável 47/48 dígitos validada, banco/vencimento extraídos, PDF anexo e baixa manual) ou automático via `BoletoProvider` (driver inicial Asaas com sandbox, webhook autenticado e "Conferir agora"). Pix, cartão e emissão de NF ficam fora de escopo.
- Não dispara e-mail em massa: envios de proposta, lembretes e notificações são individuais via SMTP configurado (`BRIO_SMTP_URL`).
- Não é multiusuário: um dono por espaço (o esquema já traz `workspace_id`).
- Não escala horizontalmente: limite de taxa e job de vencimento ficam em memória.

## Começar em 30s

Node 22.13 ou mais novo.

```sh
git clone https://github.com/edsoncantuaria/proposta-pdf
cd proposta-pdf
npm ci
npm run dev        # http://localhost:3000
```

Para só gerar um PDF, abra http://localhost:3000/demo — sem conta, com exemplo fictício incluído. Para enviar propostas, crie a conta na landing, escolha o modelo "Projeto de site", selecione um cliente e clique em "Enviar proposta".

Personalização: seu logo (tela Conta, ou direto no formulário da demonstração) aparece na capa do PDF e no link do cliente; o texto das condições e os modelos de cláusula são editados por proposta no editor e guardados nos modelos para reaproveitar. Para uma demo populada, em outro terminal: `npm run seed` (conta `demo@edrin.test`, senha em `scripts/seed.mjs`).

## Instalação

A migração 12, `idioma_da_interface_e_codigos_de_acesso`, adiciona o idioma da interface, o estilo de renderização das propostas e a tabela `access_codes` dos links públicos. A variável opcional `BRIO_LIMIT_ACCESS` (padrão `10`) limita os pedidos de código de acesso aos links públicos por IP a cada 15 minutos.

Produção roda o servidor standalone.

```sh
npm ci
npm run build
BRIO_SECRET="uma-frase-longa-e-aleatoria" BRIO_BASE_URL="https://seu.dominio" npm start
```

Ou com Docker: `docker build -t edrin .` e `docker run -p 3000:3000 -v edrin-data:/data -e BRIO_SECRET=... -e BRIO_BASE_URL=... edrin`. As variáveis estão em `.env.example`. `BRIO_SECRET` é obrigatório em produção; use `https` em `BRIO_BASE_URL` para o cookie de sessão sair `Secure`.

Nota de compatibilidade: as variáveis de ambiente mantêm o prefixo `BRIO_`, o arquivo padrão do banco segue `brio.db` e o cookie de sessão segue `brio_session`, então instalações existentes continuam funcionando após a troca de nome. Exports `brio-export` anteriores ainda podem ser importados.

## Como testar

```sh
npm run check      # glossário, tokens, lint, tipos, testes unitários e de integração
npm run build
npx playwright test  # 18 testes ponta a ponta, axe, regressão visual em 1440 e 390 (precisa do Google Chrome)
```

Os mesmos comandos rodam em `.github/workflows/ci.yml`. As imagens de referência da regressão visual (`tests/e2e/__screenshots__`) foram geradas em uma máquina Linux; outro sistema pode renderizar as fontes de outro jeito e exigir `--update-snapshots`.

## Decisões

Os trade-offs (SQLite, PDF no navegador, aceite simples, limites em memória) estão em [docs/decisoes.md](docs/decisoes.md), a estrutura em [docs/arquitetura.md](docs/arquitetura.md), o escopo em [docs/produto.md](docs/produto.md) e os resultados em [docs/relatorio.md](docs/relatorio.md).

| Caminho | Responsável por |
| --- | --- |
| `src/app/` | páginas, rotas de API, manifest |
| `src/lib/service/` | regras de negócio (propostas, contas, biblioteca, dados) |
| `src/lib/pdf/` | o documento PDF, usado na prévia, no download e nos testes |
| `design/` | tokens e logo, fonte do CSS gerado |
| `tests/` | testes unitários, de integração e ponta a ponta |
| `docs/screenshots/` | capturas reais usadas neste README |

## i18n

Interface e PDF em inglês (padrão), português do Brasil e espanhol. O idioma vem da conta, depois do cookie `edrin_lang`; sem escolha, fica em inglês. A landing tem um seletor.

## Perguntas frequentes

**O cliente precisa criar conta?** Não. O link tem token de 128 bits, validade e pode ser revogado.

**A assinatura tem validade jurídica?** É assinatura eletrônica avançada (Lei 14.063/2020; MP 2.200-2/2001, art. 10, § 2º): as partes concordam com o método numa cláusula impressa no PDF. Guarda nome, CPF/CNPJ, e-mail, IP, hora do servidor, SHA-256 do documento e selo Ed25519, conferíveis em `/verificar`. Não é ICP-Brasil e a hora é a do relógio do servidor. Onde exigirem certificado, use um; e peça revisão a um advogado.

**Dá para exportar os dados?** Sim: exportação em JSON, CSV, backup do banco e exclusão da conta na tela Conta e dados.

## Problemas comuns

- **Ninguém recebe o e-mail de recuperação.** Esperado: as mensagens vão para `data/outbox.log` (`BRIO_OUTBOX`).
- **As datas saem com horas de diferença.** O fuso de exibição é `America/Sao_Paulo`; defina `NEXT_PUBLIC_BRIO_TZ` no build para mudar.
- **`ExperimentalWarning: SQLite`.** O `node:sqlite` ainda é experimental no Node 22 e 24.

## Roteiro

- [x] Contas, clientes, catálogo, modelos, versões, histórico, status
- [x] Prévia A4 ao vivo, PDF em PT e EN, duas paletas
- [x] Link do cliente: ver, comentar, aceitar, recusar, vencer
- [x] Exportar, importar, backup, apagar conta, PWA
- [ ] Driver SMTP e resumo semanal por e-mail
- [ ] Itens opcionais que o cliente liga e desliga, com o total recalculando
- [ ] Equipe e papéis
- [ ] Medição de memória em container de 192 MB

## Contribuir

Issues e correções pequenas são bem-vindas. Para mudança grande, abra uma issue antes.

## Licença

MIT. Veja [LICENSE](LICENSE). As fontes Lexend e Albert Sans usam a SIL OFL (via @fontsource-variable). Icons: IBM Carbon, Apache-2.0 ([license](public/licenses/carbon-Apache-2.0.txt)).

## Privacidade

Tudo fica no seu arquivo SQLite. O produto não faz requisições externas. O IP do cliente é guardado só como HMAC; a impressão digital do documento e o nome aceito ficam gravados com o aceite.

---

<div align="center">

Feito por <a href="https://github.com/edsoncantuaria">@edsoncantuaria</a> · <a href="https://edsondev.com.br">edsondev.com.br</a>

</div>
