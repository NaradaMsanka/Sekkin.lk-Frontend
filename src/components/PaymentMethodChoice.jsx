import { useEffect, useState } from 'react';
import { Alert, Box, Chip, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import {
  CalendarMonthOutlined,
  CreditCardOutlined,
  LocalShippingOutlined,
  LockOutlined,
} from '@mui/icons-material';
import api from '../services/api';
import { getSessionSnapshot } from '../services/checkoutAuth';
import { payhereAvailabilityForSession } from '../services/payhereCheckout';
import { payzyAvailabilityForSession } from '../services/payzyAvailability';
import useSessionToken from '../services/useSessionToken';

const ROSE = '#8F344D';
const BORDER = '#E6DBD3';

function MethodCard({
  value,
  selected,
  disabled,
  icon,
  title,
  badge,
  badgeTone = 'neutral',
  description,
  tags = [],
}) {
  const badgeStyles = badgeTone === 'sandbox'
    ? { bgcolor: '#FFF4E5', color: '#8A5300', border: '1px solid #F2D3A0' }
    : badgeTone === 'accent'
      ? { bgcolor: '#F8EEF1', color: ROSE, border: '1px solid #EBD3DB' }
      : { bgcolor: '#F6EFEA', color: '#6E5A52', border: '1px solid #EAE0D9' };

  return (
    <Box
      component="label"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: { xs: 1.25, sm: 1.5 },
        p: { xs: 1.75, sm: 2 },
        borderRadius: '14px',
        border: selected ? `1.5px solid ${ROSE}` : `1px solid ${BORDER}`,
        bgcolor: disabled ? '#FAF6F3' : selected ? '#FDF8FA' : '#FFFFFF',
        boxShadow: selected ? '0 4px 16px rgba(143, 52, 77, 0.08)' : 'none',
        opacity: disabled ? 0.58 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease',
        '&:hover': disabled || selected ? {} : {
          borderColor: '#C9A9B2',
          bgcolor: '#FFFCFB',
        },
        '&:focus-within': {
          outline: `2px solid ${ROSE}`,
          outlineOffset: 2,
        },
      }}
    >
      <Radio
        value={value}
        disabled={disabled}
        size="small"
        sx={{
          p: 0.25,
          mt: 0.35,
          color: '#A58E87',
          '&.Mui-checked': { color: ROSE },
        }}
      />
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 36,
          height: 36,
          flexShrink: 0,
          borderRadius: '10px',
          bgcolor: selected ? '#F5E4EA' : '#F7F1ED',
          color: selected ? ROSE : '#7C655D',
          transition: 'background-color 180ms ease, color 180ms ease',
        }}
      >
        {icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', mb: 0.4 }}
        >
          <Typography
            variant="body2"
            sx={{ fontWeight: 600, color: '#322A2B', fontSize: '.88rem', lineHeight: 1.35 }}
          >
            {title}
          </Typography>
          {badge && (
            <Chip
              size="small"
              label={badge}
              sx={{
                height: 22,
                fontSize: '.68rem',
                fontWeight: 600,
                letterSpacing: '.01em',
                '& .MuiChip-label': { px: 1 },
                ...badgeStyles,
              }}
            />
          )}
        </Stack>
        <Typography
          variant="caption"
          sx={{ display: 'block', color: '#726661', fontSize: '.76rem', lineHeight: 1.6 }}
        >
          {description}
        </Typography>
        {tags.length > 0 && (
          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.1 }}>
            {tags.map(tag => (
              <Box
                key={tag}
                component="span"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  px: 0.9,
                  py: 0.25,
                  borderRadius: '6px',
                  border: '1px solid #EAE0D9',
                  bgcolor: '#FFFFFF',
                  color: '#5C4D48',
                  fontSize: '.66rem',
                  fontWeight: 600,
                  letterSpacing: '.03em',
                  lineHeight: 1.4,
                }}
              >
                {tag}
              </Box>
            ))}
          </Stack>
        )}
      </Box>
    </Box>
  );
}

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

  return (
    <Box>
      <RadioGroup
        value={effectiveValue}
        onChange={event => {
          const next = event.target.value;
          if (next === 'COD' || (next === 'PAYZY' && payzyAvailable) || (next === 'PAYHERE' && payhereAvailable)) {
            onChange(next);
          }
        }}
        aria-label="Payment method"
      >
        <Stack spacing={1.5}>
          <MethodCard
            value="COD"
            selected={effectiveValue === 'COD'}
            disabled={disabled}
            icon={<LocalShippingOutlined sx={{ fontSize: 19 }} />}
            title="Cash on delivery"
            badge="Pay on arrival"
            description="Pay in cash to the courier when your order is delivered to your doorstep."
          />

          <MethodCard
            value="PAYHERE"
            selected={effectiveValue === 'PAYHERE'}
            disabled={disabled || !payhereAvailable}
            icon={<CreditCardOutlined sx={{ fontSize: 19 }} />}
            title="PayHere online payment"
            badge={
              payhereSandbox === true ? 'Sandbox'
                : payhereAvailable ? 'Cards & Wallets'
                  : 'Unavailable'
            }
            badgeTone={payhereSandbox === true ? 'sandbox' : payhereAvailable ? 'accent' : 'neutral'}
            description={
              payhereSandbox === true
                ? 'PayHere sandbox test checkout. Verified for testing only, not live fulfilment.'
                : payhereSandbox === false
                  ? 'Pay instantly and securely via card, mobile wallet, or Sri Lankan online banking.'
                  : 'Online card & wallet checkout is currently unavailable.'
            }
            tags={payhereAvailable ? ['VISA', 'Mastercard', 'FriMi', 'Genie', 'Bank'] : []}
          />

          <MethodCard
            value="PAYZY"
            selected={effectiveValue === 'PAYZY'}
            disabled={disabled || !payzyAvailable}
            icon={<CalendarMonthOutlined sx={{ fontSize: 19 }} />}
            title="Payzy online payment"
            badge={
              testMode === 'on' ? 'Sandbox'
                : payzyAvailable ? 'Installments'
                  : 'Unavailable'
            }
            badgeTone={testMode === 'on' ? 'sandbox' : payzyAvailable ? 'accent' : 'neutral'}
            description={
              testMode === 'on'
                ? 'Payzy sandbox test checkout. Verified for testing only, not live fulfilment.'
                : testMode === 'off'
                  ? 'Pay in flexible installments with your Payzy account.'
                  : 'Payzy installment checkout is currently unavailable.'
            }
            tags={payzyAvailable ? ['Payzy', 'Buy Now, Pay Later'] : []}
          />
        </Stack>
      </RadioGroup>

      {(effectiveValue === 'PAYHERE' || effectiveValue === 'PAYZY') && (
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 1.5, px: 0.5, color: '#7D6D67' }}>
          <LockOutlined sx={{ fontSize: 14, flexShrink: 0, color: ROSE }} />
          <Typography variant="caption" sx={{ fontSize: '.72rem', lineHeight: 1.5 }}>
            Encrypted hosted checkout — Sekkin.lk never stores your card details.
          </Typography>
        </Stack>
      )}

      {checksSettled && !payhereAvailable && !payzyAvailable && (
        <Alert severity="info" sx={{ mt: 1.5, borderRadius: 2.5, fontSize: '.75rem' }}>
          Online checkout is temporarily unavailable. Cash on delivery is available now.
        </Alert>
      )}
    </Box>
  );
}
