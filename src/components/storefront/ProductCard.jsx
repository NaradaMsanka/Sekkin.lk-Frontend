import { Link } from 'react-router-dom';
import { Box, Button, Card, Chip, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material';
import { ArrowForward, Check, Favorite, FavoriteBorder, InfoOutlined, ShoppingCart, VisibilityOutlined } from '@mui/icons-material';
import ProductMedia from './ProductMedia';
import payzyLogo from '../../assets/payment-methods/payzy.webp';
import bankTransferLogo from '../../assets/payment-methods/bank-transfer.svg';

const installmentFormatter = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ProductPrice({ product, large = false }) {
  const discounted = product.discountPrice > 0 && product.discountPrice < product.price;
  return (
    <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 1, minHeight: large ? 44 : 32 }}>
      <Typography component="span" sx={{ fontSize: large ? '1.8rem' : { xs: '0.9rem', sm: '1.12rem' }, fontWeight: 600, color: '#302326', fontVariantNumeric: 'tabular-nums' }}>
        Rs. {(discounted ? product.discountPrice : product.price).toLocaleString('en-LK', { maximumFractionDigits: 2 })}
      </Typography>
      {discounted && <Typography component="del" variant="caption" color="text.secondary">Rs. {product.price.toLocaleString('en-LK')}</Typography>}
    </Box>
  );
}

