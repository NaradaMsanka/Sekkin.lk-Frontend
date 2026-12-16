import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Container, Typography } from '@mui/material';
import api from '../services/api';
import { orderRequests } from '../services/orderRequest';

/** Browser redirects from PayHere are untrusted. Only the authenticated backend status is displayed. */
export default function PayHereReturn({ cancelled = false }) {
  const [params] = useSearchParams();
  const rawId = params.get('orderId');
  const parsedId = Number(rawId);
  const orderId = /^\d{1,18}$/.test(rawId || '') && Number.isSafeInteger(parsedId) && parsedId > 0 ? parsedId : null;
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [polling, setPolling] = useState(Boolean(orderId));

  useEffect(() => {
    if (!orderId) return undefined;
    let active = true;
    let timer;
    let checks = 0;
    const maxChecks = cancelled ? 2 : 10;
    const check = async () => {
      try {
        const { data } = await api.get(`/api/payments/payhere/orders/${orderId}/status`);
        if (!active) return;
        if (data?.orderId !== orderId || typeof data?.paymentStatus !== 'string') {
          throw new Error('Invalid payment status response');
        }
        if (data.paymentStatus === 'PAID') orderRequests.completeOrder(orderId);
        setResult(data);
        setError('');
        checks += 1;
        if (checks < maxChecks && data.paymentStatus === 'PENDING') {
          setPolling(true);
          timer = setTimeout(check, 3000);
        } else {
          setPolling(false);
        }
      } catch (failure) {
        if (!active) return;
        setPolling(false);
        setError(failure.response?.status === 401
          ? 'Please sign in to check your payment.'
          : 'Payment status could not be checked. Your order may still be awaiting PayHere confirmation.');
      }
    };
    check();
    return () => { active = false; clearTimeout(timer); };
  }, [orderId, cancelled]);

  const status = result?.paymentStatus;
  const paid = status === 'PAID';
  const sandboxVerified = status === 'REVIEW' && result?.verificationIssue === 'SANDBOX_PAYMENT_NO_FULFILLMENT';
  const chargedBack = status === 'CHARGEDBACK';
  const stopped = ['FAILED', 'CANCELLED'].includes(status);

  const refreshStatus = async () => {
    if (!orderId || checking) return;
    setChecking(true);
    try {
      const { data } = await api.get(`/api/payments/payhere/orders/${orderId}/status`);
      if (data?.orderId !== orderId || typeof data?.paymentStatus !== 'string') {
        throw new Error('Invalid payment status response');
      }
      if (data.paymentStatus === 'PAID') orderRequests.completeOrder(orderId);
      setResult(data);
      setError('');
    } catch (failure) {
      setError(failure.response?.status === 401
        ? 'Please sign in to check your payment.'
        : 'Could not refresh PayHere payment status right now. Please check My orders in a moment.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 5, md: 9 }, px: 2 }}>
      <Box sx={{ p: { xs: 3, sm: 5 }, border: '1px solid #E6DBD3', borderRadius: '20px', bgcolor: '#FFFDFC' }}>
        <Typography component="h1" sx={{ fontFamily: 'Georgia, serif', fontSize: { xs: '2rem', sm: '2.5rem' }, mb: 2 }}>
          PayHere payment
        </Typography>
        {!orderId ? (
          <Alert severity="warning">No valid order reference was provided. Check My orders for your order.</Alert>
        ) : error ? (
          <Alert severity="warning">{error}</Alert>
        ) : !result || (polling && status === 'PENDING') ? (
          <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <CircularProgress size={22} />
            Confirming payment with PayHere for order #{orderId}…
          </Box>
        ) : paid ? (
          <Alert severity="success">
            Payment for order #{orderId} was verified by PayHere. Staff will prepare your order shortly.
          </Alert>
        ) : sandboxVerified ? (
          <Alert severity="info">
            PayHere sandbox payment for order #{orderId} was verified in sandbox mode. Sandbox payments are recorded for testing and are not marked paid for live fulfilment.
          </Alert>
        ) : chargedBack ? (
          <Alert severity="error">
            Payment for order #{orderId} was marked charged back. Please contact support with your payment reference.
          </Alert>
        ) : stopped ? (
          <Alert severity="warning">
            Payment for order #{orderId} is {status.toLowerCase()}. The order has not been marked paid.
          </Alert>
        ) : status === 'REVIEW' ? (
          <Alert severity="warning">
            Payment for order #{orderId} needs manual review. Please check My orders or contact support with your payment reference. Do not pay again yet.
          </Alert>
        ) : cancelled ? (
          <Alert severity="warning">
            You returned from PayHere before payment completed for order #{orderId}. No payment has been confirmed.
          </Alert>
        ) : (
          <Alert severity="info">
            Payment for order #{orderId} is awaiting PayHere confirmation. Returning to this page is not proof of payment — click Refresh status in a moment or check My orders.
          </Alert>
        )}

        {result?.paymentReference && (
          <Typography variant="body2" sx={{ mt: 2, overflowWrap: 'anywhere' }}>
            Reference: {result.paymentReference}
          </Typography>
        )}
        {result?.payherePaymentId && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, overflowWrap: 'anywhere' }}>
            PayHere payment ID: {result.payherePaymentId}
          </Typography>
        )}
        {result?.payhereMethod && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Payment method: {result.payhereMethod}
          </Typography>
        )}
        {result?.sandbox && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Environment: PayHere sandbox
          </Typography>
        )}
        {result?.verificationIssue && !sandboxVerified && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Verification note: {result.verificationIssue.replaceAll('_', ' ').toLowerCase()}
          </Typography>
        )}

        {orderId && !paid && !sandboxVerified && (
          <Button variant="outlined" onClick={refreshStatus} disabled={checking} sx={{ mt: 3, mr: 1 }}>
            {checking ? 'Checking…' : 'Refresh status'}
          </Button>
        )}
        <Button component={Link} to="/orders" variant="contained" sx={{ mt: 3 }}>
          View my orders
        </Button>
      </Box>
    </Container>
  );
}
