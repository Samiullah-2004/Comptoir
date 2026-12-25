// Single source of truth for order pricing. The frontend mirrors these values
// in src/lib/pricing.ts so the cart summary matches what Stripe charges.
const DELIVERY_FEE = 150;
const TAX_RATE = 0.05;
const MAX_QUANTITY_PER_ITEM = 50;

// Stripe charges whole paisa, so every stored amount is rounded to the same precision.
// This also removes float noise such as 500.2500000000001.
function roundMoney(amount) {
  return Math.round(amount * 100) / 100;
}

function calculateTotals(rawSubtotal, fulfilment = 'DELIVERY') {
  const subtotal = roundMoney(rawSubtotal);
  const deliveryFee = fulfilment === 'PICKUP' ? 0 : DELIVERY_FEE;
  const tax = Math.round(subtotal * TAX_RATE);
  return {
    subtotal,
    deliveryFee,
    tax,
    total: roundMoney(subtotal + deliveryFee + tax),
  };
}

module.exports = { DELIVERY_FEE, TAX_RATE, MAX_QUANTITY_PER_ITEM, roundMoney, calculateTotals };
