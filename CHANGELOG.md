# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/)
and the project adheres to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## Unreleased

- New visual identity (two-part form), Lexend and Albert Sans, IBM Carbon icons and a new logo.
- English as the default language, with complete Spanish and Portuguese.
- Client links now require identity confirmation by emailed code before any proposal content is sent; new links are HMAC-signed.
- Side navigation, account menu, editor tabs on narrow screens and inline creation of clients, templates and catalog items.
- Proposals sent earlier keep their original PDF colours.

## [Unreleased]

### Added
- Public demo generator at `/demo`: anyone can fill in issuer, client, scope, items, validity, installments (half up front optional) and terms, see the real A4 preview and download the proposal PDF (PT/EN, paper/ink palettes, optional logo) without an account. Nothing leaves the browser; the last proposals of the session stay listed on the page and the PDF states it is a demo, not a signed contract. The landing links to it ("Generate a PDF, no account").

### Changed
- Rebrand: **Brio is now Edrin**. New name in the UI, landing, metadata, manifest, logo, favicon and PWA icons, emails, notifications, READMEs and `package.json`.
- New visual identity: dominant editorial ink field (landing, app shell, PDF cover) with paper reading surfaces and a restrained review red used for actions, rules and marks. Radii 4 to 8 px, flatter shadows, new "E" mark.
- Proposal and charge statuses now pair an icon with the label: draft (dashed), sent and viewed (review red), accepted (solid ink with a check), declined (hatched and struck), expired (dashed, clock). No information was lost.
- New landing structure: proposal-under-review layout (marked headline, paper sheet with margin notes, numbered revision log) replaces the two-column hero.
- Export format name is now `edrin-export`; downloads are named `edrin-*`. Old `brio-export` files are still accepted on import.
- Language and theme cookies renamed to `edrin_lang` and `edrin_theme` (the old cookies are still read until the new ones are set).

### Kept on purpose
- `BRIO_*` environment variables, `brio.db`, the `brio_session` cookie and the `brio-totp` key-derivation context keep their names so existing deployments, sessions and encrypted authenticator secrets keep working. Public client links and signature verification are unchanged.

## [0.3.1] - 2026-12-04

UI/UX polish from a visual audit at 1440 and 390 px. No schema, API or behavior change.

### Changed

- Sign-in, sign-up, forgot and reset screens share a split layout: the form on one side and, on desktop, the real proposal life cycle (draft, sent, viewed, accepted) on the other. The side panel is hidden on mobile.
- Proposals list on mobile is a stack of cards (title, client, status, validity, total, row menu) instead of a table that overflowed the viewport.
- On a sent proposal, the optional gov.br / ICP-Brasil attachment is a collapsed section ("Optional") that opens by itself once a signed PDF is attached, so the client link and send actions come first.
- Today status summary reads "2 Viewed" instead of "Viewed:2" and mutes empty statuses.
- New proposal screen explains what a template keeps; landing FAQ uses two columns on desktop.
- Warning markers in the send checklist no longer use a Unicode symbol.
- Landing and README screenshots regenerated.

### Fixed

- The history of a sent proposal showed the raw key `signed_issuer`; it now reads "Assinada por você ao enviar" (EN: "Signed by you on sending").

## [0.3.0] - 2026-12-03

### Added

