// Migrações versionadas e só para frente. Nunca edite uma já publicada: crie a próxima.
export const migrations: { id: number; name: string; sql: string }[] = [
  {
    id: 1,
    name: "base",
    sql: `
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR','en')),
  currency TEXT NOT NULL DEFAULT 'BRL',
  issuer_email TEXT NOT NULL DEFAULT '',
  proposal_seq INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE TABLE clients (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX clients_ws ON clients(workspace_id);
CREATE TABLE catalog_items (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  created_at TEXT NOT NULL
);
CREATE INDEX catalog_ws ON catalog_items(workspace_id);
CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX templates_ws ON templates(workspace_id);
CREATE TABLE proposals (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  number INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (workspace_id, number)
);
CREATE INDEX proposals_ws ON proposals(workspace_id);
CREATE TABLE versions (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('rascunho','enviada','vista','aceita','recusada','expirada')),
  data TEXT NOT NULL,
  total_cents INTEGER NOT NULL DEFAULT 0,
  token TEXT UNIQUE,
  doc_hash TEXT,
  decline_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sent_at TEXT,
  expires_at TEXT,
  viewed_at TEXT,
  responded_at TEXT,
  UNIQUE (proposal_id, version)
);
CREATE INDEX versions_proposal ON versions(proposal_id);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  version_id TEXT REFERENCES versions(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  meta TEXT NOT NULL DEFAULT '{}',
  at TEXT NOT NULL
);
CREATE INDEX events_proposal ON events(proposal_id);
CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version_id TEXT NOT NULL REFERENCES versions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE acceptances (
  version_id TEXT PRIMARY KEY REFERENCES versions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  doc_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL
);
`,
  },
  {
    id: 2,
    name: "perfil_do_emissor_e_assinaturas",
    sql: `
ALTER TABLE workspaces ADD COLUMN legal_name TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN document TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN phone TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN website TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN about TEXT NOT NULL DEFAULT '';
ALTER TABLE workspaces ADD COLUMN payment_info TEXT NOT NULL DEFAULT '';
ALTER TABLE clients ADD COLUMN document TEXT NOT NULL DEFAULT '';
CREATE TABLE signing_keys (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  public_pem TEXT NOT NULL,
  private_pem TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE signatures (
  id TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES versions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('issuer','client')),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  document TEXT NOT NULL,
  email TEXT NOT NULL,
  method TEXT NOT NULL,
  signed_at TEXT NOT NULL,
  ip TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  doc_hash TEXT NOT NULL,
  seal TEXT NOT NULL,
  UNIQUE (version_id, role)
);
CREATE TABLE signature_challenges (
  id TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES versions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  document TEXT NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_challenges_version ON signature_challenges(version_id, created_at);
`,
  },
  {
    id: 3,
    name: "logo_da_loja",
    sql: `ALTER TABLE workspaces ADD COLUMN logo TEXT NOT NULL DEFAULT '';`,
  },
  {
    id: 4,
    name: "autenticador_totp",
    sql: `
ALTER TABLE users ADD COLUMN totp_secret TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN totp_last_step INTEGER NOT NULL DEFAULT 0;
CREATE TABLE recovery_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX idx_recovery_user ON recovery_codes(user_id);
`,
  },
  {
    id: 5,
    name: "pdf_assinado_externo",
    sql: `
CREATE TABLE external_signatures (
  version_id TEXT PRIMARY KEY REFERENCES versions(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  size INTEGER NOT NULL,
  pdf BLOB NOT NULL,
  signatures TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);
`,
  },
  {
    id: 6,
    name: "notificacoes",
    sql: `
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  proposal_id TEXT REFERENCES proposals(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX notifications_ws ON notifications(workspace_id, read_at, created_at);
`,
  },
  {
    id: 7,
    name: "cobrancas_boleto",
    sql: `
CREATE TABLE charges (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES versions(id) ON DELETE CASCADE,
  installment_no INTEGER NOT NULL,
  installment_total INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'BRL',
  due_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aberto','pago','vencido','cancelado')),
  mode TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual','provider')),
  provider TEXT NOT NULL DEFAULT '',
  provider_id TEXT,
  digitable_line TEXT NOT NULL DEFAULT '',
  bank_code TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  boleto_url TEXT NOT NULL DEFAULT '',
  pdf BLOB,
  pdf_filename TEXT NOT NULL DEFAULT '',
  paid_at TEXT,
  last_checked_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (version_id, installment_no)
);
CREATE INDEX charges_ws ON charges(workspace_id, status, due_date);
CREATE INDEX charges_proposal ON charges(proposal_id);
CREATE INDEX charges_provider ON charges(provider, provider_id);
CREATE TABLE webhook_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);
`,
  },
  {
    id: 8,
    name: "opcionais_escolhidos",
    sql: `ALTER TABLE versions ADD COLUMN selected_optionals TEXT NOT NULL DEFAULT '[]';`,
  },
  {
    id: 9,
    name: "anexos_proposta",
    sql: `
CREATE TABLE proposal_attachments (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  size INTEGER NOT NULL,
  mime TEXT NOT NULL,
  content BLOB NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX attachments_proposal ON proposal_attachments(proposal_id);
`,
  },
  {
    id: 10,
    name: "lembrete_automatico",
    sql: `
ALTER TABLE workspaces ADD COLUMN auto_remind_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE versions ADD COLUMN auto_reminded_at TEXT;
`,
  },
  {
    id: 11,
    name: "foto_cliente",
    sql: `ALTER TABLE clients ADD COLUMN avatar TEXT NOT NULL DEFAULT '';`,
  },
  {
    id: 12,
    name: "idioma_da_interface_e_codigos_de_acesso",
    sql: `
ALTER TABLE workspaces ADD COLUMN interface_locale TEXT CHECK (interface_locale IS NULL OR interface_locale IN ('pt-BR','en','es'));
ALTER TABLE versions ADD COLUMN render_style INTEGER;
CREATE TABLE access_codes (
  id TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES versions(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX access_codes_version ON access_codes(version_id, created_at);
`,
  },
];
