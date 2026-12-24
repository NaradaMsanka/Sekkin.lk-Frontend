import { useEffect, useState, useRef } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { checkoutLoginState, clearSessionToken, getSessionToken } from '../services/checkoutAuth';
import useDeliveryFee from '../services/useDeliveryFee';
import usePromotion from '../services/usePromotion';
import PromoCodeField from './PromoCodeField';
import DeliveryDetailsFields from './DeliveryDetailsFields';
import { deliveryAddress, readCheckoutDetails, validateCheckoutDetails } from '../services/checkoutDetails';
import PolicyLinks from './PolicyLinks';
import business from '../content/business.json';
import { supportEmailHref, supportPhoneHref, supportWhatsAppLabel } from '../content/businessContacts';
import { estimateOrderTotals, formatDeliveryCharge } from '../content/delivery';
import DeliveryPricingNotice from './DeliveryPricingNotice';
import PaymentMethodChoice from './PaymentMethodChoice';
import BankTransferDetails from './BankTransferDetails';
import { bankTransferAccount, bankTransferSlipHref, bankTransferTotals } from '../content/bankTransfer';
import axios from 'axios';
import api, { API_BASE_URL, resolveImageUrl } from '../services/api';
import { orderRequests, validateOrderReceipt } from '../services/orderRequest';
import { checkoutErrorMessage } from '../services/apiErrors';
import { submitPayHereCheckoutForm, validatePayHereCheckoutStart } from '../services/payhereCheckout';
import {
  Dialog, DialogContent, DialogActions, Box, Typography,
  Button, Grid, Divider, Stack, Chip,
  IconButton, Alert, CircularProgress,
  useMediaQuery
} from '@mui/material';
import {
  Close, CheckCircle, Print, ShoppingBag,
  LocalOffer, Add, Remove, Download, ArrowForward
} from '@mui/icons-material';

const ROSE = '#8F344D';
const BORDER = '#E9DFDA';
const panelSx = { p: { xs: 2, sm: 3 }, border: `1px solid ${BORDER}`, borderRadius: 3, bgcolor: 'white' };

function SummaryRow({ label, children, highlight = false }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: '.82rem', color: highlight ? '#386749' : '#726661' }}>
      <Box component="span" sx={{ minWidth: 0 }}>{label}</Box>
      <Box component="span" sx={{ textAlign: 'right', flexShrink: 0, fontWeight: highlight ? 600 : 500, fontVariantNumeric: 'tabular-nums' }}>{children}</Box>
    </Box>
  );
}

// Mount the form only when a product exists, keeping hook order consistent.
export default function DirectCheckoutModal(props) {
  if (props.open && props.product && !getSessionToken()) {
    return <Navigate to="/login" replace state={checkoutLoginState(props.product, props.initialQty || 1)} />;
  }
  return props.product ? <CheckoutContent {...props} /> : null;
}

