<a id="readme-top"></a>

<div align="center">

<img src="./design/logo/logo.svg" alt="Brio logo" width="160">

<p align="center">
  <b>Commercial proposals: write, send as a link or A4 PDF, follow, close.</b><br />
  For people who bill by the project and want to know when a proposal was opened, what expires and what closed.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> · <a href="#what-it-is">What it is</a> · <a href="#install">Install</a> · <a href="#how-to-test">Tests</a> · <a href="LICENSE">License</a>
</p>

<p align="center">
  <b>English</b> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a>
</p>

</div>

> [!IMPORTANT]
> Version 0.3.1, single instance (one owner per workspace), ready to use in production on your own server. Proposals use advanced electronic signature (Brazilian Law 14.063/2020) with optional gov.br/ICP-Brasil PDF attachment, and installment boleto billing (manual or via Asaas). Set `BRIO_SMTP_URL` so emails reach people; without it they go to a log file. See [docs/runbook.md](docs/runbook.md).

<div align="center">
  <img src="./docs/screenshots/hero.jpg" alt="Brio landing page: headline, call to action, and the editor with the PDF preview and the phone link" width="760">
</div>

<div align="center">
  <img src="./docs/screenshots/editor.jpg" alt="Brio editor: item form on the left and the A4 PDF preview on the right" width="760">
</div>

<div align="center">
  <img src="./docs/assets/preview.gif" alt="Brio screens in sequence: Today, proposals list, editor with the PDF preview and the client link on a phone" width="760">
</div>

## What it is

Brio is a proposal system, not a form that prints a PDF. You write a proposal from a template, pick the client, pull items from the catalog, and the total, discount, tax and installments are calculated for you. The preview beside the form is the real PDF (English or Portuguese, two palettes).

You send a link. The client reads, comments, accepts or declines without an account. The sent version locks; editing opens version 2 and the old link says so. A "Today" screen shows how much is waiting for an answer and what needs attention, each with a suggested message to copy.

Stack: Next.js 16 (App Router, TypeScript), SQLite through `node:sqlite`, `@react-pdf/renderer` in the browser. AI is optional and off by default.

## What it is not

- AI draft (optional): describe the proposal and get an editable draft; free OpenRouter model first, DeepSeek as cheap fallback. Your text goes to the provider, so keep client secrets out.
- Optional authenticator (TOTP) for sending and signing, with recovery codes.
- Optional gov.br / ICP-Brasil: sign the PDF outside, attach it; Brio checks document and signature integrity and shows the signer (the ITI validator checks the certificate chain).
- Electronic signature: issuer signs on sending (account password), client signs with name, CPF/CNPJ and an emailed 6-digit code; Ed25519-sealed record, public verification page. No ICP-Brasil, no trusted timestamp. Not legal advice: have a lawyer review the clause templates.
- Installment boleto billing: each accepted installment becomes a charge (`open`, `paid`, `overdue`, `canceled`) in manual mode (47/48-digit digitable line with check-digit validation, bank/due-date extraction, PDF attachment and manual settlement) or automatic mode via `BoletoProvider` (initial Asaas driver with sandbox, authenticated webhook and "Check now"). Pix, credit cards and tax invoicing are out of scope.
- Not bulk email: proposal/reminder emails and event alerts are sent one-to-one via your configured SMTP (`BRIO_SMTP_URL`).
- Not multi-user: one owner per workspace (the schema already carries `workspace_id`).
- Not horizontally scalable: rate limiting and the expiry job live in memory.

## Quickstart

Node 22.13 or newer.

```sh
git clone https://github.com/edsoncantuaria/proposta-pdf
cd proposta-pdf
npm ci
npm run dev        # http://localhost:3000
```

Create an account on the landing page, pick the "Projeto de site" template, choose a client and press "Enviar proposta". For a populated demo, in a second terminal: `npm run seed` (optional sample data, account `demo@brio.test`, password in `scripts/seed.mjs`).

## Install

Production runs the standalone server.

```sh
npm ci
npm run build
BRIO_SECRET="a-long-random-phrase" BRIO_BASE_URL="https://your.domain" npm start
```

Or with Docker: `docker build -t brio .` and `docker run -p 3000:3000 -v brio-data:/data -e BRIO_SECRET=... -e BRIO_BASE_URL=... brio`. Variables are listed in `.env.example`. `BRIO_SECRET` is required in production; use `https` in `BRIO_BASE_URL` so the session cookie is `Secure`.

## Run as a demo (Docker)

Production image, port 3000, SQLite in a volume at `/data`:

```sh
docker build -t edsondev-demo-brio .
docker run -d --name edsondev-demo-brio -p 3000:3000 \
  -e BRIO_BASE_URL=https://brio.edsondev.com.br -e DEMO_RESET_HOURS=6 \
  -m 192m -v brio_data:/data edsondev-demo-brio
```

