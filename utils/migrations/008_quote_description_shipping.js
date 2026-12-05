/**
 * Migration: Descripción de la cotización y datos de envío
 * Version: 8
 *
 * Agrega la descripción del trabajo a la cotización y una tabla para los
 * datos de entrega que se muestran en la imagen PNG.
 */

exports.up = function(db) {
  const columns = new Set(
    db.prepare('PRAGMA table_info(quotes)').all().map((column) => column.name)
  );

  if (!columns.has('description')) {
    db.exec('ALTER TABLE quotes ADD COLUMN description TEXT');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS quote_shipping (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_id INTEGER NOT NULL UNIQUE,
      address TEXT,
      address_ext TEXT,
      address_int TEXT,
      postal_code TEXT,
      city TEXT,
      state TEXT,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_quote_shipping_quote_id
      ON quote_shipping(quote_id);
  `);
};

exports.down = function(db) {
  db.exec('DROP TABLE IF EXISTS quote_shipping');
};