- Installment boleto billing for accepted proposals: each installment creates a charge (`open`, `paid`, `overdue`, `canceled`) visible on the proposal, Today ("due tomorrow", "paid yesterday"), Results and the public client link.
- Manual boleto mode (default): paste 47/48-digit FEBRABAN digitable line (with modulo 10/11 check-digit validation and post-2025-02-22 due-date factor reset), auto-extract bank, due date and amount, attach boleto PDF, share copy/download with the client and mark paid with date. Declares honestly that no public lookup exists for third-party boletos.
- Automatic boleto mode via `BoletoProvider` interface with an initial Asaas driver (`BRIO_ASAAS_API_KEY`, sandbox/production), authenticated idempotent webhook (`POST /api/webhooks/asaas`, `asaas-access-token`), "Check now" button and a fake driver for tests. Efí Bank and Banco Inter documented as next drivers.
- Owner notifications (in-app bell + email via SMTP/log) on client view, comment, acceptance, decline and boleto settlement; direct "Send by email" button for proposals and reminders.
- Interactive optional items on the public proposal link: clients toggle optionals with live total recalculation; selections persist in `versions.selected_optionals` without breaking the issuer Ed25519 signature seal.
- Issuer replies to client comments (shown on the public link) and visual version comparison (v1 → v2 diff of total and items).
- Global search (`Ctrl+K` / `Cmd+K`), keyboard shortcuts (`Alt+N`, `Esc`) and quick light/dark theme toggle in the sidebar.
- Guided 4-step onboarding checklist, recent activity feed, status summary and daily billing alerts on the Today screen (2-column desktop layout).
- Production deployment package (`deploy/docker-compose.yml` within 192 MB / 0.25 CPU / read-only / cap_drop ALL, `deploy/cloudflared.ingress.example.yml`, `GET /health`) and `docs/runbook.md`.
- Attach a PDF signed outside Brio (gov.br or ICP-Brasil certificate, PAdES). Brio checks the file is this version (the document code printed on it), that it was not changed after signing and that the signature matches the embedded certificate, then shows signer, issuer and date. Certificate chain and revocation are NOT checked: a link to the official ITI validator is next to it.
- Currency per proposal (BRL or USD). English proposals default to USD, Portuguese to BRL; the choice is free and values are never converted. PDF, client link, lists, follow-up message and exports use it. Today and Results never add BRL to USD: one total per currency, and a currency switch in Results.
- Optional authenticator (TOTP, RFC 6238): once on, sending and extending a proposal also require a 6-digit code (or a single-use recovery code). Secret encrypted at rest, codes not reusable, disabling needs password and code. Recorded in the signature method.
- The editor lists exactly what is missing before sending (client, client email, issuer data, title, item names, quantity 0, phase and clause titles), focuses the field on click and flags items priced at 0 as a warning.
- "Create with AI": describe the proposal in a prompt and get an editable draft. OpenRouter, free model first, cheap DeepSeek as fallback; optional (`BRIO_AI_KEY`). Output is validated and never executed; prices the user did not state stay blank.
- Store logo (PNG/JPG, checked by bytes) on the PDF cover, client link and menu; frozen in the sent version.
- Templates can be created (blank or from the sample) and edited.
- Report: won, open and lost value, win rate, funnel, by month, by client, top items, decline reasons, CSV export.

### Changed

- Editor loads `@react-pdf/renderer` and `pdfjs-dist` on demand (fast token-styled preview on open, full rasterized A4 PDF on click or download), eliminating initial main-thread blocking and raising mobile Lighthouse performance from 80 to >= 95.
- Renamed "Down payment" / "Entrada" wording to "First installment" / "Primeira parcela" (no deposit/signal terminology).
- Upgraded landing page hero with desktop + mobile real-screenshot composition and high-contrast ink CTA band; cleared all ESLint and `metadataBase` warnings.
- Drafts always save, even with an empty item name or quantity 0; the strict check now happens when sending (`fields_missing`).
- Sending and extending are rate limited; the sign panel no longer misaligns fields and buttons.
- Proposals, clients, catalog and templates are paginated and searched in SQL (20 per page).
- Full-width layout, compact form fields, collapsible editor and account sections, catalog and clients as tables.

## [0.2.0] - 2026-12-03

### Added

- Complete professional proposal: context, objectives, approach, scope, deliverables, out of scope, assumptions, timeline phases, grouped items, optional items (outside the total), payment methods, clauses with presets (revisions, IP, confidentiality, cancellation, deadlines, LGPD), next steps and an "About" block from the issuer profile.
- Issuer profile (legal name, CPF/CNPJ, phone, website, address, about, payment details) and client tax ID.
- Electronic signature (Law 14.063/2020): issuer signs on sending with the account password; client signs with name, CPF/CNPJ and a 6-digit code sent by email, with explicit consent. Records IP, user agent, server time, document SHA-256 and an Ed25519 seal.
- Public verification page (`/verificar`) that recomputes the hash and checks the seal; signature record and verification code in the PDF.
- SMTP delivery (`BRIO_SMTP_URL`, `BRIO_MAIL_FROM`); `BRIO_MAIL_LOG=1` to allow log-only mail in demos.
- Signature evidence travels in the JSON export.

### Changed

- Sending and extending validity now require the account password. The "simple acceptance" of 0.1.0 is replaced by the signature flow.
- Not ICP-Brasil and no trusted timestamp; clause templates need legal review.

## [0.1.0] - 2026-12-03

### Added

- Accounts (scrypt, session cookie), clients, item catalog, proposal and terms templates.
- Proposals with versions, history and statuses (draft, sent, viewed, accepted, declined, expired).
- Calculation in integer cents: discount, tax (added or included), entry, installments, validity.
- Editor with autosave and a live preview that is the real A4 PDF, in Portuguese and English, two palettes.
- Public client link (no login): view, comment, accept, decline, expiry, revocation, view logging.
- "Today" screen with what needs attention and a suggested follow-up message; results with sample size.
- JSON export and import, CSV import and export, database backup, account deletion.
- PWA, light and dark themes, landing page, Brio logo and icons.
- Tests: unit, integration, Playwright journeys, axe, visual regression at 1440 and 390.
[Unreleased]: https://github.com/edsoncantuaria/proposta-pdf/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/edsoncantuaria/proposta-pdf/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/edsoncantuaria/proposta-pdf/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/edsoncantuaria/proposta-pdf/releases/tag/v0.1.0