function CheckoutContent({ open, onClose, product: suppliedProduct, initialQty = 1 }) {
  const navigate = useNavigate();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [product, setProduct] = useState(suppliedProduct);

  // Quantity
  const [qty, setQty] = useState(initialQty);

  // Form Details
  const [details, setDetails] = useState(readCheckoutDetails);

  const [paymentMethod, setPaymentMethod] = useState('COD');
  const orderPending = useRef(false);

  // States
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const errorRef = useRef(null);
  const [orderReceipt, setOrderReceipt] = useState(null);
  const [retryWarning, setRetryWarning] = useState('');
  const [priceChanged, setPriceChanged] = useState(false);
  const [uncertainRequest, setUncertainRequest] = useState(false);

  const [receiptDate, setReceiptDate] = useState('');
  const [previousSession, setPreviousSession] = useState({ open, initialQty, product: suppliedProduct });

  useEffect(() => {
    if (errorMessage) errorRef.current?.focus();
  }, [errorMessage]);

  // Sync a new checkout session before paint; preserve customer input and method.
  if (previousSession.open !== open || previousSession.initialQty !== initialQty || previousSession.product !== suppliedProduct) {
    setPreviousSession({ open, initialQty, product: suppliedProduct });
    if (previousSession.product !== suppliedProduct) setProduct(suppliedProduct);
    if (previousSession.open !== open) {
      const customer = readCheckoutDetails();
      setDetails(current => Object.fromEntries(Object.keys(current).map(key => [key, current[key] || customer[key]])));
    }
    if (open) {
      setQty(initialQty || 1);
      setErrorMessage(uncertainRequest ? 'A previous request result is unclear. Retry with unchanged details to retrieve it, or contact support before creating a different request.' : '');
      setOrderReceipt(null);
      setPriceChanged(false);
    }
  }

  // Pricing calculations
  const unitPrice = Number(Number(product.discountPrice) > 0 && Number(product.discountPrice) < Number(product.price)
    ? product.discountPrice
    : product.price) || 0;

  const subtotal = unitPrice * qty;

  const deliveryFee = useDeliveryFee(open);
  const promotion = usePromotion([{ productId: product.id, quantity: qty, unitPrice }], checkoutLoginState(product, qty), () => setPriceChanged(true));
  const { couponDiscount, deliveryCharge, total: baseTotal } = promotion.quote || estimateOrderTotals(subtotal, 0, true, deliveryFee.deliveryCharge);
  const bankPricing = bankTransferTotals(subtotal, couponDiscount, deliveryCharge);
  const grandTotal = paymentMethod === 'BANK_TRANSFER' ? bankPricing.total : baseTotal;
  const effectiveDeliveryEnabled = promotion.quote ? Number(deliveryCharge) > 0 : deliveryFee.enabled;

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (orderPending.current || priceChanged || deliveryFee.loading) return;
    const token = getSessionToken();
    if (!token) { navigate('/login', { replace: true, state: checkoutLoginState(product, qty) }); return; }
    setErrorMessage('');

    // Form validations
    const validationError = validateCheckoutDetails(details, paymentMethod === 'PAYZY');
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    if (!['COD', 'PAYZY', 'PAYHERE', 'BANK_TRANSFER'].includes(paymentMethod)) {
      setErrorMessage('Choose a payment method.');
      return;
    }

    promotion.cancelCheck();
    orderPending.current = true;
    setLoading(true);
    let requestSent = false;

    try {
      const payload = {
        productId: product.id,
        quantity: qty,
        name: details.name.trim(),
        phoneNumber: details.phoneNumber.trim(),
        address: deliveryAddress(details),
        postalCode: details.postalCode.trim() || null,
        ...(paymentMethod === 'PAYZY'
          ? { city: details.city.trim(), state: details.state.trim() }
          : paymentMethod === 'PAYHERE'
            ? { city: details.city.trim() }
            : {}),
        email: details.email.trim(),
        paymentMethod: paymentMethod,
        couponCode: promotion.quote?.couponCode || null,
        expectedTotal: grandTotal,
      };

      const retry = await orderRequests.get('direct', { ...payload, account: token }, { newPurchase: true });
      setRetryWarning(retry.warning);
      const headers = { 'Content-Type': 'application/json' };
      headers['Idempotency-Key'] = retry.key;
      headers['Authorization'] = `Bearer ${token}`;

      requestSent = true;
      const res = paymentMethod === 'PAYZY'
        ? await api.post('/api/payments/payzy/checkout/direct', payload, { headers })
        : paymentMethod === 'PAYHERE'
          ? await api.post('/api/payments/payhere/checkout/direct', payload, { headers })
          : paymentMethod === 'BANK_TRANSFER'
            ? await api.post('/api/orders/direct/bank-transfer', payload, { headers })
          : await axios.post(`${API_BASE_URL}/api/orders/direct`, payload, { headers });
      if (paymentMethod === 'PAYZY') {
        if (!Number.isSafeInteger(Number(res.data?.orderId)) || !res.data?.paymentReference)
          throw new Error('Payzy order response is incomplete. Check My orders before trying again.');
        const attached = orderRequests.attachOrder('direct', retry.key, Number(res.data.orderId));
        if (attached.warning) setRetryWarning(attached.warning);
        if (res.data.checkoutUrl) {
          const hosted = new URL(res.data.checkoutUrl);
          if (hosted.protocol !== 'https:') throw new Error('Payzy checkout address is invalid. Check My orders before trying again.');
          window.location.assign(hosted.href);
        } else navigate(`/payment/payzy/return?orderId=${res.data.orderId}`);
        return;
      }
      if (paymentMethod === 'PAYHERE') {
        const checkout = validatePayHereCheckoutStart(res.data);
        const attached = orderRequests.attachOrder('direct', retry.key, Number(checkout.orderId));
        if (attached.warning) setRetryWarning(attached.warning);
        if (checkout.checkoutUrl) {
          submitPayHereCheckoutForm(checkout.checkoutUrl, checkout.fields);
        } else navigate(`/payment/payhere/return?orderId=${checkout.orderId}`);
        return;
      }
      validateOrderReceipt(res.data, { direct: true });
      const completion = orderRequests.complete('direct', retry.key);
      if (completion.warning) setRetryWarning(completion.warning);
      setUncertainRequest(false);
      setOrderReceipt(res.data);
      setReceiptDate((res.data.orderDate ? new Date(res.data.orderDate) : new Date()).toLocaleString());
      // Auto-download order confirmation directly to customer's device
      generateAndDownloadSlip(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        if (getSessionToken() === token) clearSessionToken();
        navigate('/login', { replace: true, state: checkoutLoginState(product, qty) });
        return;
      }
      if (err.response?.status === 400 && promotion.quote) promotion.changeCode(promotion.code);
      console.error('Direct order could not be confirmed.');
      const uncertain = requestSent && (!err.response || err.response.status >= 500);
      setUncertainRequest(uncertain);
      setPriceChanged(err.response?.status === 409);
      const msg = !requestSent ? err.message || 'Retry protection could not be prepared. Your request was not sent.' : uncertain
        ? 'The result is unclear. Retry with unchanged details to retrieve the same request, or contact support. Changing details may create another order.'
        : checkoutErrorMessage(err, paymentMethod);
      setErrorMessage(msg);
    } finally {
      orderPending.current = false;
      setLoading(false);
    }
  };

  const refreshProduct = async () => {
    if (orderPending.current) return;
    orderPending.current = true;
    setLoading(true);
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/products/${product.id}`);
      if (!data || Number(data.id) !== Number(product.id) || !Number.isFinite(Number(data.price))) throw new Error('Invalid product response');
      setProduct(data);
      deliveryFee.refresh();
      if (promotion.quote) promotion.changeCode(promotion.code);
      setPriceChanged(false);
      setErrorMessage('Product details refreshed. Review the displayed total before submitting your request again.');
    } catch {
      setErrorMessage('Product details could not be refreshed. Please keep the request unchanged and contact support if its result is unclear.');
    } finally {
      orderPending.current = false;
      setLoading(false);
    }
  };

  const generateAndDownloadSlip = (rawReceipt) => {
    if (!rawReceipt) return;
    const escapeText = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const receipt = Object.fromEntries(Object.entries(rawReceipt).map(([key, value]) => [key, typeof value === 'string' ? escapeText(value) : value]));
    const supportDetails = [
      supportEmailHref && `<a href="${escapeText(supportEmailHref)}">${escapeText(business.supportEmail)}</a>`,
      supportPhoneHref && `<a href="${escapeText(supportPhoneHref)}" target="_blank" rel="noopener noreferrer" title="Chat on WhatsApp">${escapeText(supportWhatsAppLabel)}</a>`,
      business.contactsConfirmed && business.postalAddress && escapeText(business.postalAddress),
    ].filter(Boolean).join(' &middot; ');
    const dateStr = receipt.orderDate ? new Date(receipt.orderDate).toLocaleString() : receiptDate || 'Date unavailable';
    const paymentBadge = `${receipt.paymentMethod === 'BANK_TRANSFER' ? 'Bank transfer' : 'Cash on Delivery'} (${receipt.paymentStatus}) — not proof of payment`;

    const slipHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Order_Confirmation_#${receipt.orderId}_Sekkin_lk</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #F7F3F0;
      margin: 0;
      padding: 30px 15px;
      color: #2D2421;
    }
    .slip-container {
      max-width: 650px;
      margin: 0 auto;
      background: #FFFFFF;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 10px 35px rgba(0,0,0,0.08);
      border: 1px solid #EFE6E1;
    }
    .header {
      background: linear-gradient(135deg, #1A1A1A 0%, #2E1A29 60%, #B5385C 100%);
      color: #FFFFFF;
      padding: 26px;
      text-align: center;
    }
    .brand-title {
      font-size: 26px;
      font-weight: 900;
      letter-spacing: 1px;
      margin: 0;
    }
    .brand-title span { color: #FFE082; }
    .brand-sub {
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      opacity: 0.85;
      margin-top: 4px;
    }
    .content { padding: 28px; }
    .status-badge {
      display: inline-block;
      background: #E8F5E9;
      color: #2E7D32;
      padding: 5px 12px;
      border-radius: 20px;
      font-weight: 800;
      font-size: 12px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin: 22px 0;
    }
    .info-box {
      background: #FAF8F6;
      border: 1px solid #EFE6E1;
      border-radius: 10px;
      padding: 14px;
      font-size: 13px;
    }
    .info-title {
      font-size: 11px;
      text-transform: uppercase;
      font-weight: 800;
      color: #8C7568;
      margin-bottom: 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      font-size: 13px;
    }
    th {
      background: #FAF3F0;
      color: #8C7568;
      text-transform: uppercase;
      font-size: 11px;
      font-weight: 800;
      padding: 10px 12px;
      text-align: left;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #F0E8E4;
    }
    .summary-box {
      margin-left: auto;
      max-width: 280px;
      margin-top: 18px;
      font-size: 13px;
      line-height: 1.8;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      color: #666;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 17px;
      font-weight: 900;
      color: #B5385C;
      border-top: 2px solid #EFE6E1;
      padding-top: 8px;
      margin-top: 8px;
    }
    .footer {
      border-top: 1px dashed #E0D3CC;
      padding-top: 18px;
      margin-top: 26px;
      text-align: center;
      font-size: 12px;
      color: #888;
    }
    .print-btn {
      display: block;
      margin: 20px auto 0 auto;
      padding: 10px 24px;
      background: #B5385C;
      color: white;
      border: none;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      body { background: white; padding: 0; }
      .slip-container { box-shadow: none; border: none; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="slip-container">
    <div class="header">
      <h1 class="brand-title">Sekkin<span>.lk</span></h1>
      <div class="brand-sub">Luxury Cosmetics Boutique • Order Confirmation · Not proof of payment</div>
    </div>
    <div class="content">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px dashed #EFE6E1; padding-bottom: 14px;">
        <div>
          <div style="font-size: 11px; color: #8C7568; text-transform: uppercase; font-weight: 800;">Order acknowledgement</div>
          <div style="font-size: 22px; font-weight: 900; color: #1A1A1A;">Order #${receipt.orderId}</div>
          <div style="font-size: 12px; color: #777; margin-top: 2px;">${dateStr}</div>
        </div>
        <div>
          <span class="status-badge">${receipt.paymentStatus || 'PENDING_COD'}</span>
        </div>
      </div>

      <div class="info-grid">
        <div class="info-box">
          <div class="info-title">Customer & Delivery Info</div>
          <div style="font-weight: 700; color: #1A1A1A; font-size: 14px;">${receipt.customerName || 'Valued Customer'}</div>
          <div style="color: #555; margin-top: 4px;">📞 Phone: ${receipt.customerPhone || 'N/A'}</div>
          <div style="color: #555; margin-top: 2px;">✉️ Email: ${receipt.customerEmail || 'N/A'}</div>
          <div style="color: #555; margin-top: 2px;">📍 ${receipt.shippingAddress || 'N/A'} ${receipt.postalCode ? '(' + receipt.postalCode + ')' : ''}</div>
        </div>

        <div class="info-box">
          <div class="info-title">Payment Method & Status</div>
          <div style="font-weight: 700; color: #1A1A1A; font-size: 14px;">${paymentBadge}</div>
          <div style="color: #555; margin-top: 4px;">Delivery Charge: <b>${formatDeliveryCharge(receipt.deliveryCharge)}</b></div>
          <div style="color: #555; margin-top: 2px;">Order Status: <b>${receipt.status}</b></div>
          <div style="color: #555; margin-top: 4px;">Request acknowledgement only. Staff confirm acceptance after verifying the details and availability.</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Unit Price</th>
            <th style="text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="font-weight: 600;">${receipt.productName || 'Cosmetics Item'}</td>
            <td style="text-align: center;">${receipt.quantity || 1}</td>
            <td style="text-align: right;">Rs. ${(receipt.unitPrice || 0).toFixed(2)}</td>
            <td style="text-align: right; font-weight: 700;">Rs. ${((receipt.unitPrice || 0) * (receipt.quantity || 1)).toFixed(2)}</td>
          </tr>
        </tbody>
      </table>

      <div class="summary-box">
        <div class="summary-row"><span>Subtotal:</span><span>Rs. ${(receipt.subtotal || 0).toFixed(2)}</span></div>
        <div class="summary-row"><span>Delivery Charge:</span><span>${formatDeliveryCharge(receipt.deliveryCharge)}</span></div>
        ${receipt.couponCode ? '<div class="summary-row"><span>Promo code:</span><span>' + receipt.couponCode + (receipt.couponPercentage != null ? ' (' + receipt.couponPercentage + '%)' : '') + '</span></div>' : ''}
        ${receipt.couponDiscount > 0 ? '<div class="summary-row"><span>Promo savings:</span><span>− Rs. ' + receipt.couponDiscount.toFixed(2) + '</span></div>' : ''}
        ${receipt.bankTransferDiscount > 0 ? '<div class="summary-row"><span>Bank transfer 5% off:</span><span>− Rs. ' + receipt.bankTransferDiscount.toFixed(2) + '</span></div>' : ''}
        <div class="total-row"><span>Grand Total:</span><span>Rs. ${(receipt.totalAmount || 0).toFixed(2)}</span></div>
        ${receipt.discountAmount > 0 ? '<div class="summary-row" style="color: #2E7D32; font-weight: 600; margin-top: 12px;"><span>Savings included:</span><span>Rs. ' + receipt.discountAmount.toFixed(2) + '</span></div><p style="font-size: 12px; color: #555;">All savings are already reflected in your total.</p>' : ''}
      </div>

      ${receipt.paymentMethod === 'BANK_TRANSFER' ? `<div class="info-box" style="margin-top: 18px;"><div class="info-title">Bank transfer instructions</div><div>Account: <b>${bankTransferAccount.name}</b></div><div>Number: <b>${bankTransferAccount.number}</b></div><div>Bank: <b>${bankTransferAccount.bank}</b></div><div>Transfer reference: <b>${receipt.orderId}</b></div><div>Transfer <b>Rs. ${receipt.totalAmount.toFixed(2)}</b>, then send your payment slip by WhatsApp. Dispatch follows bank verification.</div>${bankTransferSlipHref(receipt.orderId) ? `<div style="margin-top: 8px;"><a href="${escapeText(bankTransferSlipHref(receipt.orderId))}" target="_blank" rel="noopener noreferrer">Open WhatsApp to send slip</a></div>` : ''}</div>` : ''}

      <div class="footer">
        <p style="margin: 0; font-weight: 600;">Thank you for your purchase with Sekkin.lk! ✨</p>
        <p style="margin: 4px 0 0 0;">${supportDetails || 'Support details await business confirmation.'}</p>
        <button class="print-btn no-print" onclick="window.print()">Print acknowledgement / Save as PDF</button>
      </div>
    </div>
  </div>
</body>
</html>`;

    try {
      const blob = new Blob([slipHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Sekkin_Order_Confirmation_#${receipt.orderId}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      console.warn('The order confirmation download could not start.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      maxWidth="md"
      fullWidth
      aria-labelledby="direct-checkout-title"
      aria-describedby="direct-checkout-description"
      transitionDuration={reduceMotion ? 0 : 220}
      slotProps={{
        paper: {
          sx: {
            m: { xs: 1, sm: 3 },
            width: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 48px)' },
            maxHeight: { xs: 'calc(100dvh - 16px)', sm: 'calc(100dvh - 48px)' },
            borderRadius: { xs: 3, sm: 4 },
            overflow: 'hidden',
            bgcolor: '#FCF8F5',
            boxShadow: '0 28px 90px rgba(48, 31, 35, .2)',
            border: `1px solid ${BORDER}`,
            '& .MuiOutlinedInput-root': { bgcolor: 'white', borderRadius: 2.5, fontSize: '.875rem' },
            '& .MuiInputLabel-root': { fontSize: '.875rem' },
            '& .MuiButton-root': { textTransform: 'none', fontWeight: 600 },
            '& .MuiIconButton-root:focus-visible, & .MuiButton-root:focus-visible': { outline: `3px solid ${ROSE}`, outlineOffset: 3 },
          },
        },
      }}
    >
      <Box sx={{ p: { xs: 2.25, sm: 3 }, pr: { xs: 7, sm: 8 }, bgcolor: 'white', borderBottom: `1px solid ${BORDER}`, flexShrink: 0, position: 'relative' }}>
        <Typography sx={{ color: ROSE, fontSize: '.65rem', letterSpacing: '.18em', fontWeight: 600, textTransform: 'uppercase', mb: .75 }}>SEKKIN.LK / {orderReceipt ? 'Your order' : 'Checkout'}</Typography>
        <Typography id="direct-checkout-title" component="h2" sx={{ fontFamily: 'Georgia, serif', color: '#322A2B', fontWeight: 400, fontSize: { xs: '1.65rem', sm: '2rem' }, lineHeight: 1.15 }}>
          {orderReceipt ? 'Thank you for your order.' : 'A little closer to your glow.'}
        </Typography>
        <Typography id="direct-checkout-description" sx={{ color: '#726661', fontSize: '.78rem', mt: 1, lineHeight: 1.7 }}>
          {orderReceipt ? 'Your order request acknowledgement is ready below.' : paymentMethod === 'PAYZY' ? 'Your delivery details and Payzy checkout.' : paymentMethod === 'PAYHERE' ? 'Your delivery details and PayHere checkout.' : paymentMethod === 'BANK_TRANSFER' ? 'Your delivery details and bank transfer order.' : 'Your delivery details and cash-on-delivery order — all in one place.'}
        </Typography>
        <IconButton aria-label="Close checkout" onClick={onClose} disabled={loading} sx={{ position: 'absolute', top: { xs: 14, sm: 22 }, right: { xs: 12, sm: 20 }, color: '#726661', bgcolor: '#FCF8F5', width: 40, height: 40 }}>
          <Close fontSize="small" />
        </IconButton>
      </Box>

      {orderReceipt ? (
        <DialogContent sx={{ p: { xs: 2, sm: 3 }, minHeight: 0 }}>
          <Box id="printable-receipt" sx={panelSx}>
            <Stack spacing={1} sx={{ textAlign: 'center', mb: 3, alignItems: 'center' }} role="status">
              <CheckCircle sx={{ fontSize: 44, color: '#386749' }} />
              <Typography variant="h6" component="h3" sx={{ fontWeight: 600 }}>Order request received</Typography>
              <Typography variant="body2" color="text.secondary">Order #{orderReceipt.orderId}</Typography>
              <Typography variant="caption" color="text.secondary">{receiptDate}</Typography>
            </Stack>

            <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>This acknowledges your request. Staff must verify your details and availability and confirm acceptance before dispatch. It is not acceptance or proof of payment.</Alert>

            <Alert severity="success" icon={<Download fontSize="inherit" />} sx={{ borderRadius: 2, mb: 3, fontSize: '.8rem' }}>
              Your receipt download has started. You can download another copy below.
            </Alert>

            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Box sx={{ p: 2, bgcolor: '#FCF8F5', borderRadius: 2, height: '100%', overflowWrap: 'anywhere' }}>
                  <Typography sx={{ fontSize: '.7rem', color: ROSE, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', mb: 1 }}>Delivery details</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{orderReceipt.customerName}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: .75 }}>{orderReceipt.customerPhone}</Typography>
                  <Typography variant="body2" color="text.secondary">{orderReceipt.shippingAddress} {orderReceipt.postalCode ? `(${orderReceipt.postalCode})` : ''}</Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Box sx={{ p: 2, bgcolor: '#FCF8F5', borderRadius: 2, height: '100%' }}>
                  <Typography sx={{ fontSize: '.7rem', color: ROSE, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', mb: 1 }}>Payment details</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{orderReceipt.paymentMethod === 'BANK_TRANSFER' ? orderReceipt.paymentStatus === 'PAID' ? 'Bank transfer — verified' : 'Bank transfer — awaiting payment verification' : orderReceipt.paymentStatus === 'PAID' ? 'Cash on delivery — collection recorded' : 'Cash on delivery — payment pending'}</Typography>
                  <Chip size="small" label={orderReceipt.paymentStatus || 'PENDING_COD'} sx={{ fontSize: '.65rem', mt: 1, mb: 1, bgcolor: '#EDF3EC', color: '#386749', fontWeight: 600, maxWidth: '100%' }} />
                  <Typography variant="body2" color="text.secondary">Order status: {orderReceipt.status}</Typography>
                </Box>
              </Grid>
            </Grid>

            <Box sx={{ py: 2, borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`, mb: 2.5 }}>
              <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>{orderReceipt.productName || product.name}</Typography>
              <SummaryRow label={`Quantity: ${orderReceipt.quantity} · Rs. ${orderReceipt.unitPrice?.toFixed(2)} each`}>
                Rs. {(orderReceipt.unitPrice * orderReceipt.quantity).toFixed(2)}
              </SummaryRow>
            </Box>
            <Stack spacing={1.25}>
              <SummaryRow label="Subtotal">Rs. {orderReceipt.subtotal?.toFixed(2)}</SummaryRow>
              <SummaryRow label="Delivery Charge">{formatDeliveryCharge(orderReceipt.deliveryCharge)}</SummaryRow>
              {orderReceipt.couponCode && <SummaryRow label="Promo code">{orderReceipt.couponCode}{orderReceipt.couponPercentage != null ? ` (${orderReceipt.couponPercentage}%)` : ''}</SummaryRow>}
              {orderReceipt.couponDiscount > 0 && <SummaryRow label="Promo savings" highlight>− Rs. {orderReceipt.couponDiscount.toFixed(2)}</SummaryRow>}
              {orderReceipt.bankTransferDiscount > 0 && <SummaryRow label="Bank transfer (5% off items)" highlight>− Rs. {orderReceipt.bankTransferDiscount.toFixed(2)}</SummaryRow>}
              <Divider />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1, fontWeight: 600, color: ROSE }}>
                <span>Total</span><span>Rs. {orderReceipt.totalAmount?.toFixed(2)}</span>
              </Box>
              {orderReceipt.discountAmount > 0 && <>
                <SummaryRow label="Savings included" highlight>Rs. {orderReceipt.discountAmount.toFixed(2)}</SummaryRow>
                <Typography variant="caption" color="text.secondary">All savings are already reflected in your total.</Typography>
              </>}
            </Stack>
          </Box>

          {orderReceipt.paymentMethod === 'BANK_TRANSFER' && <BankTransferDetails orderId={orderReceipt.orderId} amount={orderReceipt.totalAmount} />}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2, justifyContent: 'flex-end' }}>
            <Button variant="outlined" startIcon={<Download />} onClick={() => generateAndDownloadSlip(orderReceipt)} sx={{ borderColor: BORDER, color: ROSE, minHeight: 44 }}>Download receipt</Button>
            <Button variant="outlined" startIcon={<Print />} onClick={handlePrint} sx={{ borderColor: BORDER, color: ROSE, minHeight: 44 }}>Print</Button>
            <Button variant="contained" onClick={onClose} sx={{ bgcolor: ROSE, boxShadow: 'none', minHeight: 44, '&:hover': { bgcolor: '#74263D', boxShadow: 'none' } }}>Continue shopping</Button>
          </Stack>
        </DialogContent>
      ) : (
        <Box component="form" onSubmit={handleSubmitOrder} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <DialogContent sx={{ p: { xs: 2, sm: 3 }, minHeight: 0 }}>
            {errorMessage && <Alert ref={errorRef} tabIndex={-1} severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setErrorMessage('')}>{errorMessage}</Alert>}
            {retryWarning && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>{retryWarning}</Alert>}
            {priceChanged && <Button type="button" variant="outlined" disabled={loading} onClick={refreshProduct} sx={{ mb: 2 }}>Refresh product and review total</Button>}

            <Box sx={{ ...panelSx, mb: 2.5, display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 2 } }}>
              <Box sx={{ width: { xs: 64, sm: 80 }, height: { xs: 76, sm: 90 }, flexShrink: 0, bgcolor: '#FCF8F5', borderRadius: 2, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                {product.imageUrl ? <Box component="img" src={resolveImageUrl(product.imageUrl)} alt={product.name} decoding="async" sx={{ width: '100%', height: '100%', objectFit: 'contain', p: .75 }} /> : <ShoppingBag sx={{ color: '#B8A49D', fontSize: 28 }} />}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: '.65rem', color: ROSE, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{product.brand || 'SEKKIN.LK'}{(typeof product.category === 'string' ? product.category : product.category?.name) ? ` / ${typeof product.category === 'string' ? product.category : product.category.name}` : ''}</Typography>
                <Typography sx={{ mt: .5, fontSize: { xs: '.85rem', sm: '.95rem' }, fontWeight: 600, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{product.name}</Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: .5, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <Typography sx={{ fontSize: '.9rem', color: ROSE, fontWeight: 600 }}>Rs. {unitPrice.toLocaleString()}</Typography>
                  {product.discountPrice && product.discountPrice < product.price ? <Typography component="span" sx={{ color: '#857570', fontSize: '.75rem', textDecoration: 'line-through' }}>Rs. {product.price?.toLocaleString()}</Typography> : null}
                </Stack>
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.35fr) minmax(0, 1fr)' }, gap: 2.5, alignItems: 'start' }}>
              <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                <Box component="section" aria-labelledby="checkout-delivery-heading" sx={panelSx}>
                  <Typography id="checkout-delivery-heading" component="h3" sx={{ fontSize: '1rem', fontWeight: 600, mb: .5 }}>01. Delivery details</Typography>
                  <Typography sx={{ fontSize: '.76rem', color: '#726661', mb: 3 }}>Let us know where your order should arrive.</Typography>
                  <DeliveryDetailsFields value={details} onChange={setDetails} disabled={loading} idPrefix="direct-checkout" payzy={paymentMethod === 'PAYZY'} />
                </Box>

                <Box component="section" aria-labelledby="checkout-payment-heading" sx={panelSx}>
                  <Typography id="checkout-payment-heading" component="h3" sx={{ fontSize: '1rem', fontWeight: 600, mb: 2 }}>02. Payment method</Typography>
                  <PaymentMethodChoice value={paymentMethod} onChange={setPaymentMethod} disabled={loading} estimatedTotal={priceChanged || deliveryFee.loading ? null : baseTotal} />
                  <PolicyLinks />
                </Box>
              </Stack>

              <Box component="section" aria-labelledby="checkout-summary-heading" sx={{ ...panelSx, position: { md: 'sticky' }, top: 0 }}>
                <Typography id="checkout-summary-heading" component="h3" sx={{ fontSize: '1rem', fontWeight: 600, mb: 2.5 }}>Your order</Typography>
                <Stack direction="row" spacing={1} sx={{ mb: 2.5, alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: '.8rem', color: '#726661' }}>Quantity</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', border: `1px solid ${BORDER}`, borderRadius: 2, overflow: 'hidden' }}>
                    <IconButton aria-label="Decrease quantity" size="small" onClick={() => setQty(q => Math.max(1, q - 1))} sx={{ width: 36, height: 36, borderRadius: 0 }}><Remove sx={{ fontSize: 16 }} /></IconButton>
                    <Typography aria-live="polite" sx={{ px: 1, minWidth: 28, textAlign: 'center', fontSize: '.85rem', fontWeight: 600 }}>{qty}</Typography>
                    <IconButton aria-label="Increase quantity" size="small" onClick={() => setQty(q => Math.min(product.stockQuantity || 99, q + 1))} sx={{ width: 36, height: 36, borderRadius: 0 }}><Add sx={{ fontSize: 16 }} /></IconButton>
                  </Box>
                </Stack>
                <Divider sx={{ mb: 2.5 }} />
                <Stack spacing={1.5}>
                  <SummaryRow label={`Subtotal (${qty} ${qty > 1 ? 'items' : 'item'})`}>Rs. {subtotal.toFixed(2)}</SummaryRow>
                  <SummaryRow label="Delivery Charge">{formatDeliveryCharge(deliveryCharge)}</SummaryRow>
                  {couponDiscount > 0 && <SummaryRow label="Coupon savings" highlight>− Rs. {couponDiscount.toFixed(2)}</SummaryRow>}
                  {paymentMethod === 'BANK_TRANSFER' && <SummaryRow label="Bank transfer (5% off items)" highlight>− Rs. {bankPricing.bankTransferDiscount.toFixed(2)}</SummaryRow>}
                </Stack>
                <DeliveryPricingNotice enabled={effectiveDeliveryEnabled} deliveryCharge={deliveryCharge} />

                <Box sx={{ my: 2.5, pt: 2.5, borderTop: `1px solid ${BORDER}` }}>
                  <Typography sx={{ fontSize: '.75rem', color: '#726661', mb: 1.5, display: 'flex', alignItems: 'center', gap: .75 }}><LocalOffer sx={{ fontSize: 15 }} /> Have a discount code?</Typography>
                  <PromoCodeField promotion={promotion} disabled={loading} />
                </Box>
                <Box sx={{ p: 2, bgcolor: '#FCF8F5', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: .5 }}>
                  <Typography sx={{ fontSize: '.75rem', color: '#726661' }}>Estimated total due</Typography>
                  <Typography sx={{ fontSize: { xs: '1.45rem', sm: '1.6rem' }, fontWeight: 600, color: ROSE, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>Rs. {grandTotal.toFixed(2)}</Typography>
                </Box>
                <Typography sx={{ mt: 2, color: '#8C7C76', fontSize: '.68rem', lineHeight: 1.7 }}>{paymentMethod === 'PAYZY' ? 'Payzy opens a hosted checkout. Payment is verified with Payzy before staff accept the order.' : paymentMethod === 'PAYHERE' ? 'PayHere opens a secure hosted checkout. Payment is confirmed via PayHere before staff accept the order.' : paymentMethod === 'BANK_TRANSFER' ? 'Place your order to get its ID, then transfer the discounted total and send your slip on WhatsApp. Dispatch follows bank verification.' : 'Checkout submits a request for staff confirmation. Your request acknowledgement downloads when received. COD is collected on delivery.'}</Typography>
              </Box>
            </Box>
          </DialogContent>

          <DialogActions sx={{ p: { xs: 2, sm: 2.5 }, bgcolor: 'white', borderTop: `1px solid ${BORDER}`, flexShrink: 0, display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, alignItems: 'stretch', justifyContent: 'space-between', gap: 1, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
            <Button onClick={onClose} disabled={loading} sx={{ color: '#726661', minHeight: { xs: 36, sm: 46 }, fontSize: '.8rem' }}>Continue shopping</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={loading || priceChanged || deliveryFee.loading}
              aria-busy={loading || deliveryFee.loading}
              startIcon={loading ? <CircularProgress size={17} color="inherit" /> : undefined}
              endIcon={!loading ? <ArrowForward sx={{ fontSize: 18 }} /> : undefined}
              sx={{ bgcolor: ROSE, color: 'white', fontSize: '.82rem', px: { xs: 2, sm: 3 }, minHeight: 46, borderRadius: 2.5, boxShadow: 'none', '&:hover': { bgcolor: '#74263D', boxShadow: 'none' } }}
            >
              {loading ? 'Preparing checkout…' : paymentMethod === 'PAYZY' ? `Continue to Payzy · Rs. ${grandTotal.toFixed(2)}` : paymentMethod === 'PAYHERE' ? `Continue to PayHere · Rs. ${grandTotal.toFixed(2)}` : paymentMethod === 'BANK_TRANSFER' ? `Place bank transfer order · Rs. ${grandTotal.toFixed(2)}` : `Place COD order · Rs. ${grandTotal.toFixed(2)}`}
            </Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
}
