import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Container, Typography } from '@mui/material';
import api from '../services/api';
import { orderRequests } from '../services/orderRequest';

/** Browser redirects are untrusted. Only the authenticated backend status is displayed. */
export default function PayzyReturn() {
  const [params] = useSearchParams();
  const rawId = params.get('orderId');
  const parsedId = Number(rawId);
  const orderId = /^\d{1,18}$/.test(rawId || '') && Number.isSafeInteger(parsedId) && parsedId > 0 ? parsedId : null;
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [polling, setPolling] = useState(Boolean(orderId));

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    let timer;
    let checks = 0;
    const check = async () => {
      try {
        const { data } = await api.post(`/api/payments/payzy/orders/${orderId}/verify`);
        if (!active) return;
        if (data?.orderId !== orderId || typeof data?.paymentStatus !== 'string') throw new Error('Invalid payment status response');
        if (data.paymentStatus === 'PAID') orderRequests.completeOrder(orderId);
        setResult(data); setError('');
        checks += 1;
        if (checks < 6 && ['PENDING', 'PROCESSING', 'REQUIRES_VERIFICATION'].includes(data.paymentStatus)) {
          setPolling(true);
          timer = setTimeout(check, 5000);
        } else {
          setPolling(false);
        }
      } catch (failure) {
        if (!active) return;
        setPolling(false);
        setError(failure.response?.status === 401 ? 'Please sign in to check your payment.' : 'Payment status could not be checked. Your order may still be awaiting verification.');
      }
    };
    check();
    return () => { active = false; clearTimeout(timer); };
  }, [orderId]);

  const status = result?.paymentStatus;
  const paid = status === 'PAID';
  const testVerified = status === 'REVIEW' && result?.verificationIssue === 'TEST_PAYMENT_NO_FULFILLMENT';
  const stopped = ['FAILED', 'CANCELLED', 'EXPIRED'].includes(status);
  const recheck = async () => {
    if (!orderId || checking) return;
    setChecking(true);
    try {
      const { data } = await api.post(`/api/payments/payzy/orders/${orderId}/verify`);
      if (data?.orderId !== orderId || typeof data?.paymentStatus !== 'string') throw new Error('Invalid payment status response');
      if (data.paymentStatus === 'PAID') orderRequests.completeOrder(orderId);
      setResult(data); setError('');
    } catch {
      setError('Payzy could not be reached right now. The store will keep checking this order.');
    } finally { setChecking(false); }
  };
  return <Container maxWidth="sm" sx={{ py: { xs: 5, md: 9 }, px: 2 }}>
    <Box sx={{ p: { xs: 3, sm: 5 }, border: '1px solid #E6DBD3', borderRadius: '20px', bgcolor: '#FFFDFC' }}>
      <Typography component="h1" sx={{ fontFamily: 'Georgia, serif', fontSize: { xs: '2rem', sm: '2.5rem' }, mb: 2 }}>Payzy payment</Typography>
      {!orderId ? <Alert severity="warning">No valid order reference was provided. Check My orders for your order.</Alert>
        : error ? <Alert severity="warning">{error}</Alert>
          : !result || (polling && ['PENDING', 'PROCESSING'].includes(status))
            ? <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 2 }}><CircularProgress size={22} />Confirming payment with Payzy for order #{orderId}…</Box>
            : paid ? <Alert severity="success">Payment for order #{orderId} was verified by the store.</Alert>
              : testVerified ? <Alert severity="info">Payzy test payment for order #{orderId} was verified in test mode. Test payments are not marked paid for live fulfilment.</Alert>
                : stopped ? <Alert severity="warning">Payment for order #{orderId} is {status.toLowerCase()}. The order has not been marked paid.</Alert>
                  : ['REQUIRES_VERIFICATION', 'REVIEW'].includes(status) ? <Alert severity="warning">Payment for order #{orderId} needs review. Please check My orders or contact support with your payment reference. Do not pay again yet.</Alert>
                    : <Alert severity="info">Payment for order #{orderId} is pending. Please check again later; returning to this page is not proof of payment.</Alert>}
      {result?.paymentReference && <Typography variant="body2" sx={{ mt: 2, overflowWrap: 'anywhere' }}>Reference: {result.paymentReference}</Typography>}
      {result?.verificationIssue && !testVerified && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Reconciliation: {result.verificationIssue.replaceAll('_', ' ').toLowerCase()}</Typography>}
      {orderId && !paid && !testVerified && <Button variant="outlined" onClick={recheck} disabled={checking} sx={{ mt: 3, mr: 1 }}>{checking ? 'Checking…' : 'Verify with Payzy'}</Button>}
      <Button component={Link} to="/orders" variant="contained" sx={{ mt: 3 }}>View my orders</Button>
    </Box>
  </Container>;
}
