# Runbook de operação do Edrin

Guia direto para subir localmente, configurar e-mail e boletos, fazer backup/restore dos dados e validar em menos de 1 minuto.

## 1. Subir localmente

Requisitos: Node.js 22.13+ (testado em Node 24).

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Acesse `http://localhost:3000`. Para popular uma conta de exemplo pronta:

```sh
npm run seed
```

(Conta `demo@edrin.test`; senha visível em `scripts/seed.mjs`.)

## 2. Variáveis de ambiente principais

| Variável | Obrigatória | Função |
|---|---|---|
| `BRIO_SECRET` | Sim em produção | Mínimo 16 caracteres aleatórios. Assina hashes de IP e criptografa segredos TOTP. |
| `BRIO_BASE_URL` | Sim em produção | URL pública (ex.: `https://edrin.edsondev.com.br`). Define links gerados e ativa cookie `Secure` em HTTPS. |
| `BRIO_DB` | Não | Caminho do SQLite (padrão `./data/brio.db`; no Docker `/data/brio.db`). |
| `BRIO_SMTP_URL` | Recomendada | URL SMTP (`smtps://usuario:senha@smtp.provedor.com:465`). Sem ela, em dev/demo os e-mails vão para `BRIO_OUTBOX`. |
| `BRIO_MAIL_FROM` | Recomendada | Remetente (ex.: `"Edson Cantuaria <contato@seudominio.com>"`). |
| `BRIO_MAIL_LOG` | Não | Defina `1` apenas em demo sem SMTP para gravar e-mails em log em produção. |
| `BRIO_ASAAS_API_KEY` | Opcional | Chave de API do Asaas (sandbox ou produção) para emitir/conferir boletos automaticamente. Sem ela, o modo manual funciona completo. |
| `BRIO_ASAAS_ENV` | Opcional | `sandbox` (padrão) ou `production`. |
| `BRIO_ASAAS_WEBHOOK_TOKEN` | Opcional | Token aleatório (32–255 chars) configurado no webhook do Asaas (validado no header `asaas-access-token`). |
| `BRIO_AI_KEY` | Opcional | Chave OpenRouter para rascunho de proposta com IA (desligado por padrão). |

## 3. Configurar envio de e-mail (SMTP)

1. Gere uma credencial SMTP (Resend SMTP, Brevo, Amazon SES, Postmark ou Gmail com senha de app de 16 caracteres).
2. Configure `BRIO_SMTP_URL` e `BRIO_MAIL_FROM` no `.env` (permissão `chmod 600`).
3. Teste criando uma proposta, enviando e clicando em **Enviar por e-mail** (ou usando **Esqueci a senha**). Em caso de erro de autenticação ou porta, o servidor registra `falha no envio de e-mail` no stderr do container e retorna HTTP 502 na interface.

## 4. Configurar boletos automáticos (Asaas)

1. Crie uma chave no **Sandbox do Asaas** (`sandbox.asaas.com`) para testar sem dinheiro real.
2. Defina `BRIO_ASAAS_API_KEY`, `BRIO_ASAAS_ENV=sandbox` e um `BRIO_ASAAS_WEBHOOK_TOKEN` forte.
3. No painel do Asaas, cadastre o webhook apontando para `https://<seu-dominio>/api/webhooks/asaas`, modo `SEQUENTIALLY`, marcando `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_DELETED` e `PAYMENT_REFUNDED`, informando o mesmo token no campo de autenticação (`asaas-access-token`).
4. Em qualquer proposta aceita, clique em **Emitir boleto no Asaas** na parcela desejada e use **Conferir agora** sempre que quiser consultar o status sob demanda.

## 5. Backup e restore dos dados

### Pelo próprio app (recomendado)
- **Backup:** abra **Conta e dados → Dados e backup → Baixar banco** (`GET /api/backup` gera cópia consistente via SQLite `VACUUM INTO`) ou **Exportar JSON**.
- **Restore do JSON:** em uma conta nova, use **Importar backup JSON**.

### Pelo container Docker (SQLite direto)
```sh
# Backup consistente a quente (sem parar o container):
docker exec edrin node -e "const {DatabaseSync}=require('node:sqlite'); const db=new DatabaseSync('/data/brio.db'); db.exec(\"VACUUM INTO '/data/backup.db'\");"
docker cp edrin:/data/backup.db ./edrin-backup-$(date +%F).db

# Restore (pare o container antes de substituir o arquivo):
docker compose -f deploy/docker-compose.yml stop edrin
docker cp ./edrin-backup-YYYY-MM-DD.db edrin:/data/brio.db
docker compose -f deploy/docker-compose.yml start edrin
```

## 6. Teste rápido de saúde (< 1 minuto)

Com o servidor rodando em `http://localhost:3000`:

1. `curl -sf http://localhost:3000/health` → deve responder `{"ok":true,...}`.
2. Abra `http://localhost:3000`, crie uma conta em **Criar minha primeira proposta**.
3. Preencha razão social e CPF/CNPJ em **Conta**, cadastre um cliente em **Clientes** e crie uma proposta a partir do modelo **Projeto de site** com 2 parcelas.
4. Envie a proposta, abra o link público em uma aba anônima, assine com o código registrado em `data/outbox.log` (ou recebido por SMTP).
5. Volte para a proposta no Edrin: as 2 parcelas aparecem em **Cobranças por boleto** prontas para colar linha digitável/PDF ou emitir no Asaas, e o sino de notificações mostra os eventos do cliente.
