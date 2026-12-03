const { ValidationError } = require('./errors');

const OUTPUT_FOLIO_PATTERN = /^IMP\d{2}-\d{4}[a-z]?$/;

function deriveOutputFolio(origin, issueDate = null) {
  const fullMatch = String(origin || '').match(/(\d{4})-(\d{4})$/);
  if (fullMatch) {
    return `IMP${fullMatch[1].slice(-2)}-${fullMatch[2]}`;
  }

  const sequenceMatch = String(origin || '').match(/(\d{4})$/);
  if (sequenceMatch) {
    const year = String(issueDate || new Date().toISOString()).slice(0, 4);
    return `IMP${year.slice(-2)}-${sequenceMatch[1]}`;
  }

  throw new ValidationError(
    'El folio de origen debe terminar en un consecutivo de 4 dígitos',
    'folio_origen',
    'invalid_folio'
  );
}

function validateOutputFolio(folio) {
  if (!OUTPUT_FOLIO_PATTERN.test(String(folio || ''))) {
    throw new ValidationError(
      'El folio de salida debe tener el formato IMP26-0000',
      'folio_salida',
      'invalid_folio'
    );
  }

  return folio;
}

function isFolioUsedByOtherQuote(db, quoteId, folio) {
  const pdf = db.prepare(`
    SELECT 1 AS hit FROM quote_pdf_exports
    WHERE folio_salida = ? AND quote_id != ?
    LIMIT 1
  `).get(folio, Number(quoteId));

  if (pdf) return true;

  const image = db.prepare(`
    SELECT 1 AS hit FROM quote_image_exports
    WHERE folio = ? AND quote_id != ?
    LIMIT 1
  `).get(folio, Number(quoteId));

  return Boolean(image);
}

// Two quote numbers can map to the same output folio (same last four digits).
// The optional trailing letter in the pattern keeps both documents apart.
function resolveOutputFolio(db, quoteId, desired) {
  const candidate = validateOutputFolio(desired);
  if (!isFolioUsedByOtherQuote(db, quoteId, candidate)) {
    return candidate;
  }

  const base = candidate.replace(/[a-z]$/, '');
  for (let code = 97; code <= 122; code += 1) {
    const next = `${base}${String.fromCharCode(code)}`;
    if (!isFolioUsedByOtherQuote(db, quoteId, next)) {
      return next;
    }
  }

  throw new ValidationError(
    'No hay un folio de salida disponible para esta cotización',
    'folio_salida',
    'folio_collision'
  );
}

module.exports = {
  deriveOutputFolio,
  validateOutputFolio,
  resolveOutputFolio,
  OUTPUT_FOLIO_PATTERN,
};
