import { useCallback, useEffect, useState } from 'react';
import api from './api';
import { fixedDeliveryCharge } from '../content/delivery';

export const DELIVERY_FEE_EVENT = 'sekkin:delivery-fee-updated';

function normalizeDeliveryFee(data) {
  const enabled = data?.enabled !== false;
  const parsed = Number(data?.deliveryCharge);
  const deliveryCharge = Number.isFinite(parsed) && parsed >= 0
    ? parsed
    : (enabled ? fixedDeliveryCharge : 0);
  return { enabled, deliveryCharge };
}

export default function useDeliveryFee(active = true) {
  const [state, setState] = useState({
    enabled: true,
    deliveryCharge: fixedDeliveryCharge,
    settledVersion: 0,
  });
  const [requestedVersion, setRequestedVersion] = useState(active ? 1 : 0);
  const [prevActive, setPrevActive] = useState(active);

  if (active !== prevActive) {
    setPrevActive(active);
    if (active) setRequestedVersion(version => version + 1);
  }

  useEffect(() => {
    if (!active || requestedVersion === 0) return undefined;
    const controller = new AbortController();
    api.get('/api/store/delivery-fee', { skipAuth: true, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const next = normalizeDeliveryFee(data);
        setState({ ...next, settledVersion: requestedVersion });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState(current => ({ ...current, settledVersion: requestedVersion }));
      });
    return () => controller.abort();
  }, [active, requestedVersion]);

  useEffect(() => {
    const handleUpdate = (event) => {
      if (!event?.detail) return;
      const next = normalizeDeliveryFee(event.detail);
      setState(current => ({ ...current, ...next }));
    };
    window.addEventListener(DELIVERY_FEE_EVENT, handleUpdate);
    return () => window.removeEventListener(DELIVERY_FEE_EVENT, handleUpdate);
  }, []);

  const refresh = useCallback(() => {
    setRequestedVersion(version => version + 1);
  }, []);

  return {
    enabled: state.enabled,
    deliveryCharge: state.deliveryCharge,
    loading: Boolean(active) && requestedVersion > state.settledVersion,
    refresh,
  };
}
