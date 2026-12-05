/**
 * Migration: Ajuste de textos del ticket
 * Version: 11
 *
 * Actualiza los valores por defecto existentes sin sobrescribir textos que el
 * usuario ya haya personalizado.
 */

const THANKS_OLD = 'Gracias por tu compra <3';
const THANKS_NEW = 'Gracias por tu compra ♥';
const CARE_OLD = 'Para conservarla en buen estado evita la exposición prolongada al sol.';
const CARE_NEW = 'Para conservarlo en buen estado evita la exposición prolongada al sol.';

exports.up = function(db) {
  db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?')
    .run(THANKS_NEW, 'ticket_thanks', THANKS_OLD);
  db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?')
    .run(CARE_NEW, 'ticket_care_note', CARE_OLD);
};

exports.down = function(db) {
  db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?')
    .run(THANKS_OLD, 'ticket_thanks', THANKS_NEW);
  db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?')
    .run(CARE_OLD, 'ticket_care_note', CARE_NEW);
};
