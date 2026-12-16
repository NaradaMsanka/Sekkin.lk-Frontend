import { Link } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { businessPages, isBusinessReady } from '../content/businessPages';

export default function PolicyLinks() {
  return <Box aria-label="Checkout policies" sx={{ mt: 2.5, pt: 2, borderTop: '1px solid #EFE6E1', fontSize: '.74rem', lineHeight: 1.8, color: 'text.secondary' }}>
    <Typography variant="caption" sx={{ display: 'block', color: '#857570', mb: .25 }}>Before placing your order, review our policies:</Typography>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.75, rowGap: 0.25 }}>{[
      ['/terms-and-conditions', 'Terms'], ['/refund-policy', 'Returns'], ['/privacy-policy', 'Privacy'], ['/shipping-policy', 'Delivery'],
    ].map(([to, label]) => <Typography component={Link} key={to} to={to} sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 34, fontSize: 'inherit', fontWeight: 500, color: 'primary.main', textDecorationColor: '#D6B6BF', textUnderlineOffset: 4, '&:hover': { textDecorationColor: 'primary.main' } }}>{label}{!isBusinessReady && !businessPages[to.slice(1)]?.approved ? ' (draft)' : ''}</Typography>)}</Box>
  </Box>;
}
