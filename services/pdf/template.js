const fs = require('fs');
const path = require('path');
const { getLabels } = require('./labels');
const { formatDate } = require('./dates');
const { formatDuration } = require('./duration');
const { formatMoney, formatGrams } = require('./money');
const { socialLinks } = require('./social');

const ROOT = path.join(__dirname, '..', '..');
const CONFIG_DIR = process.env.CONFIG_DIR || path.join(ROOT, 'config');
const assetCache = new Map();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? value : '#95BCFC';
}

function resolveConfigPath(value) {
  if (!value) return null;
  return path.isAbsolute(value) ? value : path.join(CONFIG_DIR, value);
}

function primaryImages(document) {
  const images = Array.isArray(document.imagenes) ? document.imagenes : [];
  const primaries = images.filter((image) => image.primaria);
  return primaries.length > 0 ? primaries : images.slice(0, 1);
}

function primaryImage(document) {
  return primaryImages(document)[0] || null;
}

function imageSource(image) {
  if (!image) return null;
  return dataUri(resolveConfigPath(image.archivo), image.mime_type || 'image/png');
}

function readAsset(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return null;
  }
  if (!assetCache.has(filePath)) {
    assetCache.set(filePath, fs.readFileSync(filePath));
  }
  return assetCache.get(filePath);
}

function dataUri(filePath, mimeType) {
  const contents = readAsset(filePath);
  return contents ? `data:${mimeType};base64,${contents.toString('base64')}` : null;
}

function resolveAssetPath(value) {
  if (!value) return null;
  return path.isAbsolute(value) ? value : path.join(ROOT, value);
}

function renderProductRows(products, currencySymbol, decimals) {
  return products.map((product) => {
    const detail = product.detalle.length > 0
      ? [product.texto, ...product.detalle]
      : [product.texto];

    return `
      <tr>
        <td class="description-cell" data-fit>
          ${detail.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
        </td>
        <td class="price-cell">${formatMoney(Math.round(product.precio * 100), currencySymbol, decimals)}</td>
      </tr>
    `;
  }).join('');
}

function renderConceptRows(document, items, labels) {
  const rows = [];

  if (document.duracion_minutos > 0) {
    rows.push(`<tr><td class="description-cell" data-fit>${labels.duration}: ${formatDuration(document.duracion_minutos)}</td></tr>`);
  }

  for (const item of items) {
    if (item.tipo === 'filamento') {
      const colorLabel = item.color ? ` · ${escapeHtml(item.color)}` : '';
      const dot = item.color_hex
        ? `<span class="color-dot" style="background:${safeColor(item.color_hex)}"></span>`
        : '';
      const purge = item.purge_grams > 0
        ? ` <span class="purge">· ${labels.purge} ${formatGrams(item.purge_grams)}</span>`
        : '';

      rows.push(`<tr><td class="description-cell" data-fit><div class="concept">${dot}<span>${escapeHtml(item.material)}${colorLabel}: ${formatGrams(item.gramos)}</span>${purge}</div></td></tr>`);
    } else if (item.tipo === 'descripcion' || item.tipo === 'hardware' || item.tipo === 'mano_obra') {
      rows.push(`<tr><td class="description-cell" data-fit>${escapeHtml(item.texto)}</td></tr>`);
    }
  }

  return rows.join('');
}

function renderTotals(totalData, document, currencySymbol, decimals, labels) {
  const rows = [];
  const discountLabel = totalData.discountPercent > 0
    ? `${labels.discount} (${totalData.discountPercent}%)`
    : labels.discount;
  const subtotalLabel = totalData.includesTax ? labels.subtotalWithTax : labels.subtotal;

  rows.push([subtotalLabel, formatMoney(totalData.subtotal, currencySymbol, decimals)]);

  if (totalData.showDiscount) {
    rows.push([discountLabel, `-${formatMoney(totalData.discount, currencySymbol, decimals)}`]);
  }
  if (totalData.showNet) {
    rows.push([labels.subtotalAfterDiscount, formatMoney(totalData.net, currencySymbol, decimals)]);
  }
  if (totalData.showTax) {
    rows.push([`${labels.tax} (${totalData.taxPercent}%)`, formatMoney(totalData.tax, currencySymbol, decimals)]);
  }
  if (totalData.showShipping) {
    rows.push([labels.shipping, formatMoney(totalData.shipping, currencySymbol, decimals)]);
  }

  const body = rows.map(([label, value]) => `
    <div class="total-row">
      <span class="total-label">${escapeHtml(label)}:</span>
      <span class="total-value">${escapeHtml(value)}</span>
    </div>
  `).join('');

  return `
    <div class="totals">
      ${body}
      <div class="total-row total-final">
        <span class="total-label">${labels.total}:</span>
        <span class="total-value">${formatMoney(totalData.total, currencySymbol, decimals)}</span>
      </div>
    </div>
  `;
}

