import { Alert } from '@mui/material';
import { deliveryNoticeFor, fixedDeliveryCharge } from '../content/delivery';

export default function DeliveryPricingNotice({ enabled = true, deliveryCharge = fixedDeliveryCharge }) {
  const charged = enabled && Number(deliveryCharge) > 0;
  return (
    <Alert severity={charged ? 'info' : 'success'} sx={{ mt: 2, mb: 2, borderRadius: 2, fontSize: '.75rem', overflowWrap: 'anywhere' }}>
      {deliveryNoticeFor(enabled, deliveryCharge)}
    </Alert>
  );
}
