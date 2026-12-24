import { Box, Button, Typography } from '@mui/material';
import { WhatsApp } from '@mui/icons-material';
import { bankTransferAccount, bankTransferSlipHref } from '../content/bankTransfer';
import bankTransferLogo from '../assets/payment-methods/bank-transfer.svg';

export default function BankTransferDetails({ orderId = null, amount = null }) {
  const slipHref = bankTransferSlipHref(orderId);
  return <Box sx={{ mt: 1.5, p: { xs: 1.5, sm: 2 }, border: '1px solid #DDE8DA', borderRadius: 2, bgcolor: '#F6FAF5', textAlign: 'left' }}>
    <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: '#416449', fontSize: '.8rem', fontWeight: 700, mb: 1 }}>
      <Box component="img" src={bankTransferLogo} alt="" aria-hidden="true" sx={{ width: 20, height: 20 }} /> Bank transfer · 5% off items
    </Typography>
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 1.5, rowGap: 0.5, m: 0, fontSize: '.76rem', '& dt': { color: '#6D7269' }, '& dd': { m: 0, fontWeight: 600, color: '#302E2B', overflowWrap: 'anywhere' } }}>
      <dt>Account name</dt><dd>{bankTransferAccount.name}</dd>
      <dt>Account number</dt><dd>{bankTransferAccount.number}</dd>
      <dt>Bank</dt><dd>{bankTransferAccount.bank}</dd>
      {orderId && <><dt>Transfer reference</dt><dd>{orderId}</dd></>}
      {amount != null && <><dt>Amount to transfer</dt><dd>Rs. {Number(amount).toFixed(2)}</dd></>}
    </Box>
    <Typography sx={{ mt: 1.25, color: '#5E665E', fontSize: '.7rem', lineHeight: 1.6 }}>
      {orderId
        ? 'Use the order ID as the transfer reference. After paying, open WhatsApp and attach the transfer receipt from your bank. This order acknowledgement is not a payment slip. Dispatch follows bank verification.'
        : 'Place your order first to receive its ID. Then use that ID as the transfer reference and send your bank payment slip on WhatsApp. Dispatch follows bank verification.'}
    </Typography>
    {slipHref && <Button component="a" href={slipHref} target="_blank" rel="noopener noreferrer" variant="contained" startIcon={<WhatsApp />} sx={{ mt: 1.5, minHeight: 44, bgcolor: '#416449', '&:hover': { bgcolor: '#34543A' } }}>
      Upload payment slip via WhatsApp
    </Button>}
  </Box>;
}
