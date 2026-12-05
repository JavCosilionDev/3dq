const assert = require('node:assert/strict');
const test = require('node:test');
const Database = require('better-sqlite3');
const { mergeQuoteFilaments } = require('../services/pdf/document');
const migration008 = require('../utils/migrations/008_quote_description_shipping');
const migration009 = require('../utils/migrations/009_clients');
const migration011 = require('../utils/migrations/011_ticket_wording');

function createDb() {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE filaments (
      id INTEGER PRIMARY KEY,
      type TEXT
    );
    CREATE TABLE quote_filaments (
      id INTEGER PRIMARY KEY,
      quote_id INTEGER,
      filament_id INTEGER,
      filament_name TEXT,
      filament_price_per_gram REAL,
      grams_used REAL,
      total_cost REAL,
      color_name TEXT,
      color_hex TEXT,
      purge_grams REAL
    );
  `);
  db.prepare('INSERT INTO filaments (id, type) VALUES (?, ?)').run(1, 'PLA');
  db.prepare(`
    INSERT INTO quote_filaments (
      quote_id, filament_id, filament_name, filament_price_per_gram,
      grams_used, total_cost, color_name, color_hex, purge_grams
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(49, 1, 'PLA', 1, 120, 120, 'Naranja', '#FF6A00', 5);
  return db;
}

test('reconstruye los filamentos y colores de la cotización', () => {
  const db = createDb();

  try {
    const merged = mergeQuoteFilaments(db, 49, [
      { tipo: 'filamento', material: 'VIEJO', gramos: 1, color: 'Azul', visible: true },
      { tipo: 'hardware', texto: 'Tornillo', visible: true },
    ]);

    assert.deepEqual(merged, [
      {
        tipo: 'filamento',
        material: 'PLA',
        gramos: 120,
        color: 'Naranja',
        color_hex: '#FF6A00',
        purge_grams: 5,
        visible: true,
      },
      { tipo: 'hardware', texto: 'Tornillo', visible: true },
    ]);
  } finally {
    db.close();
  }
});

test('descarta filamentos guardados cuando la cotización no tiene', () => {
  const db = createDb();

  try {
    const merged = mergeQuoteFilaments(db, 50, [
      { tipo: 'filamento', material: 'VIEJO', gramos: 1, visible: true },
      { tipo: 'descripcion', texto: 'Texto', visible: true },
    ]);

    assert.deepEqual(merged, [{ tipo: 'descripcion', texto: 'Texto', visible: true }]);
  } finally {
    db.close();
  }
});

test('la migración 008 agrega la descripción y la tabla de envío', () => {
  const db = new Database(':memory:');

  try {
    db.exec('CREATE TABLE quotes (id INTEGER PRIMARY KEY)');
    migration008.up(db);

    const columns = db.prepare('PRAGMA table_info(quotes)').all().map((column) => column.name);
    assert.ok(columns.includes('description'));

    const shippingColumns = db.prepare('PRAGMA table_info(quote_shipping)').all().map((column) => column.name);
    assert.ok(shippingColumns.includes('address'));
    assert.ok(shippingColumns.includes('postal_code'));
    assert.ok(shippingColumns.includes('notes'));
  } finally {
    db.close();
  }
});

test('la migración 009 agrega clientes y el vínculo en cotizaciones', () => {
  const db = new Database(':memory:');

  try {
    db.exec('CREATE TABLE quotes (id INTEGER PRIMARY KEY)');
    migration009.up(db);

    const clientColumns = db.prepare('PRAGMA table_info(clients)').all().map((column) => column.name);
    assert.ok(clientColumns.includes('name'));
    assert.ok(clientColumns.includes('phone'));
    assert.ok(clientColumns.includes('email'));

    const quoteColumns = db.prepare('PRAGMA table_info(quotes)').all().map((column) => column.name);
    assert.ok(quoteColumns.includes('client_id'));
  } finally {
    db.close();
  }
});

test('la migración 011 actualiza los textos por defecto del ticket', () => {
  const db = new Database(':memory:');

  try {
    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)');
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
      .run('ticket_thanks', 'Gracias por tu compra <3');
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
      .run('ticket_care_note', 'Para conservarla en buen estado evita la exposición prolongada al sol.');

    migration011.up(db);

    assert.equal(
      db.prepare('SELECT value FROM settings WHERE key = ?').get('ticket_thanks').value,
      'Gracias por tu compra ♥'
    );
    assert.equal(
      db.prepare('SELECT value FROM settings WHERE key = ?').get('ticket_care_note').value,
      'Para conservarlo en buen estado evita la exposición prolongada al sol.'
    );
  } finally {
    db.close();
  }
});
