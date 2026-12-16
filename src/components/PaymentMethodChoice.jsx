import { useEffect, useState } from 'react';
import { Alert, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import api from '../services/api';
import { getSessionSnapshot } from '../services/checkoutAuth';
import { payhereAvailabilityForSession } from '../services/payhereCheckout';
import { payzyAvailabilityForSession } from '../services/payzyAvailability';
import useSessionToken from '../services/useSessionToken';

/** The backend decides availability for the current authenticated account. */
export default function PaymentMethodChoice({ value, onChange, disabled = false }) {
  const session = useSessionToken();
  const { token, revision } = session;
  const [payzyChecked, setPayzyChecked] = useState(null);
  const [payhereChecked, setPayhereChecked] = useState(null);
  const { available: payzyAvailable, testMode } = payzyAvailabilityForSession(session, payzyChecked);
  const { available: payhereAvailable, sandbox: payhereSandbox } = payhereAvailabilityForSession(session, payhereChecked);
  const checksSettled = !token || (
    payzyChecked?.token === token && payzyChecked?.revision === revision
    && payhereChecked?.token === token && payhereChecked?.revision === revision
  );

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get('/api/payments/payhere/availability', { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => {
        if (!controller.signal.aborted && getSessionSnapshot() === session) {
          setPayhereChecked({ token, revision, available: data?.available === true, sandbox: data?.sandbox });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && getSessionSnapshot() === session) {
          setPayhereChecked({ token, revision, available: false, sandbox: null });
        }
      });
    api.get('/api/payments/payzy/availability', { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => {
        if (!controller.signal.aborted && getSessionSnapshot() === session) {
          setPayzyChecked({ token, revision, available: data?.available === true, testMode: data?.testMode });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && getSessionSnapshot() === session) {
          setPayzyChecked({ token, revision, available: false });
        }
      });
    return () => controller.abort();
  }, [token, revision, session]);

  useEffect(() => {
    if ((value === 'PAYZY' && !payzyAvailable) || (value === 'PAYHERE' && !payhereAvailable)) {
      onChange('COD');
    }
  }, [value, payzyAvailable, payhereAvailable, onChange]);

  const effectiveValue = (value === 'PAYZY' && payzyAvailable) || (value === 'PAYHERE' && payhereAvailable)
    ? value
    : 'COD';

  return <>
    <RadioGroup value={effectiveValue} onChange={event => {
      const next = event.target.value;
      if (next === 'COD' || (next === 'PAYZY' && payzyAvailable) || (next === 'PAYHERE' && payhereAvailable)) {
        onChange(next);
      }
    }} aria-label="Payment method">
      <FormControlLabel value="COD" disabled={disabled} control={<Radio />} label={<>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>Cash on delivery</Typography>
        <Typography variant="caption" color="text.secondary">Pay when your order is delivered.</Typography>
      </>} />
      <FormControlLabel value="PAYHERE" disabled={disabled || !payhereAvailable} control={<Radio />} label={<>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>PayHere online payment</Typography>
        <Typography variant="caption" color="text.secondary">
          {payhereSandbox === true ? 'PayHere sandbox test payment (Visa, Mastercard, bank transfer, FriMi, Genie). Staff review the result before fulfillment.'
            : payhereSandbox === false ? 'Pay securely by Visa, Mastercard, bank transfer, FriMi, or Genie. This is a real payment.'
              : "Continue to PayHere's hosted checkout when available."}
        </Typography>
      </>} />
      <FormControlLabel value="PAYZY" disabled={disabled || !payzyAvailable} control={<Radio />} label={<>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>Payzy online payment</Typography>
        <Typography variant="caption" color="text.secondary">
          {testMode === 'on' ? 'Payzy sandbox test payment. Staff will review the result before fulfillment.'
            : testMode === 'off' ? 'Payzy live payment. This is a real payment.'
              : "Continue to Payzy's hosted checkout when available."}
        </Typography>
      </>} />
    </RadioGroup>
    {checksSettled && !payhereAvailable && !payzyAvailable && <Alert severity="info" sx={{ mt: 1.5, borderRadius: 2, fontSize: '.75rem' }}>
      Online checkout is temporarily unavailable. Cash on delivery is available now.
    </Alert>}
  </>;
}
