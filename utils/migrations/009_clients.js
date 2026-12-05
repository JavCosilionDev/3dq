/**
 * Migration: Clientes y ventas por cliente
 * Version: 9
 *
 * Agrega el catálogo de clientes definidos y enlaza las cotizaciones con un
 * cliente. Las cotizaciones sin cliente quedan como público general.
 */

exports.up = function(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_clients_name ON clients(name);
  `);

  const columns = new Set(
    db.prepare('PRAGMA table_info(quotes)').all().map((column) => column.name)
  );

  if (!columns.has('client_id')) {
    db.exec('ALTER TABLE quotes ADD COLUMN client_id INTEGER');
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_quotes_client_id ON quotes(client_id);
  `);
};

exports.down = function(db) {
  db.exec('DROP INDEX IF EXISTS idx_quotes_client_id');
  db.exec('DROP INDEX IF EXISTS idx_clients_name');
  db.exec('DROP TABLE IF EXISTS clients');
};