function renderHtml(document, totalData, settings) {
  const labels = getLabels(settings.pdf_language);
  const brandName = settings.pdf_brand_name || settings.company_name || labels.brand;
  const brandUrl = settings.pdf_brand_url || 'imprematica.com';
  const currencySymbol = settings.currency_symbol || '$';
  const decimals = document.precios_incluyen_iva ? 2 : 0;
  const logoPath = resolveAssetPath(settings.pdf_logo_path || 'assets/images/imprematica-logo.png');
  const logo = dataUri(logoPath, 'image/png');
  const regularFont = dataUri(path.join(ROOT, 'assets/fonts/LiberationSans-Regular.ttf'), 'font/ttf');
  const boldFont = dataUri(path.join(ROOT, 'assets/fonts/LiberationSans-Bold.ttf'), 'font/ttf');
  const visibleItems = document.items.filter((item) => item.visible !== false);
  const products = visibleItems.filter((item) => item.tipo === 'producto');
  const hasProducts = products.length > 0;
  const baseModel = document.modelo_base.toLowerCase();
  const model = document.regalo && !baseModel.includes('regalo') && !baseModel.includes('gift')
    ? `${document.modelo_base} + ${labels.gift}`
    : document.modelo_base;
  const tableHeader = hasProducts
    ? `<thead><tr><th>${labels.description}</th><th class="price-cell">${labels.price}</th></tr></thead>`
    : `<thead><tr><th>${labels.description}</th></tr></thead>`;
  const tableBody = hasProducts
    ? renderProductRows(products, currencySymbol, decimals)
    : renderConceptRows(document, visibleItems, labels);
  const shippingNote = document.envio?.monto > 0
    ? (document.envio.nota_entrega || settings.pdf_shipping_note || labels.shippingNote)
    : null;
  const notes = document.notas.length > 0
    ? `<div class="notes">${document.notas.map((note) => `<div>${escapeHtml(note)}</div>`).join('')}</div>`
    : '';
  const photo = imageSource(primaryImage(document));
  const productPhoto = photo
    ? `<div class="product-photo"><img src="${photo}" alt="${escapeHtml(primaryImage(document).alt || document.modelo_base)}"></div>`
    : '';

  return `<!DOCTYPE html>
<html lang="${settings.pdf_language === 'en' ? 'en' : 'es-MX'}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(brandName)} - ${escapeHtml(document.folio_salida)}</title>
  <style>
    @font-face {
      font-family: 'Liberation Sans';
      src: url('${regularFont}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Liberation Sans';
      src: url('${boldFont}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    @page {
      size: 612pt 792pt;
      margin: 43.5pt 43.2pt 43.5pt 43.5pt;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #333333;
      font-family: 'Liberation Sans', Arial, sans-serif;
      font-size: 11pt;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page { width: 100%; }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      min-height: 45pt;
    }
    .logo { width: 45pt; height: 45pt; object-fit: contain; }
    .site { font-weight: 700; font-size: 11pt; padding-top: 10pt; }
    .brand {
      margin: 18pt 0 0 0;
      font-size: 24pt;
      line-height: 1.1;
      font-weight: 700;
      color: #333333;
    }
    .print-number {
      margin-top: 2pt;
      font-size: 16pt;
      line-height: 1.15;
      font-weight: 700;
    }
    .rule { height: 1.5pt; background: #0060FA; margin: 14pt 0; }
    .meta {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: 20pt;
      row-gap: 4pt;
      font-size: 11pt;
    }
    .meta .right { text-align: right; }
    .meta b { font-weight: 700; }
    .model { overflow-wrap: anywhere; word-break: break-word; }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 4pt;
    }
    thead { display: table-header-group; }
    th {
      background: #DAE7FE;
      border: 1px solid #95BCFC;
      color: #333333;
      font-size: 14pt;
      font-weight: 700;
      text-align: left;
      padding: 6pt 8pt;
    }
    td {
      border: 1px solid #AFCCFD;
      color: #333333;
      font-size: 11pt;
      padding: 6pt 8pt;
      min-height: 25.5pt;
      vertical-align: top;
    }
    tr { break-inside: avoid; page-break-inside: avoid; }
    .description-cell { overflow-wrap: anywhere; word-break: break-word; }
    .concept { display: flex; align-items: center; flex-wrap: wrap; gap: 5pt; }
    .color-dot {
      display: inline-block;
      width: 8pt;
      height: 8pt;
      border-radius: 50%;
      border: 0.75pt solid #95BCFC;
      flex: 0 0 auto;
    }
    .purge { color: #666666; font-size: 9.5pt; }
    .product-photo {
      margin: 10pt 0 4pt 0;
      text-align: center;
    }
    .product-photo img {
      max-width: 150pt;
      max-height: 150pt;
      object-fit: contain;
      border: 1px solid #DAE7FE;
      border-radius: 4pt;
      padding: 4pt;
    }
    .price-cell {
      width: 22%;
      text-align: right;
      font-weight: 700;
      white-space: nowrap;
    }
    .totals {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      margin-top: 14pt;
      font-size: 12pt;
      line-height: 1.55;
    }
    .total-row { display: flex; justify-content: flex-end; gap: 8pt; }
    .total-label { text-align: right; }
    .total-value { min-width: 70pt; text-align: right; }
    .total-final { margin-top: 2pt; font-size: 14pt; font-weight: 700; }
    .notes {
      margin-top: 12pt;
      font-size: 10pt;
      line-height: 1.5;
      color: #333333;
    }
    .shipping-note {
      margin-top: 10pt;
      font-size: 10.5pt;
      text-align: left;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="top">
      ${logo ? `<img class="logo" src="${logo}" alt="${escapeHtml(brandName)}">` : ''}
      <div class="site">${escapeHtml(brandUrl)}</div>
    </div>
    <h1 class="brand">${escapeHtml(brandName)}</h1>
    <div class="print-number">${labels.printNumber}: ${escapeHtml(document.folio_salida)}</div>
    <div class="rule"></div>
    <div class="meta">
      <div>${labels.client}: <b>${escapeHtml(document.cliente)}</b></div>
      <div class="right">${labels.date}: <b>${formatDate(document.fecha_emision)}</b></div>
      <div class="model" data-fit>${labels.model}: <b>${escapeHtml(model)}</b></div>
      <div class="right">${labels.quantity}: <b>${document.cantidad}</b></div>
    </div>
    <div class="rule"></div>
    ${productPhoto}
    <table>
      ${tableHeader}
      <tbody>${tableBody}</tbody>
    </table>
    ${renderTotals(totalData, document, currencySymbol, decimals, labels)}
    ${shippingNote ? `<div class="shipping-note"><b>${escapeHtml(shippingNote.split(':')[0])}:</b>${escapeHtml(shippingNote.includes(':') ? shippingNote.slice(shippingNote.indexOf(':') + 1) : '')}</div>` : ''}
    ${notes}
  </div>
</body>
</html>`;
}

