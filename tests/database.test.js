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
