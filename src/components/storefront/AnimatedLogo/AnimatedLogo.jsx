import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export default function AnimatedLogo() {
  const containerRef = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const image = imageRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!container || !image) return undefined;

    let disposed = false;
    let visible = false;
    let engine = null;
    let loading = false;
    let generation = 0;
    let webglSupported;

    const load = async () => {
      if (loading || engine || !visible || reducedMotion.matches || disposed) return;
      if (webglSupported === undefined) webglSupported = supportsWebGL();
      if (!webglSupported) return;
      loading = true;
      const currentGeneration = generation;
      try {
        const { createParticleLogo } = await import('./particleEngine');
        if (disposed || reducedMotion.matches || currentGeneration !== generation) return;
        const created = await createParticleLogo(container, image);
        if (disposed || reducedMotion.matches || currentGeneration !== generation) created?.dispose();
        else {
          engine = created;
          engine?.setVisible(visible);
        }
      } catch {
        // The original image remains visible if WebGL or image sampling fails.
      } finally {
        loading = false;
      }
    };

    const onMotionChange = () => {
      generation += 1;
      if (reducedMotion.matches) {
        engine?.dispose();
        engine = null;
      } else load();
    };
    reducedMotion.addEventListener('change', onMotionChange);

    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => {
        visible = entries[0]?.isIntersecting ?? false;
        if (visible) load();
        engine?.setVisible(visible);
      }, { rootMargin: '100px 0px', threshold: 0.05 })
      : null;
    if (observer) observer.observe(container);
    else { visible = true; load(); }

    return () => {
      disposed = true;
      generation += 1;
      observer?.disconnect();
      reducedMotion.removeEventListener('change', onMotionChange);
      engine?.dispose();
    };
  }, []);

  return (
    <Box ref={containerRef} className="brand-showcase__mark" sx={{
      position: 'relative', overflow: 'hidden', borderRadius: '100px 100px 12px 12px',
      bgcolor: '#0A0A0A', boxShadow: '14px 24px 40px #664D3E24', aspectRatio: '582 / 687',
    }}>
      <Box ref={imageRef} component="img" src="/logo.png" alt="Sekkin.lk — Beauty, Elegance, Confidence"
        width={582} height={687} fetchPriority="high" decoding="async"
        sx={{ width: '100%', height: 'auto', display: 'block' }} />
    </Box>
  );
}
