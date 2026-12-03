const assert = require('node:assert/strict');
const test = require('node:test');
const { detectMimeType } = require('../services/images');

test('detecta PNG por su firma', () => {
  const buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.equal(detectMimeType(buffer), 'image/png');
});

test('detecta JPEG por su firma', () => {
  const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00]);
  assert.equal(detectMimeType(buffer), 'image/jpeg');
});

test('detecta WebP por su firma', () => {
  const buffer = Buffer.alloc(16);
  buffer.write('RIFF', 0, 'ascii');
  buffer.write('WEBP', 8, 'ascii');
  assert.equal(detectMimeType(buffer), 'image/webp');
});

test('no confunde un RIFF que no es WebP', () => {
  const buffer = Buffer.alloc(16);
  buffer.write('RIFF', 0, 'ascii');
  buffer.write('WAVE', 8, 'ascii');
  assert.equal(detectMimeType(buffer), null);
});

test('rechaza contenido arbitrario', () => {
  assert.equal(detectMimeType(Buffer.from('no soy una imagen')), null);
  assert.equal(detectMimeType(Buffer.alloc(0)), null);
});
