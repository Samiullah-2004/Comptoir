const { userError } = require('./errors');

const MAX_LINES = 60;

// Trims, and turns blank into null, so optional text is stored one way only.
function cleanText(value, maxLength, label) {
  const text = (value || '').trim();
  if (text.length > maxLength) {
    throw userError(`${label} is too long. Please keep it under ${maxLength} characters`);
  }
  return text || null;
}

function requireText(value, maxLength, label) {
  const text = cleanText(value, maxLength, label);
  if (!text) throw userError(`Please enter your ${label.toLowerCase()}`);
  return text;
}

// Accepts 0300 1234567 and +92 300-1234567, returns 03001234567.
function normalisePhone(value) {
  const digits = (value || '').replace(/[\s\-\u2010-\u2015]/g, '');
  const match = /^(?:\+92|0)(3\d{9})$/.exec(digits);
  if (!match) {
    throw userError('Please enter a valid mobile number, like 0300 1234567');
  }
  return `0${match[1]}`;
}

function parseContact(input) {
  const isDelivery = input.fulfilment === 'DELIVERY';
  return {
    contactName: requireText(input.contactName, 80, 'Name'),
    phone: normalisePhone(input.phone),
    address: isDelivery ? requireText(input.address, 250, 'Address') : null,
    area: isDelivery ? requireText(input.area, 80, 'Area') : null,
    notes: cleanText(input.notes, 500, 'Order note'),
  };
}

// One line per dish and note: the same dish sent twice becomes one line, unless the
// kitchen has to make them differently.
function parseLines(items) {
  if (!items || items.length === 0) {
    throw userError('Order must contain at least one item');
  }

  const lines = new Map();
  for (const { menuItemId, quantity, note: rawNote } of items) {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw userError('Each item quantity must be at least 1');
    }
    const note = cleanText(rawNote, 140, 'Dish note');
    const key = JSON.stringify([menuItemId, note]);
    const line = lines.get(key) || { menuItemId, quantity: 0, note };
    line.quantity += quantity;
    lines.set(key, line);
  }

  if (lines.size > MAX_LINES) {
    throw userError('That is a very large order. Please call us so we can arrange it');
  }
  return [...lines.values()];
}

function assertAvailable({ name, available }) {
  if (!available) {
    throw userError(`${name} is not currently available`, 'ITEM_UNAVAILABLE');
  }
}

module.exports = { assertAvailable, cleanText, normalisePhone, parseContact, parseLines };
