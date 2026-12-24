import { supportWhatsAppHref } from './businessContacts';
export { bankTransferTotals } from './bankTransferPricing';

export const bankTransferAccount = Object.freeze({
  name: 'SEKKIN LK',
  number: '8031995920',
  bank: 'Commercial Bank',
});

export function bankTransferSlipHref(orderId) {
  if (!supportWhatsAppHref || !Number.isSafeInteger(Number(orderId)) || Number(orderId) <= 0) return null;
  return `${supportWhatsAppHref}?text=${encodeURIComponent(`Hello Sekkin.lk, I have paid for order #${orderId} by bank transfer. I will attach my payment slip here. Please verify the transfer.`)}`;
}
