const FORBIDDEN_TEXT = [
  'Jayo',
  'Labour',
  'Invoice',
  'Quote #',
  'Tax',
  'localhost',
  '1/1',
];

const LABELS_BY_LOCALE = {
  es: {
    brand: 'Impremática',
    printNumber: 'Impresión #',
    client: 'Cliente',
    date: 'Fecha',
    model: 'Modelo',
    quantity: 'Cantidad',
    description: 'Descripción',
    jobDescription: 'Descripción del trabajo',
    price: 'Precio',
    duration: 'Duración de impresión',
    preparation: 'Preparación',
    postProcessing: 'Procesamiento posterior',
    subtotal: 'Subtotal',
    discount: 'Descuento',
    subtotalAfterDiscount: 'Subtotal con descuento',
    subtotalWithTax: 'Subtotal (con IVA)',
    tax: 'IVA',
    shipping: 'Envío',
    total: 'Total',
    purge: 'purga',
    gift: 'regalo',
    notes: 'Notas',
    delivery: 'Entrega',
    address: 'Dirección',
    addressExt: 'Núm. ext',
    addressInt: 'Núm. int',
    postalCode: 'C.P.',
    city: 'Ciudad',
    state: 'Estado',
    deliveryNotes: 'Notas de entrega',
    shippingNote: 'Entrega estimada: 2 días hábiles en promedio.',
    ticket: 'Ticket de entrega',
    folio: 'Folio',
    concepts: 'Conceptos',
    payments: 'Pagos registrados',
    paid: 'Pagado',
    balance: 'Saldo pendiente',
  },
  en: {
    brand: 'Impremática',
    printNumber: 'Print #',
    client: 'Client',
    date: 'Date',
    model: 'Model',
    quantity: 'Quantity',
    description: 'Description',
    jobDescription: 'Job description',
    price: 'Price',
    duration: 'Print duration',
    preparation: 'Preparation',
    postProcessing: 'Post-processing',
    subtotal: 'Subtotal',
    discount: 'Discount',
    subtotalAfterDiscount: 'Subtotal after discount',
    subtotalWithTax: 'Subtotal (with tax)',
    tax: 'Tax',
    shipping: 'Shipping',
    total: 'Total',
    purge: 'purge',
    gift: 'gift',
    notes: 'Notes',
    delivery: 'Delivery',
    address: 'Address',
    addressExt: 'Ext. no.',
    addressInt: 'Int. no.',
    postalCode: 'ZIP',
    city: 'City',
    state: 'State',
    deliveryNotes: 'Delivery notes',
    shippingNote: 'Estimated delivery: 2 business days on average.',
    ticket: 'Delivery ticket',
    folio: 'Folio',
    concepts: 'Concepts',
    payments: 'Recorded payments',
    paid: 'Paid',
    balance: 'Balance due',
  },
};

const LABELS = LABELS_BY_LOCALE.es;

function getLabels(locale) {
  return LABELS_BY_LOCALE[locale] || LABELS;
}


function sanitizeMaterial(value, fallback = 'PLA') {
  const cleaned = String(value || '')
    .replace(/jayo/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || fallback;
}

function findForbiddenText(value, path = 'document') {
  if (typeof value === 'string') {
    const found = FORBIDDEN_TEXT.find((entry) => value.toLowerCase().includes(entry.toLowerCase()));
    return found ? { entry: found, path } : null;
  }

  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = findForbiddenText(value[index], `${path}[${index}]`);
      if (found) return found;
    }
  }

  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      const found = findForbiddenText(entry, `${path}.${key}`);
      if (found) return found;
    }
  }

  return null;
}

module.exports = { FORBIDDEN_TEXT, LABELS, LABELS_BY_LOCALE, getLabels, sanitizeMaterial, findForbiddenText };
