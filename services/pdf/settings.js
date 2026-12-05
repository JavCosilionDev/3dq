const DEFAULTS = {
  company_name: 'Impremática',
  currency_symbol: '$',
  tax_rate: '16',
  accent_color: '#0060FA',
  pdf_brand_name: 'Impremática',
  pdf_brand_url: 'imprematica.com',
  pdf_logo_path: 'assets/images/imprematica-logo.png',
  pdf_template_version: 'imprematica-v1',
  pdf_currency_code: 'MXN',
  pdf_language: 'es',
  ui_language: 'en',
  pdf_shipping_note: 'Entrega estimada: 2 días hábiles en promedio.',
  ticket_thanks: 'Gracias por tu compra ♥',
  ticket_warranty: 'Este producto cuenta con 2 semanas de garantía a partir de la fecha de entrega.',
  ticket_care_note: 'Para conservarlo en buen estado evita la exposición prolongada al sol.',
  ticket_closing: 'Esperamos que te guste :)',
  ticket_social_instagram: '@imprematica',
  ticket_social_facebook: '',
  ticket_social_x: '',
  ticket_social_tiktok: '',
  ticket_social_whatsapp: '',
  ticket_social_youtube: '',
  ticket_social_website: 'imprematica.com',
};

function getSettings(db) {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = { ...DEFAULTS };

  for (const row of rows) {
    settings[row.key] = row.value;
  }

  return settings;
}

module.exports = { DEFAULTS, getSettings };
