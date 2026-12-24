// The server applies 5% to merchandise after any coupon, never to delivery.
export function bankTransferTotals(subtotal, couponDiscount = 0, deliveryCharge = 0) {
  const cents = Math.round(Number(subtotal) * 100);
  const couponCents = Math.round(Number(couponDiscount) * 100);
  const deliveryCents = Math.round(Number(deliveryCharge) * 100);
  if (![cents, couponCents, deliveryCents].every(Number.isSafeInteger) || cents < 0 || couponCents < 0
      || couponCents > cents || deliveryCents < 0) throw new Error('Invalid bank transfer estimate');
  const discountCents = Math.floor(((cents - couponCents) * 5 + 50) / 100);
  return { bankTransferDiscount: discountCents / 100,
    total: (cents - couponCents - discountCents + deliveryCents) / 100 };
}
