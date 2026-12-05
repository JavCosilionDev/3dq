const fs = require('fs');
const path = require('path');
const { mergeQuoteFilaments, resolveQuoteDocument } = require('./document');
const { normalizeDocument } = require('./validate');
const { renderImageHtml, renderTicketHtml } = require('./template');
const { renderPng } = require('./renderer');
const { getSettings } = require('./settings');
const { ValidationError } = require('./errors');
const { OUTPUT_FOLIO_PATTERN, resolveOutputFolio } = require('./folio');
const { getStoredDocument, saveDocument, hashPayload } = require('./exporter');
const { documentImages } = require('../images');

const CONFIG_DIR = process.env.CONFIG_DIR || path.join(__dirname, '..', '..', 'config');
const IMAGE_DIR = path.join(CONFIG_DIR, 'pdf', 'images');
const CURRENT_DIR = path.join(IMAGE_DIR, 'current');
const HISTORY_DIR = path.join(IMAGE_DIR, 'history');
const PNG_PATTERN = /^IMP\d{2}-\d{4}[a-z]?(?:-ticket)?\.png$/;
// Bump this when the image or ticket markup changes so cached files are rebuilt.
const IMAGE_TEMPLATE_REVISION = 'imprematica-images-2026-12-05';

function ensureDirectories() {
  fs.mkdirSync(CURRENT_DIR, { recursive: true });
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
}

function timestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function archiveCurrentFile(filename) {
  const currentPath = path.join(CURRENT_DIR, filename);
  if (!fs.existsSync(currentPath)) return;

  const base = path.basename(filename, '.png');
  fs.renameSync(currentPath, path.join(HISTORY_DIR, `${base}-${timestamp()}.png`));
}

function writeAtomic(filePath, contents) {
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, contents);
  fs.renameSync(tempPath, filePath);
}

function prepareQuote(db, quoteId) {
  const settings = getSettings(db);
  const templateVersion = settings.pdf_template_version || 'imprematica-v1';
  const documentLocale = ['en', 'es'].includes(settings.pdf_language) ? settings.pdf_language : 'es';
  // Images are built from the quote definition; the document editor is obsolete.
  const stored = resolveQuoteDocument(db, quoteId, getStoredDocument(db, quoteId));
  const { document, totals } = normalizeDocument({
    ...stored,
    items: mergeQuoteFilaments(db, quoteId, stored.items),
    imagenes: documentImages(db, quoteId),
  });
  document.folio_salida = resolveOutputFolio(db, quoteId, document.folio_salida);

  if (!OUTPUT_FOLIO_PATTERN.test(document.folio_salida)) {
    throw new ValidationError('El folio de salida no es válido', 'folio_salida', 'invalid_folio');
  }

  ensureDirectories();

  return { settings, templateVersion, documentLocale, document, totals };
}

function ticketSignature(settings) {
  return {
    brand_name: settings.pdf_brand_name,
    brand_url: settings.pdf_brand_url,
    thanks: settings.ticket_thanks,
    warranty: settings.ticket_warranty,
    care_note: settings.ticket_care_note,
    closing: settings.ticket_closing,
    instagram: settings.ticket_social_instagram,
    facebook: settings.ticket_social_facebook,
    x: settings.ticket_social_x,
    tiktok: settings.ticket_social_tiktok,
    whatsapp: settings.ticket_social_whatsapp,
    youtube: settings.ticket_social_youtube,
    website: settings.ticket_social_website,
  };
}

function quotePayments(db, quoteId) {
  return db.prepare(`
    SELECT sale_date, amount, payment_method, bank_reference
    FROM sales
    WHERE quote_id = ?
    ORDER BY sale_date ASC, id ASC
  `).all(Number(quoteId));
}

async function exportQuoteImage(db, quoteId, kind) {
  const isTicket = kind === 'ticket';
  const { settings, templateVersion, documentLocale, document, totals } = prepareQuote(db, quoteId);
  const typeSuffix = isTicket ? '-ticket' : '';
  const templateKey = `${templateVersion}-${documentLocale}-${IMAGE_TEMPLATE_REVISION}${typeSuffix}`;
  const filename = `${document.folio_salida}${typeSuffix}.png`;
  const payments = isTicket ? quotePayments(db, quoteId) : [];
  const payloadHash = isTicket
    ? hashPayload({ document, ticket: ticketSignature(settings) }, `${templateKey}-png`)
    : hashPayload(document, `${templateKey}-png`);
  const currentPath = path.join(CURRENT_DIR, filename);
  const latest = db.prepare(`
    SELECT * FROM quote_image_exports
    WHERE quote_id = ? AND filename = ?
    ORDER BY id DESC
    LIMIT 1
  `).get(Number(quoteId), filename);

  if (latest && latest.payload_hash === payloadHash && fs.existsSync(currentPath)) {
    return { filename, folio: document.folio_salida, reused: true, path: currentPath };
  }

  const html = isTicket
    ? renderTicketHtml(document, totals, settings, { payments })
    : renderImageHtml(document, totals, settings);
  const png = await renderPng(html, isTicket ? '.ticket' : '.card');

  archiveCurrentFile(filename);
  writeAtomic(currentPath, png);

  const audit = {
    document,
    totals,
    template_version: templateKey,
    locale: documentLocale,
    payload_hash: payloadHash,
    filename,
    generated_at: new Date().toISOString(),
  };
  writeAtomic(path.join(CURRENT_DIR, `${document.folio_salida}${typeSuffix}.json`), JSON.stringify(audit, null, 2));

  db.prepare(`
    INSERT INTO quote_image_exports (
      quote_id, folio, filename, payload_hash, template_version
    ) VALUES (?, ?, ?, ?, ?)
  `).run(Number(quoteId), document.folio_salida, filename, payloadHash, templateKey);

  // The full quote image keeps the normalized document used by merged quotes.
  if (!isTicket) {
    saveDocument(db, quoteId, document);
  }

  return { filename, folio: document.folio_salida, reused: false, path: currentPath };
}

function exportQuotePng(db, quoteId) {
  return exportQuoteImage(db, quoteId, 'quote');
}

function exportQuoteTicket(db, quoteId) {
  return exportQuoteImage(db, quoteId, 'ticket');
}

function listImageExports(db, quoteId) {
  return db.prepare(`
    SELECT id, quote_id, folio, filename, template_version, payload_hash, created_at
    FROM quote_image_exports
    WHERE quote_id = ?
    ORDER BY id DESC
  `).all(quoteId);
}

function resolveImageExportFile(filename) {
  const base = path.basename(filename);
  if (base !== filename || !PNG_PATTERN.test(base)) {
    throw new ValidationError('Nombre de archivo no válido', 'filename', 'invalid_filename');
  }

  const filePath = path.join(CURRENT_DIR, base);
  if (!fs.existsSync(filePath)) {
    throw new ValidationError('Archivo no encontrado', 'filename', 'not_found');
  }

  return filePath;
}

module.exports = {
  exportQuotePng,
  exportQuoteTicket,
  listImageExports,
  resolveImageExportFile,
};
