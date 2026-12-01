const Database = require('better-sqlite3');

const BUSY_TIMEOUT_MS = 5000;

/**
 * Opens a SQLite database with the pragmas the app relies on.
 * - foreign_keys: the schema declares ON DELETE CASCADE/RESTRICT.
 * - journal_mode WAL: readers do not block the single writer.
 * - busy_timeout: waits instead of failing when another connection is writing.
 */
function openDatabase(dbPath, options = {}) {
  const db = new Database(dbPath, options);

  try {
    if (!options.readonly) {
      db.pragma('journal_mode = WAL');
    }
    db.pragma('foreign_keys = ON');
    db.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
  } catch (error) {
    db.close();
    throw error;
  }

  return db;
}

function hasTable(db, name) {
  const row = db
    .prepare("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name);
  return Boolean(row);
}

function countUserTables(db) {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .get();
  return row.count;
}

module.exports = {
  BUSY_TIMEOUT_MS,
  openDatabase,
  hasTable,
  countUserTables,
};
