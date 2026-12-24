const genericErrors = new Set([
  'bad request', 'unauthorized', 'forbidden', 'not found', 'method not allowed',
  'internal server error', 'bad gateway', 'service unavailable', 'gateway timeout',
]);

export function apiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  for (const candidate of [typeof data === 'string' ? data : null, data?.message, data?.detail, data?.error]) {
    if (typeof candidate !== 'string') continue;
    const message = candidate.trim();
    if (message && message.length <= 500 && !/[<>]/.test(message) && !genericErrors.has(message.toLowerCase())) return message;
  }
  return fallback;
}

export function checkoutErrorMessage(error, paymentMethod) {
  if (paymentMethod === 'BANK_TRANSFER' && [404, 405].includes(error?.response?.status)) {
    return 'Bank transfer checkout is temporarily unavailable. Please choose another payment method or try again later.';
  }
  return apiErrorMessage(error, 'Your order request could not be received. Please review your details and try again.');
}

export function bannerErrorMessage(error, action = 'load') {
  const status = error?.response?.status;
  if (status === 401) return 'Your admin session has expired. Please sign in again, then retry.';
  if (status === 403) return 'An administrator account is required to manage homepage banners.';
  if ([404, 405].includes(status)) return 'Banner management is unavailable on the connected server. The backend banner update must be deployed before you can manage banners.';
  return apiErrorMessage(error, `Could not ${action} the homepage banner${action === 'load' ? 's' : ''}. Please try again.`);
}
