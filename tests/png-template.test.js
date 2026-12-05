const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { normalizeDocument } = require('../services/pdf/validate');
const { renderImageHtml } = require('../services/pdf/template');
const { formatDate } = require('../services/pdf/dates');

const LOGO_PATH = path.join(__dirname, '..', 'assets', 'images', 'imprematica-logo.png');

function buildDocument(images) {
  return {
    folio_origen: 'COT-3D-2026-0034',
    fecha_emision: '2026-06-17',
    cliente: 'General',
    modelo_base: 'Litofanías',
    cantidad: 1,
    iva_pct: 16,
    modo_descuento: 'sin_descuento',
    precios_incluyen_iva: true,
    subtotal_lista: 1000,
    total_objetivo: 1000,
    duracion_minutos: 0,
    items: [
      { tipo: 'producto', texto: 'Producto de prueba', precio: 1000, cantidad: 1, detalle: [] },
    ],
    imagenes: images,
    mostrar_precios_por_item: true,
    notas: [],
  };
}

function settings() {
  return {
    pdf_language: 'es',
    currency_symbol: '$',
    pdf_brand_name: 'Impremática',
    pdf_brand_url: 'imprematica.com',
    pdf_logo_path: 'assets/images/imprematica-logo.png',
  };
}

function renderWithPrimaries() {
  const { document, totals } = normalizeDocument(buildDocument([
    { filename: 'frente.png', archivo: LOGO_PATH, mime_type: 'image/png', primaria: true },
    { filename: 'lado.png', archivo: LOGO_PATH, mime_type: 'image/png', primaria: true },
  ]));

  return { document, html: renderImageHtml(document, totals, settings()) };
}

test('conserva varias imágenes principales en el documento', () => {
  const { document } = renderWithPrimaries();
  assert.equal(document.imagenes.filter((image) => image.primaria).length, 2);
});

test('acomoda las imágenes principales en la imagen PNG', () => {
  const { html } = renderWithPrimaries();
  assert.match(html, /class="hero hero-2"/);
  assert.equal((html.match(/class="hero-item"/g) || []).length, 2);
  assert.match(html, /\.hero-item[^}]*border-radius: 16px/);
});

test('usa el naranja del logo en los textos destacados', () => {
  const { html } = renderWithPrimaries();
  assert.match(html, /\.brand-name[^}]*#FF6A00/);
  assert.match(html, /\.section-title[^}]*#FF6A00/);
  assert.match(html, /\.total-final[^}]*#FF6A00/);
});

test('omite el footer y la fecha superior de la imagen PNG', () => {
  const { document, html } = renderWithPrimaries();
  assert.doesNotMatch(html, /card-foot/);
  assert.doesNotMatch(html, /class="date"/);
  assert.equal(html.split(formatDate(document.fecha_emision)).length - 1, 1);
});

test('incluye descripción, notas y datos de envío en la imagen PNG', () => {
  const base = buildDocument([
    { filename: 'frente.png', archivo: LOGO_PATH, mime_type: 'image/png', primaria: true },
  ]);
  const { document, totals } = normalizeDocument({
    ...base,
    descripcion: 'Figura personalizada en dos colores',
    notas: ['Pago del 50% como anticipo', 'Entrega en dos semanas'],
    envio: {
      monto: 0,
      lleva_iva: false,
      nota_entrega: 'Llamar antes de entregar',
      direccion: 'Av. Reforma',
      numero_ext: '123',
      numero_int: '4B',
      codigo_postal: '06600',
      ciudad: 'Ciudad de México',
      estado: 'CDMX',
    },
  });
  const html = renderImageHtml(document, totals, settings());

  assert.match(html, /<div class="section-title">Conceptos<\/div>/);
  assert.match(html, /<div class="section-title">Descripción<\/div>/);
  assert.doesNotMatch(html, /Descripción del trabajo/);
  assert.match(html, /Figura personalizada en dos colores/);
  assert.match(html, /Pago del 50% como anticipo/);
  assert.match(html, /Entrega en dos semanas/);
  assert.match(html, /Delivery|Entrega/);
  assert.match(html, /Av\. Reforma/);
  assert.match(html, /Llamar antes de entregar/);
  assert.match(html, /class="shipping-grid"/);
});
