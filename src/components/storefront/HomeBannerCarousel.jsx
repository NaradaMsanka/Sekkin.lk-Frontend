import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Box, IconButton, Stack, useMediaQuery } from '@mui/material';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';
import { API, resolveImageUrl } from '../../services/api';

const initialBanners = [
  { id: 'initial-payments', imageUrl: '/banners/payment-options.webp', altText: 'Sekkin.lk payment options and supported card brands' },
  { id: 'initial-beauty', imageUrl: '/banners/beauty-brands.webp', altText: 'Beauty and skincare brands available at Sekkin.lk' },
];
const ROTATION_MS = 6000;

export default function HomeBannerCarousel() {
  const [banners, setBanners] = useState(initialBanners);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [timerEpoch, setTimerEpoch] = useState(0);
  const touchStart = useRef(null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API}/store/banners`, { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          const publishedBanners = data.filter(item => item?.id != null && typeof item.imageUrl === 'string' && item.imageUrl);
          setBanners(publishedBanners);
          setActive(0);
        }
      })
      .catch(() => {
        // Bundled starting banners keep the homepage usable during a backend outage.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (banners.length < 2 || paused || reduceMotion) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive(index => (index + 1) % banners.length);
    }, ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [banners.length, paused, reduceMotion, timerEpoch]);

  const show = index => {
    setActive((index + banners.length) % banners.length);
    setTimerEpoch(value => value + 1);
  };

  if (!banners.length) return null;

  return (
    <Box
      component="div"
      className="hero-banner-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Homepage banners"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}
      onTouchStart={event => { touchStart.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={event => {
        if (touchStart.current == null) return;
        const distance = event.changedTouches[0]?.clientX - touchStart.current;
        touchStart.current = null;
        if (Math.abs(distance || 0) > 45) show(active + (distance < 0 ? 1 : -1));
      }}
      sx={{ width: '100%', minWidth: 0 }}
    >
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: 2, md: 3 }, bgcolor: '#F1E9E4', aspectRatio: { xs: '16 / 9', sm: '2060 / 763' }, boxShadow: '0 12px 34px rgba(49, 28, 32, .09)' }}>
        {banners.map((banner, index) => (
          <Box key={banner.id} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${banners.length}`} aria-hidden={index !== active}
            sx={{ position: 'absolute', inset: 0, opacity: index === active ? 1 : 0, visibility: index === active ? 'visible' : 'hidden', transition: reduceMotion ? 'none' : 'opacity 450ms ease', bgcolor: index % 2 ? '#F1F1F0' : '#17120F' }}>
            <Box component="picture" sx={{ display: 'block', width: '100%', height: '100%' }}>
              {banner.mobileImageUrl && <source media="(max-width: 899px)" srcSet={resolveImageUrl(banner.mobileImageUrl)} />}
              <Box component="img" className="hero-banner-carousel__image" data-active={index === active} src={resolveImageUrl(banner.imageUrl)} alt={banner.altText || ''} loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'low'} decoding="async"
                sx={{ width: '100%', height: '100%', display: 'block', objectFit: { xs: banner.mobileImageUrl ? 'cover' : 'contain', md: 'cover' } }} />
            </Box>
          </Box>
        ))}
        {banners.length > 1 && (
          <>
            <IconButton aria-label="Previous banner" onClick={() => show(active - 1)} sx={{ position: 'absolute', left: { xs: 6, md: 16 }, top: '50%', transform: 'translateY(-50%)', bgcolor: 'rgba(255,255,255,.88)', color: '#352A2B', '&:hover': { bgcolor: 'white' } }}><ChevronLeft /></IconButton>
            <IconButton aria-label="Next banner" onClick={() => show(active + 1)} sx={{ position: 'absolute', right: { xs: 6, md: 16 }, top: '50%', transform: 'translateY(-50%)', bgcolor: 'rgba(255,255,255,.88)', color: '#352A2B', '&:hover': { bgcolor: 'white' } }}><ChevronRight /></IconButton>
          </>
        )}
      </Box>
      {banners.length > 1 && (
        <Stack direction="row" justifyContent="center" spacing={1} sx={{ pt: 1.75 }}>
          {banners.map((banner, index) => (
            <Box component="button" key={banner.id} type="button" aria-label={`Show banner ${index + 1}`} aria-current={active === index ? 'true' : undefined} onClick={() => show(index)}
              sx={{ width: active === index ? 24 : 9, height: 9, p: 0, border: 0, borderRadius: 6, bgcolor: active === index ? '#8F344D' : '#D7C8C3', cursor: 'pointer', transition: 'width 200ms ease', '&:focus-visible': { outline: '2px solid #8F344D', outlineOffset: 3 } }} />
          ))}
        </Stack>
      )}
    </Box>
  );
}