function PayzyInstallment({ product }) {
  const price = Number(product.discountPrice > 0 && product.discountPrice < product.price ? product.discountPrice : product.price);
  if (!Number.isFinite(price) || price <= 0) return null;

  return (
    <Box sx={{ mt: 0.25, mb: 0.5, minWidth: 0 }}>
      <Typography sx={{ color: '#756B68', fontSize: { xs: '0.66rem', sm: '0.74rem' }, lineHeight: 1.45 }}>
        or approx. <Box component="strong" sx={{ color: '#343039', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>4 × Rs. {installmentFormatter.format(price / 4)}</Box>
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 0.5, minHeight: 24 }}>
        <Typography component="span" sx={{ color: '#756B68', fontSize: { xs: '0.66rem', sm: '0.74rem' } }}>with</Typography>
        <Box component="img" src={payzyLogo} alt="Payzy" loading="lazy" decoding="async" sx={{ display: 'block', width: { xs: 54, sm: 66 }, height: 24, objectFit: 'contain' }} />
        <Tooltip title="Estimated installments for this item only. Payzy confirms eligibility, the final payment schedule, and the full checkout amount, including any delivery charges or discounts.">
          <IconButton size="small" aria-label="About the Payzy installment estimate" sx={{ p: 0.25, color: '#756B68', '&:hover': { color: 'primary.main' } }}>
            <InfoOutlined sx={{ fontSize: 15 }} />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

function BankTransferOffer({ product }) {
  return (
    <Tooltip title={`Select bank transfer at checkout to save 5% on ${product.name}, after any promo code. Delivery is not discounted.`}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', alignSelf: 'flex-start', gap: 0.4, maxWidth: '100%', mt: 0.35, color: '#695953' }}>
        <Box component="img" src={bankTransferLogo} alt="" aria-hidden="true" sx={{ width: 18, height: 18, flexShrink: 0 }} />
        <Typography component="span" sx={{ fontSize: { xs: '0.62rem', sm: '0.7rem' }, fontWeight: 500, lineHeight: 1.35 }}>
          Bank transfer: 5% off
        </Typography>
      </Box>
    </Tooltip>
  );
}

export default function ProductCard({ product, list = false, priority = false, wishlisted, onWishlist, onQuickView, onAddToCart, onBuy, cartStatus }) {
  const inStock = product.stockQuantity > 0;
  const discounted = product.discountPrice > 0 && product.discountPrice < product.price;
  const busy = cartStatus === 'loading';
  const added = cartStatus === 'success';

  return (
    <Card component="article" className="store-product-card" variant="outlined"
      sx={{ height: '100%', minWidth: 0, display: 'flex', flexDirection: list ? { xs: 'column', sm: 'row' } : 'column', borderColor: '#E9DFD8', borderRadius: 3, overflow: 'hidden', boxShadow: 'none',
        transition: 'transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease',
        '@media (hover: hover) and (prefers-reduced-motion: no-preference)': { '&:hover': { transform: 'translateY(-4px)', boxShadow: '0 12px 30px #3023260B', borderColor: '#CEB5AA' }, '&:hover .product-media img': { transform: 'scale(1.035)' } } }}>
      <Box sx={{ position: 'relative', flexShrink: 0, width: list ? { xs: '100%', sm: 225 } : '100%' }}>
        <Box component={Link} to={`/product/${product.id}`} aria-label={`View ${product.name}`} sx={{ display: 'block' }}>
          <ProductMedia src={product.imageUrl} alt={product.name} priority={priority} />
        </Box>
        {discounted && <Chip size="small" label={`−${Math.round((1 - product.discountPrice / product.price) * 100)}%`} sx={{ position: 'absolute', left: 12, top: 12, bgcolor: '#FFFDFC', color: '#8F344D', fontWeight: 600, border: '1px solid #E6D7D1' }} />}
        <Box sx={{ position: 'absolute', right: 9, top: 9, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Tooltip title={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}>
            <IconButton aria-label={`${wishlisted ? 'Remove' : 'Save'} ${product.name} ${wishlisted ? 'from' : 'to'} wishlist`} aria-pressed={wishlisted} onClick={() => onWishlist(product.id)} sx={{ bgcolor: '#FFFDFAF5', width: 40, height: 40, border: '1px solid #E9DFD8', '&:hover': { bgcolor: 'white' } }}>
              {wishlisted ? <Favorite className="wishlist-confirmation" fontSize="small" color="primary" /> : <FavoriteBorder fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Quick view">
            <IconButton aria-label={`Quick view ${product.name}`} onClick={() => onQuickView(product)} sx={{ bgcolor: '#FFFDFAF5', width: 40, height: 40, border: '1px solid #E9DFD8', '&:hover': { bgcolor: 'white' } }}>
              <VisibilityOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <Box sx={{ p: { xs: 1, sm: 2.5 }, flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Typography variant="overline" color="text.secondary" sx={{ display: 'block', minHeight: { xs: 20, sm: 25 }, fontSize: { xs: '0.56rem', sm: '0.63rem' }, letterSpacing: '0.12em', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{product.brand || product.category}</Typography>
        <Typography component={Link} to={`/product/${product.id}`} title={product.name} sx={{ color: 'text.primary', textDecoration: 'none', fontSize: { xs: '0.8rem', sm: '0.94rem' }, fontWeight: 500, lineHeight: { xs: 1.4, sm: 1.55 }, height: { xs: '2.25rem', sm: '2.92rem' }, mb: { xs: 1, sm: 1.5 }, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', '&:hover': { color: 'primary.main' } }}>
          {product.name}
        </Typography>
        <ProductPrice product={product} />
        <PayzyInstallment product={product} />
        {inStock && <BankTransferOffer product={product} />}
        <Typography variant="caption" sx={{ minHeight: 28, mt: 0.5, fontSize: { xs: '0.65rem', sm: '0.75rem' }, color: inStock ? '#4F6958' : 'text.secondary' }}>{inStock ? product.skinType || 'Available now' : 'Currently out of stock'}</Typography>
        <Box sx={{ mt: 'auto', pt: { xs: 1, sm: 1.5 }, display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr)', gap: { xs: 0.5, sm: 1 } }}>
          <Tooltip title={added ? 'Added to cart' : 'Add to cart'}>
            <span><Button className={`store-cart-button${added ? ' store-cart-button--added' : ''}`} variant="outlined" onClick={() => onAddToCart(product)} disabled={!inStock || busy} aria-label={`Add ${product.name} to cart`} aria-busy={busy}
              sx={{ minWidth: 44, width: 44, height: 44, p: 0, borderColor: added ? '#C5D5C8' : '#E7CCD4', bgcolor: added ? '#F0F6F0' : '#FCF3F6', color: added ? '#4F6958' : '#B5385C', transition: 'background-color 180ms ease, border-color 180ms ease, transform 180ms ease', '&:hover': { borderColor: '#B5385C', bgcolor: '#F7E6EC' } }}>
              {busy ? <CircularProgress size={18} color="inherit" /> : added ? <Check className="cart-confirmation" fontSize="small" /> : <ShoppingCart sx={{ fontSize: 22 }} />}
            </Button></span>
          </Tooltip>
          <Button className="store-primary-action" variant="contained" disableElevation endIcon={inStock ? <ArrowForward sx={{ fontSize: 17 }} /> : null} onClick={() => onBuy(product)} disabled={!inStock} sx={{ minWidth: 0, minHeight: 44, px: { xs: 0.5, sm: 1.5 }, fontSize: { xs: '0.7rem', sm: '0.8rem' }, whiteSpace: 'nowrap', '& .MuiButton-endIcon': { display: { xs: 'none', sm: 'inherit' } } }}>
            {inStock ? 'Buy now' : <><Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Out of stock</Box><Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Sold out</Box></>}
          </Button>
        </Box>
      </Box>
    </Card>
  );
}
