/**
 * Migration: Recalcular la depreciación por hora de las impresoras
 * Version: 7
 *
 * El valor pasa a depender solo de los datos de la impresora:
 * (precio + mantenimiento) / vida útil.
 */

const { calculateDepreciationPerHour } = require('../printer-cost');

exports.up = function(db) {
  const printers = db.prepare(`
    SELECT id, price, service_cost, depreciation_time
    FROM printers
  `).all();
  const update = db.prepare('UPDATE printers SET depreciation_per_hour = ? WHERE id = ?');

  for (const printer of printers) {
    update.run(
      calculateDepreciationPerHour(printer.price, printer.service_cost, printer.depreciation_time),
      printer.id
    );
  }
};

exports.down = function() {
  console.log('La migración 007 no se revierte automáticamente');
};
