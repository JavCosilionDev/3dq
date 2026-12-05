const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.join(__dirname, '..');
const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function waitForServer(child) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => {
      reject(new Error(`Server did not start in 20s:\n${output}`));
    }, 20000);

    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes('Server running on port')) {
        clearTimeout(timer);
        resolve();
      }
    };

    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited before listening (${code}):\n${output}`));
    });
  });
}

test('Fase 1: CORS, cabeceras y límites de body', async (t) => {
  const configDir = fs.mkdtempSync(path.join(os.tmpdir(), '3dq-http-'));
  const port = await getFreePort();
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, CONFIG_DIR: configDir, PORT: String(port), NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'exit').catch(() => {});
    }
    try {
      fs.rmSync(configDir, { recursive: true, force: true });
    } catch (error) {
      // Windows can keep the SQLite file locked for a moment after the exit.
    }
  });

  await waitForServer(child);
  const base = `http://127.0.0.1:${port}`;

  await t.test('no expone CORS ni X-Powered-By y aplica cabeceras de seguridad', async () => {
    const response = await fetch(`${base}/api/settings`);

    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  });

  await t.test('ignora preflight cross-origin', async () => {
    const response = await fetch(`${base}/api/settings`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil.example',
        'Access-Control-Request-Method': 'PUT',
      },
    });

    assert.equal(response.headers.get('access-control-allow-origin'), null);
  });

  await t.test('responde 404 JSON en /api desconocida', async () => {
    const response = await fetch(`${base}/api/nope`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'Not found' });
  });

  await t.test('asigna el folio en el servidor e ignora el del cliente', async () => {
    const payload = {
      quote_number: 'MANUAL-0001',
      customer_name: 'Cliente de prueba',
      date: '2026-12-03',
      markup_percent: 0,
      total_cost: 100,
    };

    const first = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 201);
    const firstId = (await first.json()).id;

    const second = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(second.status, 201);
    const secondId = (await second.json()).id;

    const firstQuote = await (await fetch(`${base}/api/quotes/${firstId}`)).json();
    const secondQuote = await (await fetch(`${base}/api/quotes/${secondId}`)).json();

    assert.notEqual(firstQuote.quote_number, 'MANUAL-0001');
    assert.match(firstQuote.quote_number, /^COT-3D-2026-\d{4}$/);
    assert.notEqual(firstQuote.quote_number, secondQuote.quote_number);
  });

  await t.test('calcula la depreciación de la impresora en el servidor', async () => {
    const payload = {
      name: 'Impresora de prueba',
      material_diameter: 1.75,
      price: 18000,
      depreciation_time: 5000,
      service_cost: 1500,
      power_usage: 125,
      depreciation_per_hour: 999,
    };

    const created = await fetch(`${base}/api/printers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(created.status, 201);
    const printer = await created.json();
    assert.equal(printer.depreciation_per_hour, 3.9);

    const updated = await fetch(`${base}/api/printers/${printer.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, service_cost: 0, depreciation_per_hour: 999 }),
    });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).depreciation_per_hour, 3.6);

    const invalid = await fetch(`${base}/api/printers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, depreciation_time: 0 }),
    });
    assert.equal(invalid.status, 400);
  });

  await t.test('revierte la fusión si el documento no es válido', async () => {
    const createQuote = async () => {
      const response = await fetch(`${base}/api/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: 'Cliente de fusión',
          date: '2026-12-03',
          markup_percent: 0,
          total_cost: 100,
        }),
      });
      assert.equal(response.status, 201);
      return (await response.json()).id;
    };

    const firstId = await createQuote();
    const secondId = await createQuote();
    const before = (await (await fetch(`${base}/api/quotes`)).json()).length;

    const invalid = await fetch(`${base}/api/quotes/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quote_ids: [firstId, secondId],
        envio: 1000,
        total_objetivo: 500,
      }),
    });
    assert.equal(invalid.status, 422);
    assert.ok((await invalid.json()).code);

    const after = (await (await fetch(`${base}/api/quotes`)).json()).length;
    assert.equal(after, before);

    const merged = await fetch(`${base}/api/quotes/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quote_ids: [firstId, secondId] }),
    });
    assert.equal(merged.status, 201);
    assert.equal((await merged.json()).totals.total, 20000);
  });

  await t.test('registra y elimina ventas actualizando la cotización', async () => {
    const created = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Cliente de ventas',
        date: '2026-12-03',
        markup_percent: 0,
        total_cost: 116,
      }),
    });
    assert.equal(created.status, 201);
    const quoteId = (await created.json()).id;

    const sold = await fetch(`${base}/api/quotes/${quoteId}/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(sold.status, 201);
    const soldBody = await sold.json();
    assert.equal(soldBody.sale.amount, 116);
    assert.equal(soldBody.sale.iva_amount, 16);
    assert.equal(soldBody.sale.subtotal, 100);
    assert.equal(soldBody.quote.status, 'sold');
    assert.equal(soldBody.quote.sale_price, 116);

    const removed = await fetch(`${base}/api/sales/${soldBody.sale.id}`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
    const removedBody = await removed.json();
    assert.equal(removedBody.quote.status, 'quoted');
    assert.equal(removedBody.quote.sale_price, null);
  });

  await t.test('guarda la descripción y los datos de envío', async () => {
    const created = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Cliente con envío',
        date: '2026-12-04',
        description: 'Figura personalizada',
        notes: 'Pago contra entrega',
        markup_percent: 0,
        total_cost: 116,
        quantity: 1,
        shipping: {
          address: 'Av. Reforma',
          address_ext: '123',
          address_int: '4B',
          postal_code: '06600',
          city: 'Ciudad de México',
          state: 'CDMX',
          notes: 'Llamar antes de entregar',
        },
      }),
    });
    assert.equal(created.status, 201);
    const quoteId = (await created.json()).id;

    const detail = await (await fetch(`${base}/api/quotes/${quoteId}`)).json();
    assert.equal(detail.description, 'Figura personalizada');
    assert.equal(detail.shipping.address, 'Av. Reforma');
    assert.equal(detail.shipping.address_ext, '123');
    assert.equal(detail.shipping.postal_code, '06600');
    assert.equal(detail.shipping.notes, 'Llamar antes de entregar');
    assert.equal(detail.document.descripcion, 'Figura personalizada');
    assert.deepEqual(detail.document.notas, ['Pago contra entrega']);
    assert.equal(detail.document.envio.direccion, 'Av. Reforma');
    assert.equal(detail.totals.total, 11600);

    const updated = await fetch(`${base}/api/quotes/${quoteId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Cliente con envío',
        date: '2026-12-04',
        description: 'Figura actualizada',
        notes: 'Pago contra entrega',
        markup_percent: 0,
        total_cost: 116,
        quantity: 1,
        shipping: {
          address: 'Av. Juárez',
          address_ext: '45',
          postal_code: '44100',
          city: 'Guadalajara',
          state: 'Jalisco',
          notes: 'Dejar en recepción',
        },
      }),
    });
    assert.equal(updated.status, 200);

    const updatedDetail = await (await fetch(`${base}/api/quotes/${quoteId}`)).json();
    assert.equal(updatedDetail.description, 'Figura actualizada');
    assert.equal(updatedDetail.shipping.address, 'Av. Juárez');
    assert.equal(updatedDetail.shipping.city, 'Guadalajara');
    assert.equal(updatedDetail.shipping.notes, 'Dejar en recepción');
  });

  await t.test('acumula compras por cliente y separa al público general', async () => {
    const createdClient = await fetch(`${base}/api/clients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Cliente definido',
        phone: '555-0100',
        email: 'cliente@example.com',
      }),
    });
    assert.equal(createdClient.status, 201);
    const client = (await createdClient.json()).client;

    const createdQuote = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: client.id,
        customer_name: 'Nombre ignorado',
        date: '2026-12-05',
        markup_percent: 0,
        total_cost: 116,
        quantity: 1,
      }),
    });
    assert.equal(createdQuote.status, 201);
    const quoteId = (await createdQuote.json()).id;

    const detail = await (await fetch(`${base}/api/quotes/${quoteId}`)).json();
    assert.equal(detail.client_id, client.id);
    assert.equal(detail.customer_name, 'Cliente definido');
    assert.equal(detail.client.id, client.id);

    const sale = await fetch(`${base}/api/quotes/${quoteId}/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(sale.status, 201);

    const clientList = await (await fetch(`${base}/api/clients`)).json();
    const listedClient = clientList.clients.find((entry) => entry.id === client.id);
    assert.equal(listedClient.quotes_count, 1);
    assert.equal(listedClient.sales_count, 1);
    assert.equal(listedClient.total_purchases, 116);

    const clientDetail = await (await fetch(`${base}/api/clients/${client.id}`)).json();
    assert.equal(clientDetail.quotes.length, 1);
    assert.equal(clientDetail.quotes[0].id, quoteId);

    const publicQuote = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: '2026-12-05',
        markup_percent: 0,
        total_cost: 116,
        quantity: 1,
      }),
    });
    assert.equal(publicQuote.status, 201);
    const publicId = (await publicQuote.json()).id;
    const publicDetail = await (await fetch(`${base}/api/quotes/${publicId}`)).json();
    assert.equal(publicDetail.client_id, null);
    assert.equal(publicDetail.client, null);
    assert.equal(publicDetail.customer_name, 'Público general');
  });

  await t.test('elimina la cotización y sus archivos de imagen', async () => {
    const created = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Cliente con imagen',
        date: '2026-12-03',
        markup_percent: 0,
        total_cost: 100,
      }),
    });
    assert.equal(created.status, 201);
    const quoteId = (await created.json()).id;

    const uploaded = await fetch(`${base}/api/quotes/${quoteId}/images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'pixel.png',
        mime_type: 'image/png',
        data: TINY_PNG,
      }),
    });
    assert.equal(uploaded.status, 201);
    const image = (await uploaded.json()).image;
    assert.equal((await fetch(`${base}${image.url}`)).status, 200);

    const deleted = await fetch(`${base}/api/quotes/${quoteId}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);

    const imageDir = path.join(configDir, 'uploads', 'quotes', String(quoteId));
    const remaining = fs.existsSync(imageDir) ? fs.readdirSync(imageDir).length : 0;
    assert.equal(remaining, 0);
  });

  await t.test('permite marcar varias imágenes como principales', async () => {
    const created = await fetch(`${base}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Cliente con varias imágenes',
        date: '2026-12-03',
        markup_percent: 0,
        total_cost: 100,
      }),
    });
    assert.equal(created.status, 201);
    const quoteId = (await created.json()).id;

    const upload = (filename, isPrimary) => fetch(`${base}/api/quotes/${quoteId}/images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename,
        mime_type: 'image/png',
        data: TINY_PNG,
        is_primary: isPrimary,
      }),
    });

    const first = await upload('primera.png', true);
    const second = await upload('segunda.png', true);
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    const firstImage = (await first.json()).image;
    const secondImage = (await second.json()).image;
    assert.equal(firstImage.is_primary, true);
    assert.equal(secondImage.is_primary, true);

    const toggled = await fetch(`${base}/api/quotes/${quoteId}/images/${secondImage.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_primary: false }),
    });
    assert.equal(toggled.status, 200);
    assert.equal((await toggled.json()).image.is_primary, false);

    const listed = await (await fetch(`${base}/api/quotes/${quoteId}/images`)).json();
    assert.equal(listed.images.filter((image) => image.is_primary).length, 1);
    assert.equal(listed.images.find((image) => image.id === firstImage.id).is_primary, true);
  });

  await t.test('limita el body normal a 1mb', async () => {
    const response = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pad: 'x'.repeat(2 * 1024 * 1024) }),
    });

    assert.equal(response.status, 413);
  });

  await t.test('permite el body grande en la ruta de imágenes', async () => {
    const response = await fetch(`${base}/api/quotes/1/images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'falsa.png',
        mime_type: 'image/png',
        data: 'A'.repeat(2 * 1024 * 1024),
      }),
    });

    assert.equal(response.status, 422);
    assert.equal((await response.json()).code, 'mime_mismatch');
  });

  await t.test('acepta una imagen cuyo contenido coincide con el MIME', async () => {
    const response = await fetch(`${base}/api/quotes/1/images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'pixel.png',
        mime_type: 'image/png',
        data: TINY_PNG,
      }),
    });

    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.image.mime_type, 'image/png');
    assert.equal(body.image.filename, 'pixel.png');
  });
});
