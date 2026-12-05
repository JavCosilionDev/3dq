const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { normalizeDocument } = require('../services/pdf/validate');
const { renderTicketHtml } = require('../services/pdf/template');

const LOGO_PATH = path.join(__dirname, '..', 'assets', 'images', 'imprematica-logo.png');

function buildDocument(overrides = {}) {
  return {
    folio_origen: 'COT-3D-2026-0034',
    fecha_emision: '2026-06-17',
    cliente: 'Giovanni',
    modelo_base: 'Litofanías',
    cantidad: 2,
    iva_pct: 16,
    modo_descuento: 'sin_descuento',
    precios_incluyen_iva: false,
    subtotal_lista: 1000,
    total_objetivo: 1160,
    duracion_minutos: 90,
    items: [
      { tipo: 'filamento', material: 'PLA', gramos: 120, color: 'Negro', color_hex: '#000000', purge_grams: 5 },
      { tipo: 'hardware', texto: 'Base de madera' },
      { tipo: 'mano_obra', texto: 'Preparación' },
    ],
    imagenes: [],
    mostrar_precios_por_item: false,
    notas: ['Entregar en bolsa protectora'],
    ...overrides,
  };
}

function settings(overrides = {}) {
  return {
    pdf_language: 'es',
    currency_symbol: '$',
    pdf_brand_name: 'Impremática',
    pdf_brand_url: 'imprematica.com',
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
    ...overrides,
  };
}

function render(overrides = {}, payments = [], settingsOverrides = {}) {
  const { document, totals } = normalizeDocument(buildDocument(overrides));
  return {
    document,
    html: renderTicketHtml(document, totals, settings(settingsOverrides), { payments }),
  };
}

test('el ticket no incluye imágenes ni la galería de la cotización', () => {
  const { html } = render({
    imagenes: [
      { filename: 'frente.png', archivo: LOGO_PATH, mime_type: 'image/png', primaria: true },
    ],
  });

  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /class="hero/);
  assert.doesNotMatch(html, /product-photo/);
});

test('incluye los mensajes editables del pie del ticket', () => {
  const { html } = render();

  assert.match(html, /Gracias por tu compra ♥/);
  assert.match(html, /Este producto cuenta con 2 semanas de garantía a partir de la fecha de entrega\./);
  assert.match(html, /Para conservarlo en buen estado evita la exposición prolongada al sol\./);
  assert.match(html, /Esperamos que te guste :\)/);
});

test('muestra folio, cliente, concepto y total', () => {
  const { document, html } = render();

  assert.match(html, new RegExp(document.folio_salida));
  assert.match(html, /Giovanni/);
  assert.match(html, />PLA</);
  assert.match(html, /120\.00g/);
  assert.match(html, /Base de madera/);
  assert.match(html, /\$1160/);
  assert.match(html, /class="ticket"/);
});

test('suma el material por tipo y no lista colores individuales', () => {
  const { html } = render({
    items: [
      { tipo: 'filamento', material: 'PLA', gramos: 10, color: 'Negro', color_hex: '#000000', purge_grams: 0 },
      { tipo: 'filamento', material: 'PLA', gramos: 5, color: 'Rojo', color_hex: '#ff0000', purge_grams: 0 },
      { tipo: 'filamento', material: 'PETG', gramos: 7, color: 'Azul', color_hex: '#0000ff', purge_grams: 0 },
      { tipo: 'hardware', texto: 'Base de madera' },
    ],
  });

  assert.match(html, />PLA</);
  assert.match(html, />PETG</);
  assert.match(html, /15\.00g/);
  assert.match(html, /7\.00g/);
  assert.doesNotMatch(html, /Negro/);
  assert.doesNotMatch(html, /Rojo/);
  assert.doesNotMatch(html, /Azul/);
});

test('usa Descripción y omite entrega y notas', () => {
  const { html } = render({
    descripcion: 'Figura personalizada',
    envio: {
      monto: 0,
      lleva_iva: false,
      nota_entrega: 'Llamar antes de entregar',
      direccion: 'Av. Reforma',
      numero_ext: '123',
      codigo_postal: '06600',
      ciudad: 'Ciudad de México',
    },
  });

  assert.match(html, /<div class="section-title">Descripción<\/div>/);
  assert.doesNotMatch(html, /Descripción del trabajo/);
  assert.doesNotMatch(html, /Av\. Reforma/);
  assert.doesNotMatch(html, /Llamar antes de entregar/);
  assert.doesNotMatch(html, /Entregar en bolsa protectora/);
});

test('incluye las redes configuradas con su icono y omite las vacías', () => {
  const { html } = render({}, [], {
    ticket_social_x: '@imprematica',
    ticket_social_tiktok: '@imprematica',
  });

  assert.match(html, /@imprematica/);
  assert.match(html, /imprematica\.com/);
  assert.equal((html.match(/class="social-icon"/g) || []).length, 4);
  assert.doesNotMatch(html, /Facebook/);
  assert.doesNotMatch(html, /YouTube/);
});

test('resume los pagos registrados y el saldo pendiente', () => {
  const payments = [
    { sale_date: '2026-06-17', amount: 500, payment_method: 'Transferencia', bank_reference: 'REF-1' },
  ];
  const { html } = render({}, payments);

  assert.match(html, /Pagos registrados/);
  assert.match(html, /Transferencia/);
  assert.match(html, /\$500\.00/);
  assert.match(html, /Pagado/);
  assert.match(html, /Saldo pendiente/);
  assert.match(html, /\$660\.00/);
});

test('usa un ancho compacto y alargado para el ticket', () => {
  const { html } = render();

  assert.match(html, /\.ticket \{\s*width: 460px;/);
});
