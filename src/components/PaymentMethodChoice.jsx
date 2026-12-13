import { useEffect, useState } from 'react';
import { Alert, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import api from '../services/api';
import { getSessionSnapshot } from '../services/checkoutAuth';
import { payzyAvailabilityForSession } from '../services/payzyAvailability';
import useSessionToken from '../services/useSessionToken';

/** The backend decides availability for the current authenticated account. */
export default function PaymentMethodChoice({ value, onChange, disabled = false }) {
  const session = useSessionToken();
  const { token, revision } = session;
  const [checked, setChecked] = useState(null);
  const { available: payzyAvailable, testMode } = payzyAvailabilityForSession(session, checked);

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get('/api/payments/payzy/availability', { signal: controller.signal, timeout: 5000 })
      .then(({ data }) => {
        if (!controller.signal.aborted && getSessionSnapshot() === session) {
          setChecked({ token, revision, available: data?.available === true, testMode: data?.testMode });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && getSessionSnapshot() === session) setChecked({ token, revision, available: false });
      });
    return () => controller.abort();
  }, [token, revision, session]);

  useEffect(() => {
    if (value === 'PAYZY' && !payzyAvailable) onChange('COD');
  }, [value, payzyAvailable, onChange]);

  return <>
    <RadioGroup value={payzyAvailable ? value : 'COD'} onChange={event => {
      if (event.target.value !== 'PAYZY' || payzyAvailable) onChange(event.target.value);
    }} aria-label="Payment method">
      <FormControlLabel value="COD" disabled={disabled} control={<Radio />} label={<>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>Cash on delivery</Typography>
        <Typography variant="caption" color="text.secondary">Pay when your order is delivered.</Typography>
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
    {!payzyAvailable && <Alert severity="info" sx={{ mt: 1.5, borderRadius: 2, fontSize: '.75rem' }}>
      Payzy checkout is temporarily unavailable. Cash on delivery is available now.
    </Alert>}
  </>;
}
