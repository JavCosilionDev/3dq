const assert = require('node:assert/strict');
const test = require('node:test');
const Database = require('better-sqlite3');
const { calculateDepreciationPerHour } = require('../utils/printer-cost');
const migration = require('../utils/migrations/007_recalculate_printer_depreciation');

test('calcula la depreciación por hora con mantenimiento', () => {
  assert.equal(calculateDepreciationPerHour(18000, 1500, 5000), 3.9);
  assert.equal(calculateDepreciationPerHour(1099, 109.9, 8736), 0.14);
  assert.equal(calculateDepreciationPerHour(100, 0, 10), 10);
  assert.equal(calculateDepreciationPerHour(1, 0, 3), 0.33);
});

test('devuelve cero cuando la vida útil no es válida', () => {
  assert.equal(calculateDepreciationPerHour(1000, 100, 0), 0);
  assert.equal(calculateDepreciationPerHour(1000, 100, -5), 0);
  assert.equal(calculateDepreciationPerHour('no-numero', 100, 10), 0);
});

test('la migración 007 recalcula la depreciación guardada', () => {
  const db = new Database(':memory:');

  try {
    db.exec(`
      CREATE TABLE printers (
        id INTEGER PRIMARY KEY,
        price REAL,
        service_cost REAL,
        depreciation_time REAL,
        depreciation_per_hour REAL
      )
    `);
    db.prepare(`
      INSERT INTO printers (id, price, service_cost, depreciation_time, depreciation_per_hour)
      VALUES (?, ?, ?, ?, ?)
    `).run(1, 18000, 1500, 5000, 0);

    migration.up(db);

    const row = db.prepare('SELECT depreciation_per_hour FROM printers WHERE id = 1').get();
    assert.equal(row.depreciation_per_hour, 3.9);
  } finally {
    db.close();
  }
});
