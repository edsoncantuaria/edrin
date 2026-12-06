// Limpa os dados da demonstração mantendo o schema, para o reset periódico sem derrubar o servidor.
// O servidor mantém uma conexão aberta no mesmo arquivo (WAL): apagar linhas por outra conexão é
// visível para ele na hora; substituir o arquivo não seria.
import { DatabaseSync } from "node:sqlite";
import { truncateSync } from "node:fs";

const file = process.env.BRIO_DB ?? "/data/brio.db";
const db = new DatabaseSync(file);
db.exec("PRAGMA busy_timeout = 5000;");
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations'")
  .all();
for (const { name } of tables) db.exec(`DELETE FROM "${name}"`);
db.close();

const outbox = process.env.BRIO_OUTBOX ?? "/data/outbox.log";
try {
  truncateSync(outbox);
} catch {}

console.log("demo-wipe: dados da demonstracao apagados");