On the first boot the entrypoint generates a random `BRIO_SECRET` persisted in the volume (`/data/brio_secret.txt`,
never committed), waits for the server, seeds the sample data through the API (`scripts/seed.mjs`; account
`demo@brio.test` / `demo-brio-2026`) and keeps e-mail in the outbox file (`BRIO_MAIL_LOG=1`, `/data/outbox.log`) —
no SMTP is contacted. A background loop wipes the data and re-seeds every `DEMO_RESET_HOURS` hours
(default 6; `0` disables it), logging each reset to stdout without dropping the server. Health check: `GET /health`.

Demo credential: `demo@brio.test` / `demo-brio-2026`.

## How to test

```sh
npm run check      # glossary, design tokens, lint, types, 140 unit and integration tests
npm run build
npx playwright test  # 29 end-to-end tests (17 more are skipped by design per viewport), axe, visual regression at 1440 and 390 (needs Google Chrome)
```

The same commands run in `.github/workflows/ci.yml`. The visual baselines in `tests/e2e/__screenshots__` were generated on one Linux machine; another OS may render fonts differently and need `--update-snapshots`.

## What it validates

| Rule | Covered by |
| --- | --- |
| CPF and CNPJ check digits | `tests/unit/br.test.ts` |
| Boleto digitable line (47/48 digits) check digits, bank and due-date extraction | `tests/unit/boleto.test.ts` |
| Money arithmetic in cents: totals, discount, tax and installments | `tests/unit/money.test.ts` |
| Proposal status transitions (locked after sending, new version on edit) | `tests/unit/status.test.ts`, `tests/integration/proposals.test.ts` |
| Signed PDF integrity and signer extraction | `tests/unit/pades.test.ts` |
| Authenticator (TOTP) and recovery codes | `tests/integration/totp.test.ts` |
| Charges lifecycle: open, paid, overdue, canceled | `tests/integration/charges.test.ts` |
| CNPJ lookup response handling | `tests/unit/cnpj-lookup.test.ts` |
| Accessibility (axe, color-contrast on) and visual regression at 1440 and 390 | `tests/e2e/a11y.spec.ts`, `tests/e2e/visual.spec.ts` |
| Landing motion: hero path animates and ends complete, reduced motion shows the final state, sections reach full opacity | `tests/e2e/landing-motion.spec.ts` |

## Decisions

Trade-offs (SQLite, browser-side PDF, simple acceptance, in-memory limits) are in [docs/decisoes.md](docs/decisoes.md), the layout in [docs/arquitetura.md](docs/arquitetura.md), the product scope in [docs/produto.md](docs/produto.md) and the results in [docs/relatorio.md](docs/relatorio.md).

| Path | Owns |
| --- | --- |
| `src/app/` | pages, API routes, manifest |
| `src/lib/service/` | business rules (proposals, accounts, library, data) |
| `src/lib/pdf/` | the PDF document, shared by preview, download and tests |
| `design/` | tokens and logo, the source of the generated CSS |
| `tests/` | unit, integration and end-to-end tests |
| `docs/screenshots/` | real captures used in this README |

## i18n

Interface and PDF in Portuguese (default) and English. The language comes from the account, then the `brio_lang` cookie, then the browser. The landing page has a switch.

## FAQ

**Does the client need an account?** No. The link has a 128-bit token, an expiry and can be revoked.

**Is the signature legally valid?** It is an advanced electronic signature (Law 14.063/2020; MP 2.200-2/2001 art. 10 §2): the parties agree to the method in a clause printed in the PDF. It stores name, tax ID, email, IP, server time, document SHA-256 and an Ed25519 seal, checkable at `/verificar`. It is not ICP-Brasil and the time is the server clock. Use a certificate where required, and have a lawyer review.

**Can I get my data out?** Yes: JSON export, CSV, database backup, and account deletion in the Account screen.

## Troubleshooting

- **Nobody receives the reset email.** Expected: messages go to `data/outbox.log` (`BRIO_OUTBOX`).
- **Dates look off by hours.** The display timezone is `America/Sao_Paulo`; set `NEXT_PUBLIC_BRIO_TZ` at build time to change it.
- **`ExperimentalWarning: SQLite`.** `node:sqlite` is still flagged experimental in Node 22 and 24.

## Roadmap

- [x] Accounts, clients, catalog, templates, versions, history, statuses
- [x] Live A4 preview, PDF in PT and EN, two palettes
- [x] Client link: view, comment, accept, decline, expiry
- [x] Export, import, backup, delete account, PWA
- [ ] SMTP driver and weekly summary email
- [ ] Optional items the client toggles, with the total recalculating
- [ ] Teams and roles
- [ ] Memory measurement in a 192 MB container

## Contributing

Issues and small fixes are welcome. For a large change, open an issue first.

## License

MIT. See [LICENSE](LICENSE). Hanken Grotesk is under the SIL OFL (`public/fonts/OFL-HankenGrotesk.txt`).

## Privacy

Everything stays in your SQLite file. The product makes no outbound requests. The client's IP is stored only as an HMAC; the document fingerprint and accepted name are stored with the acceptance.

---

<div align="center">

Built by <a href="https://github.com/edsoncantuaria">@edsoncantuaria</a> · <a href="https://edsondev.com.br">edsondev.com.br</a>

</div>
