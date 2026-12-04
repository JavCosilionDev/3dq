const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { ValidationError } = require('./pdf/errors');

const CONFIG_DIR = process.env.CONFIG_DIR || path.join(__dirname, '..', 'config');
const UPLOAD_DIR = path.join(CONFIG_DIR, 'uploads', 'quotes');
const MAX_BYTES = 12 * 1024 * 1024;
const MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const IMAGE_SIGNATURES = [
  {
    mime: 'image/png',
    matches: (buffer) => buffer.length >= 8
      && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
      && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a,
  },
  {
    mime: 'image/jpeg',
    matches: (buffer) => buffer.length >= 3
      && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  {
    mime: 'image/webp',
    matches: (buffer) => buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP',
  },
];

// Trust the bytes, not the Content-Type declared by the client.
function detectMimeType(buffer) {
  const signature = IMAGE_SIGNATURES.find((candidate) => candidate.matches(buffer));
  return signature ? signature.mime : null;
}

function quoteUploadDir(quoteId) {
  return path.join(UPLOAD_DIR, String(quoteId));
}

function imageUrl(row) {
  return `/api/quotes/${row.quote_id}/images/${row.id}/file?v=${row.sha256.slice(0, 10)}`;
}

function mapImage(row) {
  return {
    ...row,
    is_primary: Boolean(row.is_primary),
    url: imageUrl(row),
  };
}

function listQuoteImages(db, quoteId) {
  return db.prepare(`
    SELECT *
    FROM quote_images
    WHERE quote_id = ?
    ORDER BY is_primary DESC, sort_order ASC, id ASC
  `).all(quoteId).map(mapImage);
}

function documentImages(db, quoteId) {
  return listQuoteImages(db, quoteId).map((image) => ({
    id: image.id,
    filename: image.filename,
    archivo: image.stored_path,
    mime_type: image.mime_type,
    sha256: image.sha256,
    alt: image.alt || null,
    primaria: image.is_primary,
  }));
}

function normalizeMimeType(value) {
  const mimeType = String(value || '').toLowerCase();
  if (!MIME_EXTENSIONS[mimeType]) {
    throw new ValidationError('El formato de imagen no es válido', 'mime_type', 'invalid_mime');
  }
  return mimeType;
}

function decodePayload(data) {
  const raw = String(data || '');
  const base64 = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
  const buffer = Buffer.from(base64, 'base64');

  if (buffer.length === 0) {
    throw new ValidationError('La imagen está vacía', 'data', 'empty_file');
  }
  if (buffer.length > MAX_BYTES) {
    throw new ValidationError('La imagen supera 12 MB', 'data', 'file_too_large');
  }

  return buffer;
}

function ensureQuote(db, quoteId) {
  const quote = db.prepare('SELECT id FROM quotes WHERE id = ?').get(quoteId);
  if (!quote) {
    throw new ValidationError('Cotización no encontrada', 'quote_id', 'not_found');
  }
  return quote;
}

function saveQuoteImage(db, quoteId, input) {
  ensureQuote(db, quoteId);

  const mimeType = normalizeMimeType(input.mime_type);
  const buffer = decodePayload(input.data);
  const detectedMimeType = detectMimeType(buffer);

  if (detectedMimeType !== mimeType) {
    throw new ValidationError(
      'El contenido de la imagen no coincide con el formato declarado',
      'data',
      'mime_mismatch'
    );
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const extension = MIME_EXTENSIONS[mimeType];
  const directory = quoteUploadDir(quoteId);
  fs.mkdirSync(directory, { recursive: true });

  const filename = `${crypto.randomUUID()}.${extension}`;
  const storedPath = path.join('uploads', 'quotes', String(quoteId), filename);
  const absolutePath = path.join(CONFIG_DIR, storedPath);
  const tempPath = `${absolutePath}.tmp`;
  fs.writeFileSync(tempPath, buffer);
  fs.renameSync(tempPath, absolutePath);

  const existing = db.prepare('SELECT COUNT(*) AS count FROM quote_images WHERE quote_id = ?').get(quoteId);
  const isPrimary = existing.count === 0 || Boolean(input.is_primary);
  const sortOrder = Number(input.sort_order) || existing.count;

  const result = db.transaction(() => {
    const inserted = db.prepare(`
      INSERT INTO quote_images (
        quote_id, filename, stored_path, mime_type, sha256, alt, is_primary, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      quoteId,
      String(input.filename || filename).slice(0, 200),
      storedPath,
      mimeType,
      sha256,
      input.alt ? String(input.alt).slice(0, 300) : null,
      isPrimary ? 1 : 0,
      sortOrder
    );

    return db.prepare('SELECT * FROM quote_images WHERE id = ?').get(inserted.lastInsertRowid);
  })();

  return mapImage(result);
}

function updateQuoteImage(db, quoteId, imageId, input) {
  const image = db.prepare('SELECT * FROM quote_images WHERE id = ? AND quote_id = ?').get(imageId, quoteId);
  if (!image) {
    throw new ValidationError('Imagen no encontrada', 'image_id', 'not_found');
  }

  db.transaction(() => {
    if (input.is_primary !== undefined) {
      db.prepare('UPDATE quote_images SET is_primary = ? WHERE id = ? AND quote_id = ?').run(
        input.is_primary ? 1 : 0,
        imageId,
        quoteId
      );
    }

    if (input.alt !== undefined) {
      db.prepare('UPDATE quote_images SET alt = ? WHERE id = ?').run(
        input.alt ? String(input.alt).slice(0, 300) : null,
        imageId
      );
    }
  })();

  return mapImage(db.prepare('SELECT * FROM quote_images WHERE id = ?').get(imageId));
}

function removeFile(storedPath) {
  if (!storedPath) return;
  const absolutePath = path.join(CONFIG_DIR, storedPath);
  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }
}

function deleteQuoteImage(db, quoteId, imageId) {
  const image = db.prepare('SELECT * FROM quote_images WHERE id = ? AND quote_id = ?').get(imageId, quoteId);
  if (!image) {
    throw new ValidationError('Imagen no encontrada', 'image_id', 'not_found');
  }

  db.prepare('DELETE FROM quote_images WHERE id = ?').run(imageId);

  // Keep at least one primary image when the last one is removed.
  const primaries = db.prepare(`
    SELECT COUNT(*) AS count FROM quote_images
    WHERE quote_id = ? AND is_primary = 1
  `).get(quoteId);

  if (primaries.count === 0) {
    const next = db.prepare(`
      SELECT id FROM quote_images
      WHERE quote_id = ?
      ORDER BY sort_order ASC, id ASC
      LIMIT 1
    `).get(quoteId);

    if (next) {
      db.prepare('UPDATE quote_images SET is_primary = 1 WHERE id = ?').run(next.id);
    }
  }

  removeFile(image.stored_path);
  return { success: true };
}

function resolveImageFile(db, quoteId, imageId) {
  const image = db.prepare('SELECT * FROM quote_images WHERE id = ? AND quote_id = ?').get(imageId, quoteId);
  if (!image) {
    throw new ValidationError('Imagen no encontrada', 'image_id', 'not_found');
  }

  const absolutePath = path.join(CONFIG_DIR, image.stored_path);
  if (!fs.existsSync(absolutePath)) {
    throw new ValidationError('Archivo de imagen no encontrado', 'image_id', 'file_not_found');
  }

  return { image, absolutePath };
}

function removeImageFiles(storedPaths) {
  for (const storedPath of storedPaths) {
    try {
      removeFile(storedPath);
    } catch (error) {
      console.warn(`No se pudo eliminar la imagen ${storedPath}: ${error.message}`);
    }
  }
}

function copyQuoteImages(db, sourceQuoteId, targetQuoteId) {
  const images = db.prepare('SELECT * FROM quote_images WHERE quote_id = ? ORDER BY sort_order ASC, id ASC').all(sourceQuoteId);
  if (images.length === 0) return;

  const directory = quoteUploadDir(targetQuoteId);
  fs.mkdirSync(directory, { recursive: true });

  const insert = db.prepare(`
    INSERT INTO quote_images (
      quote_id, filename, stored_path, mime_type, sha256, alt, is_primary, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  images.forEach((image) => {
    const sourcePath = path.join(CONFIG_DIR, image.stored_path);
    if (!fs.existsSync(sourcePath)) return;

    const extension = path.extname(image.stored_path) || '.png';
    const filename = `${crypto.randomUUID()}${extension}`;
    const storedPath = path.join('uploads', 'quotes', String(targetQuoteId), filename);
    fs.copyFileSync(sourcePath, path.join(CONFIG_DIR, storedPath));

    insert.run(
      targetQuoteId,
      image.filename,
      storedPath,
      image.mime_type,
      image.sha256,
      image.alt,
      image.is_primary ? 1 : 0,
      image.sort_order
    );
  });
}

module.exports = {
  CONFIG_DIR,
  UPLOAD_DIR,
  detectMimeType,
  listQuoteImages,
  documentImages,
  saveQuoteImage,
  updateQuoteImage,
  deleteQuoteImage,
  removeImageFiles,
  copyQuoteImages,
  resolveImageFile,
};
