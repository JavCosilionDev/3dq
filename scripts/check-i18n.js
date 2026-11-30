const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '..', 'client', 'src', 'i18n', 'locales');
const SOURCE = 'en';
const TARGET = 'es';

function flattenKeys(value, prefix = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, entry]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    return flattenKeys(entry, next);
  });
}

function readJson(filePath) {
  let contents = fs.readFileSync(filePath, 'utf8');
  if (contents.charCodeAt(0) === 0xFEFF) {
    contents = contents.slice(1);
  }
  return JSON.parse(contents);
}

const namespaces = fs.readdirSync(path.join(LOCALES_DIR, SOURCE))
  .filter((file) => file.endsWith('.json'))
  .sort();

let failures = 0;

for (const file of namespaces) {
  const sourcePath = path.join(LOCALES_DIR, SOURCE, file);
  const targetPath = path.join(LOCALES_DIR, TARGET, file);
  const namespace = path.basename(file, '.json');

  if (!fs.existsSync(targetPath)) {
    console.error(`Missing ${TARGET} namespace: ${namespace}`);
    failures += 1;
    continue;
  }

  const sourceKeys = new Set(flattenKeys(readJson(sourcePath)));
  const targetKeys = new Set(flattenKeys(readJson(targetPath)));

  for (const key of sourceKeys) {
    if (!targetKeys.has(key)) {
      console.error(`Missing ${TARGET}:${namespace}:${key}`);
      failures += 1;
    }
  }

  for (const key of targetKeys) {
    if (!sourceKeys.has(key)) {
      console.error(`Extra ${TARGET}:${namespace}:${key}`);
      failures += 1;
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} translation key mismatch(es) found.`);
  process.exit(1);
}

console.log(`i18n OK: ${namespaces.length} namespace(s) match in ${SOURCE} and ${TARGET}.`);
