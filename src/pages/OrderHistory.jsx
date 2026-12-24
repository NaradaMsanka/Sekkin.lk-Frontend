import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatDeliveryCharge } from '../content/delivery';
import { ORDER_SORT_OPTIONS, sortOrders } from '../services/orderSort';
import {
  Container, Typography, Box, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, Button,
  Skeleton, Alert, Stack, Card, CardContent, FormControl,
  InputLabel, MenuItem, Select
} from '@mui/material';
import { History, ShoppingBag, Refresh, ReceiptLong } from '@mui/icons-material';
import BankTransferDetails from '../components/BankTransferDetails';

const STATUS_CONFIG = {
  PENDING:    { color: 'warning',  label: 'Pending' },
  PROCESSING: { color: 'info',     label: 'Processing' },
  SHIPPED:    { color: 'primary',  label: 'Shipped' },
  DELIVERED:  { color: 'success',  label: 'Delivered' },
  CANCELLED:  { color: 'error',    label: 'Cancelled' },
};

export default function OrderHistory() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [request, setRequest] = useState(0);
  const [sortBy, setSortBy] = useState('newest');
  const navigate = useNavigate();

  const fetchOrders = () => {
    setLoading(true);
    setError('');
    setRequest(value => value + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/orders', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOrders(data);
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.response?.status === 401) navigate('/login');
        else setError('Failed to load orders.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [navigate, request]);

  const totalSpent = orders
    .filter(o => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  const sortedOrders = useMemo(() => sortOrders(orders, sortBy), [orders, sortBy]);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: 4 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <History sx={{ fontSize: 32, color: 'primary.main' }} />
          <Typography variant="h4" fontWeight={700}>My Orders</Typography>
        </Stack>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: { xs: 'space-between', sm: 'flex-end' } }}>
          <FormControl size="small" sx={{ minWidth: 185 }}>
            <InputLabel id="my-orders-sort-label">Sort by</InputLabel>
            <Select
              labelId="my-orders-sort-label"
              id="my-orders-sort"
              label="Sort by"
              value={sortBy}
              onChange={event => setSortBy(event.target.value)}
            >
              {ORDER_SORT_OPTIONS.map(option => (
                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button startIcon={<Refresh />} onClick={fetchOrders} variant="outlined" size="small" sx={{ minHeight: 40 }}>Refresh</Button>
        </Stack>
      </Stack>

      {/* Stats Cards */}
      {!loading && orders.length > 0 && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={4}>
          {[
            { label: 'Total Orders', value: orders.length, color: 'primary.main' },
            { label: 'Order value', value: `Rs. ${totalSpent.toFixed(2)}`, color: 'secondary.main' },
            { label: 'Delivered', value: orders.filter(o => o.status === 'DELIVERED').length, color: 'success.main' },
          ].map(stat => (
            <Card key={stat.label} elevation={0} sx={{ flex: 1, border: '1px solid', borderColor: 'divider' }}>
              <CardContent sx={{ py: 2 }}>
                <Typography variant="body2" color="text.secondary">{stat.label}</Typography>
                <Typography variant="h5" fontWeight={700} sx={{ color: stat.color }}>{stat.value}</Typography>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {loading ? (
        <Stack spacing={2}>
          {[1,2,3].map(i => <Skeleton key={i} variant="rectangular" height={60} sx={{ borderRadius: 2 }} />)}
        </Stack>
      ) : orders.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 10 }}>
          <ReceiptLong sx={{ fontSize: 80, color: 'divider', mb: 2 }} />
          <Typography variant="h5" fontWeight={600} gutterBottom>No orders yet</Typography>
          <Typography color="text.secondary" mb={4}>Start shopping to see your orders here</Typography>
          <Button variant="contained" size="large" startIcon={<ShoppingBag />} onClick={() => navigate('/')}>
            Shop Now
          </Button>
        </Box>
      ) : (
        <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'background.default' }}>
                {['Order ID', 'Date', 'Shipping Address', 'Total', 'Fulfilment', 'Payment'].map(h => (
                  <TableCell key={h} sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedOrders.map(order => {
                const s = STATUS_CONFIG[order.status] || { color: 'default', label: order.status };
                return (
                  <TableRow key={order.id} hover sx={{ '&:last-child td': { border: 0 } }}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} color="primary">#{order.id}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {order.orderDate ? new Date(order.orderDate).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="body2" noWrap>{order.shippingAddress}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>Rs. {order.totalAmount?.toFixed(2)}</Typography>
                      {order.paymentMethod === 'BANK_TRANSFER' && Number(order.bankTransferDiscount) > 0 && <Typography variant="caption" sx={{ display: 'block', color: 'success.main' }}>Bank transfer 5% off: Rs. {Number(order.bankTransferDiscount).toFixed(2)}</Typography>}
                      <Typography variant="caption" color="text.secondary">Delivery: {formatDeliveryCharge(order.deliveryCharge)}</Typography>
                      {order.couponCode && <Typography variant="caption" sx={{ display: 'block', color: 'success.main' }}>Promo: {order.couponCode}{order.couponPercentage != null ? ` (${order.couponPercentage}%)` : ''}{order.couponDiscount != null ? ` · saved Rs. ${order.couponDiscount.toFixed(2)}` : ''}</Typography>}
                    </TableCell>
                    <TableCell>
                      <Chip label={s.label} color={s.color} size="small" sx={{ fontWeight: 600 }} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {order.paymentMethod === 'PAYZY' ? 'Payzy online' : order.paymentMethod === 'PAYHERE' ? 'PayHere online' : order.paymentMethod === 'BANK_TRANSFER' ? 'Bank transfer' : 'Cash on delivery'}
                      </Typography>
                      <Typography variant="caption" color={order.paymentStatus === 'PAID' ? 'success.main' : 'text.secondary'}>
                        {order.paymentStatus === 'PENDING_COD' ? 'Due on delivery' :
                          order.paymentStatus === 'REQUIRES_VERIFICATION' ? 'Awaiting verification' :
                            order.paymentStatus === 'REVIEW' ? 'Payment needs manual review' :
                              order.paymentStatus === 'PENDING' && order.paymentMethod === 'PAYZY' ? 'Awaiting Payzy confirmation' :
                                order.paymentStatus === 'PENDING' && order.paymentMethod === 'PAYHERE' ? 'Awaiting PayHere confirmation' :
                                order.paymentStatus === 'PENDING' && order.paymentMethod === 'BANK_TRANSFER' ? 'Awaiting bank transfer verification' :
                                  order.paymentStatus === 'PAID' ? 'Verified paid' :
                                    order.paymentStatus === 'CHARGEDBACK' ? 'Payment charged back' :
                                      order.paymentStatus === 'FAILED' ? 'Payment failed' :
                                        order.paymentStatus === 'CANCELLED' ? 'Payment cancelled' :
                                          order.paymentStatus || 'Status unavailable'}
                      </Typography>
                      {order.paymentMethod === 'PAYZY' && order.paymentStatus !== 'PAID' &&
                        <Button size="small" sx={{ display: 'block', mt: 0.5, px: 0 }}
                          onClick={() => navigate(`/payment/payzy/return?orderId=${order.id}`)}>Check payment</Button>}
                      {order.paymentMethod === 'PAYHERE' && order.paymentStatus !== 'PAID' &&
                        <Button size="small" sx={{ display: 'block', mt: 0.5, px: 0 }}
                          onClick={() => navigate(`/payment/payhere/return?orderId=${order.id}`)}>Check payment</Button>}
                      {order.paymentMethod === 'BANK_TRANSFER' && order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED' && <Box component="details" sx={{ mt: 1, '& summary': { cursor: 'pointer', color: 'primary.main', fontSize: '.78rem' } }}><Box component="summary">Transfer details &amp; slip</Box><BankTransferDetails orderId={order.id} amount={order.totalAmount} /></Box>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Container>
  );
}
