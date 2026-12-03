const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  BUSY_TIMEOUT_MS,
  openDatabase,
  hasTable,
  countUserTables,
} = require('../utils/database');

function createTempDatabase(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), '3dq-db-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return { directory, file: path.join(directory, 'test.sqlite') };
}

test('aplica foreign_keys, WAL y busy_timeout', (t) => {
  const { file } = createTempDatabase(t);
  const db = openDatabase(file);

  try {
    assert.equal(db.pragma('foreign_keys', { simple: true }), 1);
    assert.equal(db.pragma('journal_mode', { simple: true }), 'wal');
    assert.equal(db.pragma('busy_timeout', { simple: true }), BUSY_TIMEOUT_MS);
  } finally {
    db.close();
  }
});

test('rechaza claves foráneas huérfanas y aplica el borrado en cascada', (t) => {
  const { file } = createTempDatabase(t);
  const db = openDatabase(file);

  try {
    db.exec(`
      CREATE TABLE parent (id INTEGER PRIMARY KEY);
      CREATE TABLE child (
        id INTEGER PRIMARY KEY,
        parent_id INTEGER NOT NULL REFERENCES parent(id) ON DELETE CASCADE
      );
    `);

    assert.throws(
      () => db.prepare('INSERT INTO child (parent_id) VALUES (?)').run(999),
      /FOREIGN KEY constraint failed/
    );

    db.prepare('INSERT INTO parent (id) VALUES (?)').run(1);
    db.prepare('INSERT INTO child (parent_id) VALUES (?)').run(1);
    db.prepare('DELETE FROM parent WHERE id = ?').run(1);

    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM child').get().count, 0);
  } finally {
    db.close();
  }
});

test('detecta tablas de usuario y la tabla settings', (t) => {
  const { file } = createTempDatabase(t);
  const db = openDatabase(file);

  try {
    assert.equal(countUserTables(db), 0);
    assert.equal(hasTable(db, 'settings'), false);

    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');

    assert.equal(countUserTables(db), 1);
    assert.equal(hasTable(db, 'settings'), true);
  } finally {
    db.close();
  }
});

test('no abre un archivo que no es una base SQLite', (t) => {
  const { file } = createTempDatabase(t);
  fs.writeFileSync(file, 'esto no es una base de datos');

  assert.throws(() => openDatabase(file));
});

test('la migración 006 renumera duplicados y crea el índice único', (t) => {
  const { file } = createTempDatabase(t);
  const db = openDatabase(file);

  try {
    db.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE quotes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quote_number TEXT NOT NULL
      );
      CREATE TABLE quote_documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quote_id INTEGER,
        payload_json TEXT NOT NULL
      );
      CREATE TABLE quote_pdf_exports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quote_id INTEGER,
        folio_origen TEXT,
        folio_salida TEXT,
        filename TEXT
      );
      CREATE TABLE quote_image_exports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quote_id INTEGER,
        folio TEXT,
        filename TEXT
      );
    `);
    db.prepare("INSERT INTO settings (key, value) VALUES ('quote_prefix', 'COT-3D-2026-')").run();

    const insert = db.prepare('INSERT INTO quotes (quote_number) VALUES (?)');
    for (const number of [
      'COT-3D-2026-0015',
      'COT-3D-2026-0015',
      'COT-3D-2026-0030',
      'COT-3D-2026-0030',
      'COT-3D-2026-0039',
    ]) {
      insert.run(number);
    }

    db.prepare('INSERT INTO quote_documents (quote_id, payload_json) VALUES (?, ?)').run(
      2,
      JSON.stringify({
        folio_origen: 'COT-3D-2026-0015',
        folio_salida: 'IMP26-0015',
        fecha_emision: '2026-09-16',
      })
    );
    db.prepare('INSERT INTO quote_pdf_exports (quote_id, folio_origen, folio_salida, filename) VALUES (?, ?, ?, ?)')
      .run(2, 'COT-3D-2026-0015', 'IMP26-0015', 'IMP26-0015.pdf');
    db.prepare('INSERT INTO quote_image_exports (quote_id, folio, filename) VALUES (?, ?, ?)')
      .run(2, 'IMP26-0015', 'IMP26-0015.png');

    require('../utils/migrations/006_unique_quote_number').up(db);

    const numbers = db.prepare('SELECT quote_number FROM quotes ORDER BY id')
      .all()
      .map((row) => row.quote_number);

    assert.deepEqual(numbers, [
      'COT-3D-2026-0015',
      'COT-3D-2026-0040',
      'COT-3D-2026-0030',
      'COT-3D-2026-0041',
      'COT-3D-2026-0039',
    ]);
    assert.equal(new Set(numbers).size, numbers.length);
    assert.throws(() => insert.run('COT-3D-2026-0015'), /UNIQUE constraint failed/);

    const document = JSON.parse(db.prepare('SELECT payload_json FROM quote_documents WHERE quote_id = 2').get().payload_json);
    assert.equal(document.folio_origen, 'COT-3D-2026-0040');
    assert.equal(document.folio_salida, 'IMP26-0040');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM quote_pdf_exports WHERE quote_id = 2').get().count, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM quote_image_exports WHERE quote_id = 2').get().count, 0);
  } finally {
    db.close();
  }
});
