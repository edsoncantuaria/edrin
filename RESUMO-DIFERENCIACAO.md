# Edrin — restauração da identidade declarada (13/12/2026)

Sem redesenhar: estrutura, layout, copy, fluxos e caráter intactos. Só a
identidade declarada em docs/identidade.md voltou: campo tinta editorial
#14110D dominante (landing, casca do app, capa), papel creme #ECE6D6 /
cartão #F8F4E9 nas superfícies de leitura, vermelho de revisão #C8281E em
ação primária, filete, sublinhado e selo, Hanken Grotesk self-hosted
(400/600/700/800) no lugar de Inter, raios 4/6/8, estados com ícone +
rótulo e PDF papel/tinta nos mesmos tokens. O bloco de override neutro
enterprise que neutralizava o CSS foi removido; componentes clean
posteriores foram recoloreados pelos tokens, sem mudar a estrutura.

Divergência resolvida: design/tokens.json estava neutro enterprise
(#F7F8FA/Inter/vermelho fino) contra a identidade declarada; tokens
restaurados e regenerados com npm run tokens (tokens.css e PDF).

Referência (só princípio): PandaDoc/Proposify via
https://tidyrepo.com/how-to-write-a-sales-proposal-pandadoc-vs-proposify-and-other-tools-for-creating-professional-proposals/
(aceite dentro do documento, preço claro; nada visual copiado).

Verificação: npm run check verde (tokens:check, check:copy, lint,
typecheck, testes 132/132), npm run build verde, npm run capture
regenerou as capturas da landing, snapshots visuais atualizados e
npm run test:e2e 24 passed / 20 skipped (axe incluído; contraste do texto
riscado corrigido escurecendo o muted). Landing e editor olhados.

Régua de beleza (autoavaliação da restauração): 9,0/10.
Portão Gemini: pendente (acesso bloqueado).
