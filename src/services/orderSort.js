const STATUS_RANK = {
  PENDING: 0,
  PROCESSING: 1,
  SHIPPED: 2,
  DELIVERED: 3,
  CANCELLED: 4,
};

export const ORDER_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'total_desc', label: 'Total: High to low' },
  { value: 'total_asc', label: 'Total: Low to high' },
  { value: 'status', label: 'Fulfilment status' },
];

const timestamp = order => {
  const parsed = order?.orderDate ? Date.parse(order.orderDate) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

const orderId = order => Number(order?.id) || 0;
const totalAmount = order => Number(order?.totalAmount) || 0;
const statusRank = order => STATUS_RANK[order?.status] ?? 99;

export function sortOrders(orders, sortBy = 'newest') {
  if (!Array.isArray(orders)) return [];
  const copy = [...orders];
  copy.sort((a, b) => {
    if (sortBy === 'oldest') {
      return (timestamp(a) - timestamp(b)) || (orderId(a) - orderId(b));
    }
    if (sortBy === 'total_desc') {
      return (totalAmount(b) - totalAmount(a)) || (timestamp(b) - timestamp(a)) || (orderId(b) - orderId(a));
    }
    if (sortBy === 'total_asc') {
      return (totalAmount(a) - totalAmount(b)) || (timestamp(b) - timestamp(a)) || (orderId(b) - orderId(a));
    }
    if (sortBy === 'status') {
      return (statusRank(a) - statusRank(b)) || (timestamp(b) - timestamp(a)) || (orderId(b) - orderId(a));
    }
    return (timestamp(b) - timestamp(a)) || (orderId(b) - orderId(a));
  });
  return copy;
}
