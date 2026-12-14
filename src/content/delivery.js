// Display estimates mirror the confirmed rule. OrderService calculates and stores final amounts.
export const fixedDeliveryCharge = 400;
export const deliveryPricingNotice = 'A flat delivery fee of Rs. 400 applies once per order, islandwide.';
export const freeDeliveryPricingNotice = 'Free islandwide delivery is currently active (Rs. 0.00 delivery fee).';
const money = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function deliveryNoticeFor(enabled = true, charge = fixedDeliveryCharge) {
  return enabled && Number(charge) > 0 ? deliveryPricingNotice : freeDeliveryPricingNotice;
}

export function estimateOrderTotals(subtotal, verifiedDiscount = 0, hasItems = true, deliveryFeeCharge = fixedDeliveryCharge) {
  const amount = money(subtotal);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Invalid merchandise subtotal');
  const discount = money(Number(verifiedDiscount));
  if (!Number.isFinite(discount) || discount < 0) throw new Error('Invalid verified discount');
  const fee = money(Number(deliveryFeeCharge));
  if (!Number.isFinite(fee) || fee < 0) throw new Error('Invalid delivery charge');
  const deliveryCharge = hasItems ? fee : 0;
  const couponDiscount = hasItems ? Math.min(amount, discount) : 0;
  return { subtotal: amount, couponDiscount, deliveryCharge, total: hasItems ? money(Math.max(0, amount - couponDiscount) + deliveryCharge) : 0 };
}

// Missing historical fees remain unknown; never substitute today's delivery charge.
export const formatDeliveryCharge = amount => amount != null && Number.isFinite(Number(amount))
  ? `Rs. ${Number(amount).toFixed(2)}` : 'Not recorded';
