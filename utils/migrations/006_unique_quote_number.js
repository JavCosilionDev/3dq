/**
 * Migration: Unicidad del número de cotización
 * Version: 6
 *
 * La API ya no acepta folios escritos a mano, pero la base puede tener
 * duplicados de versiones anteriores. Los duplicados conservan su folio más
 * antiguo y los siguientes se renumeran con el mismo prefijo.
 */

const { deriveOutputFolio } = require('../../services/pdf/folio');

function splitQuoteNumber(value) {
  const match = String(value || '').match(/^(.*?)(\d+)$/);
  if (!match) return null;

  return {
    prefix: match[1],
    value: parseInt(match[2], 10),
    width: match[2].length,
  };
}

function getDefaultPrefix(db) {
  try {
    const setting = db.prepare("SELECT value FROM settings WHERE key = 'quote_prefix'").get();
    if (setting?.value) return setting.value;
  } catch (error) {
    // The settings table may not exist in a very old database.
  }
  return '3DQ';
}

function pad(value, width) {
  return String(value).padStart(width, '0');
}

function tableExists(db, name) {
  return Boolean(
    db.prepare("SELECT 1 AS hit FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)
  );
}

function refreshStoredDocument(db, quoteId, quoteNumber) {
  if (!tableExists(db, 'quote_documents')) return;

  const row = db.prepare('SELECT id, payload_json FROM quote_documents WHERE quote_id = ?').get(quoteId);
  if (!row) return;

  try {
    const payload = JSON.parse(row.payload_json);
    payload.folio_origen = quoteNumber;
    payload.folio_salida = deriveOutputFolio(quoteNumber, payload.fecha_emision);
    db.prepare('UPDATE quote_documents SET payload_json = ? WHERE id = ?')
      .run(JSON.stringify(payload), row.id);
  } catch (error) {
    console.warn(`No se pudo actualizar el documento de la cotización ${quoteId}: ${error.message}`);
  }
}

exports.up = function(db) {
  const quotes = db.prepare('SELECT id, quote_number FROM quotes ORDER BY id').all();
  const used = new Set(quotes.map((quote) => String(quote.quote_number ?? '')));
  const seen = new Set();
  const counters = new Map();
  const renamed = [];
  const fallbackPrefix = getDefaultPrefix(db);
  const update = db.prepare('UPDATE quotes SET quote_number = ? WHERE id = ?');

  for (const quote of quotes) {
    const current = String(quote.quote_number ?? '');

    if (!seen.has(current)) {
      seen.add(current);
      continue;
    }

    const parsed = splitQuoteNumber(current);
    const prefix = parsed ? parsed.prefix : fallbackPrefix;
    const width = parsed ? parsed.width : 4;

    if (!counters.has(prefix)) {
      let max = 0;
      for (const candidate of used) {
        if (!candidate.startsWith(prefix)) continue;
        const numeric = candidate.slice(prefix.length);
        if (/^\d+$/.test(numeric)) {
          max = Math.max(max, parseInt(numeric, 10));
        }
      }
      counters.set(prefix, max);
    }

    let nextValue = counters.get(prefix);
    let nextNumber;
    do {
      nextValue += 1;
      nextNumber = `${prefix}${pad(nextValue, width)}`;
    } while (used.has(nextNumber));

    counters.set(prefix, nextValue);
    used.add(nextNumber);

    update.run(nextNumber, quote.id);
    renamed.push({ id: quote.id, previous: current, next: nextNumber });
    console.warn(`Folio duplicado ${current} reasignado a ${nextNumber} (cotización ${quote.id})`);
  }

  for (const quote of renamed) {
    refreshStoredDocument(db, quote.id, quote.next);

    // The old export rows point at a folio that now belongs to another quote.
    if (tableExists(db, 'quote_pdf_exports')) {
      db.prepare('DELETE FROM quote_pdf_exports WHERE quote_id = ?').run(quote.id);
    }
    if (tableExists(db, 'quote_image_exports')) {
      db.prepare('DELETE FROM quote_image_exports WHERE quote_id = ?').run(quote.id);
    }
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_quotes_quote_number
      ON quotes(quote_number)
  `);
};

exports.down = function() {
  console.log('La migración 006 no se revierte automáticamente');
};