function renderImageHtml(document, totalData, settings) {
  const labels = getLabels(settings.pdf_language);
  const brandName = settings.pdf_brand_name || settings.company_name || labels.brand;
  const brandUrl = settings.pdf_brand_url || 'imprematica.com';
  const currencySymbol = settings.currency_symbol || '$';
  const decimals = document.precios_incluyen_iva ? 2 : 0;
  const logoPath = resolveAssetPath(settings.pdf_logo_path || 'assets/images/imprematica-logo.png');
  const logo = dataUri(logoPath, 'image/png');
  const regularFont = dataUri(path.join(ROOT, 'assets/fonts/LiberationSans-Regular.ttf'), 'font/ttf');
  const boldFont = dataUri(path.join(ROOT, 'assets/fonts/LiberationSans-Bold.ttf'), 'font/ttf');
  const visibleItems = document.items.filter((item) => item.visible !== false);
  const primary = primaryImages(document);
  const heroPhotos = primary
    .map((image) => ({ src: imageSource(image), alt: image.alt || document.modelo_base }))
    .filter((image) => image.src);
  const heroClass = heroPhotos.length > 4 ? 'hero hero-many' : `hero hero-${heroPhotos.length}`;
  const photo = heroPhotos.length > 0
    ? `<div class="${heroClass}">${heroPhotos.map((image) => `
        <div class="hero-item"><img src="${image.src}" alt="${escapeHtml(image.alt)}"></div>
      `).join('')}</div>`
    : '';
  const baseModel = document.modelo_base.toLowerCase();
  const model = document.regalo && !baseModel.includes('regalo') && !baseModel.includes('gift')
    ? `${document.modelo_base} + ${labels.gift}`
    : document.modelo_base;

  const conceptRows = visibleItems.map((item) => {
    if (item.tipo === 'filamento') {
      const dot = `<span class="dot" style="background:${safeColor(item.color_hex)}"></span>`;
      const name = [item.material, item.color].filter(Boolean).join(' · ');
      const purge = item.purge_grams > 0
        ? `<span class="muted">${labels.purge} ${formatGrams(item.purge_grams)}</span>`
        : '';
      return `
        <div class="line">
          ${dot}
          <span class="line-name">${escapeHtml(name)}</span>
          <span class="line-value">${formatGrams(item.gramos)}</span>
          ${purge}
        </div>
      `;
    }

    if (item.tipo === 'producto') {
      return `
        <div class="line">
          <span class="line-name">${escapeHtml(item.texto)}</span>
          ${document.mostrar_precios_por_item
            ? `<span class="line-value">${formatMoney(Math.round(item.precio * 100), currencySymbol, decimals)}</span>`
            : ''}
        </div>
      `;
    }

    return `
      <div class="line">
        <span class="line-name">${escapeHtml(item.texto)}</span>
      </div>
    `;
  }).join('');

  const descriptionBlock = document.descripcion
    ? `
      <div class="text-block">
        <div class="section-title">${labels.description}</div>
        <p>${escapeHtml(document.descripcion)}</p>
      </div>
    `
    : '';

  const notesBlock = document.notas.length > 0
    ? `
      <div class="text-block">
        <div class="section-title">${labels.notes}</div>
        ${document.notas.map((note) => `<p>${escapeHtml(note)}</p>`).join('')}
      </div>
    `
    : '';

  const shipping = document.envio || {};
  const shippingFields = [
    [labels.address, shipping.direccion],
    [labels.addressExt, shipping.numero_ext],
    [labels.addressInt, shipping.numero_int],
    [labels.postalCode, shipping.codigo_postal],
    [labels.city, shipping.ciudad],
    [labels.state, shipping.estado],
  ].filter(([, value]) => value);

  const shippingBlock = shippingFields.length > 0 || shipping.nota_entrega
    ? `
      <div class="shipping">
        <div class="section-title">${labels.delivery}</div>
        ${shippingFields.length > 0
          ? `<div class="shipping-grid">${shippingFields.map(([label, value]) => `
              <div><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>
            `).join('')}</div>`
          : ''}
        ${shipping.nota_entrega
          ? `<p class="delivery-note"><b>${labels.deliveryNotes}:</b> ${escapeHtml(shipping.nota_entrega)}</p>`
          : ''}
      </div>
    `
    : '';

  const discountLabel = totalData.discountPercent > 0
    ? `${labels.discount} (${totalData.discountPercent}%)`
    : labels.discount;
  const subtotalLabel = totalData.includesTax ? labels.subtotalWithTax : labels.subtotal;

  const totalRows = [
    [subtotalLabel, formatMoney(totalData.subtotal, currencySymbol, decimals)],
    ...(totalData.showDiscount ? [[discountLabel, `-${formatMoney(totalData.discount, currencySymbol, decimals)}`]] : []),
    ...(totalData.showNet ? [[labels.subtotalAfterDiscount, formatMoney(totalData.net, currencySymbol, decimals)]] : []),
    ...(totalData.showTax ? [[`${labels.tax} (${totalData.taxPercent}%)`, formatMoney(totalData.tax, currencySymbol, decimals)]] : []),
    ...(totalData.showShipping ? [[labels.shipping, formatMoney(totalData.shipping, currencySymbol, decimals)]] : []),
  ].map(([label, value]) => `
    <div class="total-row">
      <span>${escapeHtml(label)}</span>
      <b>${escapeHtml(value)}</b>
    </div>
  `).join('');

  const duration = document.duracion_minutos > 0
    ? `<span class="chip">${labels.duration}: ${formatDuration(document.duracion_minutos)}</span>`
    : '';

  return `<!DOCTYPE html>
<html lang="${settings.pdf_language === 'en' ? 'en' : 'es-MX'}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(brandName)} - ${escapeHtml(document.folio_salida)}</title>
  <style>
    @font-face {
      font-family: 'Liberation Sans';
      src: url('${regularFont}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Liberation Sans';
      src: url('${boldFont}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #333333;
      font-family: 'Liberation Sans', Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .card {
      width: 780px;
      background: #ffffff;
      border: 1px solid #DAE7FE;
      border-radius: 18px;
      overflow: hidden;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      padding: 26px 30px 20px 30px;
      background: linear-gradient(135deg, #F4F8FF 0%, #FFFFFF 65%);
      border-bottom: 1px solid #DAE7FE;
    }
    .brand-block { display: flex; align-items: center; gap: 12px; }
    .logo { width: 48px; height: 48px; object-fit: contain; }
    .brand-name { font-size: 24px; font-weight: 700; line-height: 1.1; color: #FF6A00; }
    .brand-site { font-size: 12px; color: #5C6B84; margin-top: 2px; }
    .folio { text-align: right; }
    .folio .label { font-size: 12px; color: #5C6B84; }
    .folio .value { font-size: 20px; font-weight: 700; color: #333333; }
    .hero {
      display: grid;
      gap: 10px;
      padding: 18px;
      background: #F7FAFF;
      border-bottom: 1px solid #DAE7FE;
    }
    .hero-1 { grid-template-columns: 1fr; height: 360px; }
    .hero-2 { grid-template-columns: repeat(2, 1fr); height: 300px; }
    .hero-3 { grid-template-columns: repeat(2, 1fr); grid-auto-rows: 220px; }
    .hero-3 .hero-item:first-child { grid-column: 1 / -1; }
    .hero-4 { grid-template-columns: repeat(2, 1fr); grid-auto-rows: 220px; }
    .hero-many { grid-template-columns: repeat(3, 1fr); grid-auto-rows: 180px; }
    .hero-item {
      display: flex;
      align-items: center;
      justify-content: center;
      background: #FFFFFF;
      border: 1px solid #FFE0C7;
      border-radius: 16px;
      overflow: hidden;
    }
    .hero-item img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      padding: 12px;
      border-radius: 16px;
    }
    .card-body { padding: 26px 30px 24px 30px; }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px 24px;
      margin-bottom: 20px;
    }
    .meta-item span { display: block; font-size: 11px; color: #5C6B84; text-transform: uppercase; letter-spacing: 0.6px; }
    .meta-item b { display: block; font-size: 15px; margin-top: 2px; overflow-wrap: anywhere; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .chip {
      display: inline-block;
      background: #FFE9DA;
      color: #C24F00;
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 700;
    }
    .section-title {
      font-size: 12px;
      font-weight: 700;
      color: #FF6A00;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      border-bottom: 1px solid #DAE7FE;
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .lines { margin-bottom: 20px; }
    .line {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 0;
      border-bottom: 1px solid #EEF4FF;
      font-size: 14px;
    }
    .line:last-child { border-bottom: none; }
    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      border: 1px solid #95BCFC;
      flex: 0 0 auto;
    }
    .line-name { flex: 1; overflow-wrap: anywhere; }
    .line-value { font-weight: 700; white-space: nowrap; }
    .muted { color: #6B778C; font-size: 12px; }
    .text-block { margin-bottom: 18px; }
    .text-block p {
      margin: 4px 0 0 0;
      font-size: 13px;
      line-height: 1.45;
      color: #39465C;
      white-space: pre-wrap;
    }
    .shipping { margin-bottom: 18px; }
    .shipping-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 20px;
    }
    .shipping-grid span {
      display: block;
      font-size: 11px;
      color: #5C6B84;
      text-transform: uppercase;
      letter-spacing: 0.6px;
    }
    .shipping-grid b { display: block; font-size: 14px; color: #333333; margin-top: 2px; }
    .delivery-note { margin: 10px 0 0 0; font-size: 13px; color: #39465C; }
    .totals {
      background: #F7FAFF;
      border: 1px solid #DAE7FE;
      border-radius: 12px;
      padding: 16px 18px;
      margin-left: auto;
      width: 340px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 4px 0;
      font-size: 13px;
      color: #39465C;
    }
    .total-row b { color: #333333; }
    .total-final {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid #95BCFC;
      margin-top: 10px;
      padding-top: 12px;
      font-size: 22px;
      font-weight: 700;
      color: #FF6A00;
    }
    .total-final span { color: #333333; font-size: 15px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="card-head">
      <div class="brand-block">
        ${logo ? `<img class="logo" src="${logo}" alt="${escapeHtml(brandName)}">` : ''}
        <div>
          <div class="brand-name">${escapeHtml(brandName)}</div>
          <div class="brand-site">${escapeHtml(brandUrl)}</div>
        </div>
      </div>
      <div class="folio">
        <div class="label">${labels.printNumber}</div>
        <div class="value">${escapeHtml(document.folio_salida)}</div>
      </div>
    </div>
    ${photo}
    <div class="card-body">
      <div class="meta-grid">
        <div class="meta-item"><span>${labels.client}</span><b>${escapeHtml(document.cliente)}</b></div>
        <div class="meta-item"><span>${labels.quantity}</span><b>${document.cantidad}</b></div>
        <div class="meta-item"><span>${labels.model}</span><b>${escapeHtml(model)}</b></div>
        <div class="meta-item"><span>${labels.date}</span><b>${formatDate(document.fecha_emision)}</b></div>
      </div>
      ${duration ? `<div class="chips">${duration}</div>` : ''}
      <div class="section-title">${labels.concepts}</div>
      <div class="lines">${conceptRows}</div>
      ${descriptionBlock}
      ${shippingBlock}
      ${notesBlock}
      <div class="totals">
        ${totalRows}
        <div class="total-final">
          <span>${labels.total}</span>
          <b>${formatMoney(totalData.total, currencySymbol, decimals)}</b>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function ticketConceptLines(document, currencySymbol, decimals) {
  const visible = document.items.filter((item) => item.visible !== false);
  const materialTotals = new Map();

  for (const item of visible) {
    if (item.tipo !== 'filamento') continue;
    const material = item.material || 'Material';
    materialTotals.set(material, (materialTotals.get(material) || 0) + Number(item.gramos || 0));
  }

  const materialRows = [...materialTotals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([material, grams]) => `
      <div class="ticket-item">
        <span class="item-name">${escapeHtml(material)}</span>
        <span class="item-value">${formatGrams(grams)}</span>
      </div>
    `).join('');

  const otherRows = visible
    .filter((item) => item.tipo !== 'filamento')
    .map((item) => {
      if (item.tipo === 'producto') {
        const detail = (item.detalle || []).length > 0
          ? `<div class="item-detail">${item.detalle.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}</div>`
          : '';
        const price = document.mostrar_precios_por_item
          ? `<span class="item-value">${formatMoney(Math.round(item.precio * 100), currencySymbol, decimals)}</span>`
          : '';
        return `
          <div class="ticket-item">
            <span class="item-name">${escapeHtml(item.texto)}${detail}</span>
            ${price}
          </div>
        `;
      }

      return `
        <div class="ticket-item">
          <span class="item-name">${escapeHtml(item.texto)}</span>
        </div>
      `;
    })
    .join('');

  return `${materialRows}${otherRows}`;
}

function renderTicketHtml(document, totalData, settings, options = {}) {
  const labels = getLabels(settings.pdf_language);
  const brandName = settings.pdf_brand_name || settings.company_name || labels.brand;
  const currencySymbol = settings.currency_symbol || '$';
  const decimals = document.precios_incluyen_iva ? 2 : 0;
  const regularFont = dataUri(path.join(ROOT, 'assets/fonts/LiberationSans-Regular.ttf'), 'font/ttf');
  const boldFont = dataUri(path.join(ROOT, 'assets/fonts/LiberationSans-Bold.ttf'), 'font/ttf');

  const baseModel = document.modelo_base.toLowerCase();
  const model = document.regalo && !baseModel.includes('regalo') && !baseModel.includes('gift')
    ? `${document.modelo_base} + ${labels.gift}`
    : document.modelo_base;

  const items = ticketConceptLines(document, currencySymbol, decimals);

  const description = document.descripcion
    ? `<div class="ticket-block"><div class="section-title">${labels.description}</div><p>${escapeHtml(document.descripcion)}</p></div>`
    : '';

  const discountLabel = totalData.discountPercent > 0
    ? `${labels.discount} (${totalData.discountPercent}%)`
    : labels.discount;
  const subtotalLabel = totalData.includesTax ? labels.subtotalWithTax : labels.subtotal;
  const totalRows = [
    [subtotalLabel, formatMoney(totalData.subtotal, currencySymbol, decimals)],
    ...(totalData.showDiscount ? [[discountLabel, `-${formatMoney(totalData.discount, currencySymbol, decimals)}`]] : []),
    ...(totalData.showNet ? [[labels.subtotalAfterDiscount, formatMoney(totalData.net, currencySymbol, decimals)]] : []),
    ...(totalData.showTax ? [[`${labels.tax} (${totalData.taxPercent}%)`, formatMoney(totalData.tax, currencySymbol, decimals)]] : []),
    ...(totalData.showShipping ? [[labels.shipping, formatMoney(totalData.shipping, currencySymbol, decimals)]] : []),
  ].map(([label, value]) => `
    <div class="ticket-total-row">
      <span>${escapeHtml(label)}</span>
      <b>${escapeHtml(value)}</b>
    </div>
  `).join('');

  const payments = Array.isArray(options.payments) ? options.payments : [];
  const paid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const totalUnits = totalData.total / 100;
  const balance = Math.round((totalUnits - paid) * 100) / 100;
  const paymentsBlock = payments.length > 0
    ? `
      <div class="ticket-block">
        <div class="section-title">${labels.payments}</div>
        ${payments.map((payment) => `
          <div class="ticket-item">
            <span class="item-name">${formatDate(payment.sale_date)} · ${escapeHtml(payment.payment_method || '-')}${payment.bank_reference ? ` · ${escapeHtml(payment.bank_reference)}` : ''}</span>
            <span class="item-value">${formatMoney(Math.round(Number(payment.amount || 0) * 100), currencySymbol, 2)}</span>
          </div>
        `).join('')}
        <div class="ticket-total-row paid-row">
          <span>${labels.paid}</span>
          <b>${formatMoney(Math.round(paid * 100), currencySymbol, 2)}</b>
        </div>
        <div class="ticket-total-row paid-row">
          <span>${labels.balance}</span>
          <b>${formatMoney(Math.round(balance * 100), currencySymbol, 2)}</b>
        </div>
      </div>
    `
    : '';

  const thanks = settings.ticket_thanks || 'Gracias por tu compra ♥';
  const warranty = settings.ticket_warranty || '';
  const careNote = settings.ticket_care_note || '';
  const closing = settings.ticket_closing || '';
  const socials = socialLinks(settings);

  const socialBlock = socials.length > 0
    ? `<div class="socials">${socials.map((link) => `
        <span class="social" title="${escapeHtml(link.label)}">${link.icon}<span>${escapeHtml(link.value)}</span></span>
      `).join('')}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="${settings.pdf_language === 'en' ? 'en' : 'es-MX'}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(brandName)} - ${escapeHtml(document.folio_salida)}</title>
  <style>
    @font-face {
      font-family: 'Liberation Sans';
      src: url('${regularFont}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Liberation Sans';
      src: url('${boldFont}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #F4F7FE;
      color: #333333;
      font-family: 'Liberation Sans', Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ticket {
      width: 460px;
      background: #FFFFFF;
      border: 1px solid #FFE0C7;
      border-radius: 16px;
      overflow: hidden;
    }
    .ticket-head {
      padding: 22px 24px 16px 24px;
      background: linear-gradient(135deg, #FFF2E7 0%, #FFFFFF 70%);
      border-bottom: 1px solid #FFE0C7;
    }
    .brand-name { font-size: 22px; font-weight: 700; line-height: 1.1; color: #FF6A00; }
    .doc-type {
      margin-top: 3px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.6px;
      text-transform: uppercase;
      color: #5C6B84;
    }
    .folio-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px dashed #F0C3A6;
    }
    .folio-row span { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: #5C6B84; }
    .folio-row b { font-size: 15px; color: #333333; }
    .ticket-body { padding: 18px 24px 20px 24px; }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px 18px;
      margin-bottom: 16px;
    }
    .meta-grid span { display: block; font-size: 9.5px; letter-spacing: 0.8px; text-transform: uppercase; color: #5C6B84; }
    .meta-grid b { display: block; font-size: 13px; margin-top: 2px; overflow-wrap: anywhere; }
    .section-title {
      margin: 16px 0 8px 0;
      padding-bottom: 5px;
      border-bottom: 1px solid #EEF4FF;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: #FF6A00;
    }
    .ticket-item {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px dotted #E4ECF9;
      font-size: 12px;
    }
    .ticket-item:last-child { border-bottom: none; }
    .item-name { flex: 1; overflow-wrap: anywhere; }
    .item-value { font-weight: 700; white-space: nowrap; }
    .item-detail { margin-top: 2px; font-size: 10.5px; color: #6B778C; }
    .muted { color: #6B778C; font-size: 10.5px; }
    .ticket-block p {
      margin: 4px 0 0 0;
      font-size: 11.5px;
      line-height: 1.45;
      color: #39465C;
      white-space: pre-wrap;
    }
    .totals {
      margin-top: 18px;
      padding: 12px 14px;
      border: 1px solid #DAE7FE;
      border-radius: 10px;
      background: #F7FAFF;
    }
    .ticket-total-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 3px 0;
      font-size: 11.5px;
      color: #39465C;
    }
    .ticket-total-row b { color: #333333; }
    .total-final {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding-top: 9px;
      border-top: 1px solid #95BCFC;
      font-size: 15px;
      font-weight: 700;
      color: #333333;
    }
    .total-final b { font-size: 22px; color: #FF6A00; }
    .paid-row { margin-top: 3px; }
    .ticket-foot {
      padding: 20px 24px 24px 24px;
      text-align: center;
      background: #FFF9F4;
      border-top: 1px dashed #F0C3A6;
    }
    .thanks { font-size: 19px; font-weight: 700; color: #FF6A00; }
    .warranty {
      margin-top: 9px;
      font-size: 11.5px;
      line-height: 1.45;
      color: #39465C;
      white-space: pre-wrap;
    }
    .care {
      margin-top: 8px;
      font-size: 9.5px;
      line-height: 1.4;
      color: #6B778C;
      white-space: pre-wrap;
    }
    .closing {
      margin-top: 11px;
      font-size: 12.5px;
      font-weight: 700;
      color: #333333;
      white-space: pre-wrap;
    }
    .socials {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 7px 13px;
      margin-top: 14px;
    }
    .social {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 10.5px;
      color: #39465C;
    }
    .social-icon { flex: 0 0 auto; }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="ticket-head">
      <div class="brand-name">${escapeHtml(brandName)}</div>
      <div class="doc-type">${labels.ticket}</div>
      <div class="folio-row">
        <span>${labels.folio}</span>
        <b>${escapeHtml(document.folio_salida)}</b>
      </div>
    </div>
    <div class="ticket-body">
      <div class="meta-grid">
        <div><span>${labels.client}</span><b>${escapeHtml(document.cliente)}</b></div>
        <div><span>${labels.date}</span><b>${formatDate(document.fecha_emision)}</b></div>
        <div><span>${labels.model}</span><b>${escapeHtml(model)}</b></div>
        <div><span>${labels.quantity}</span><b>${document.cantidad}</b></div>
      </div>
      <div class="section-title">${labels.concepts}</div>
      ${items}
      ${description}
      <div class="totals">
        ${totalRows}
        <div class="total-final">
          <span>${labels.total}</span>
          <b>${formatMoney(totalData.total, currencySymbol, decimals)}</b>
        </div>
      </div>
      ${paymentsBlock}
    </div>
    <div class="ticket-foot">
      <div class="thanks">${escapeHtml(thanks)}</div>
      ${warranty ? `<div class="warranty">${escapeHtml(warranty)}</div>` : ''}
      ${careNote ? `<div class="care">${escapeHtml(careNote)}</div>` : ''}
      ${closing ? `<div class="closing">${escapeHtml(closing)}</div>` : ''}
      ${socialBlock}
    </div>
  </div>
</body>
</html>`;
}

module.exports = { renderHtml, renderImageHtml, renderTicketHtml, escapeHtml };
