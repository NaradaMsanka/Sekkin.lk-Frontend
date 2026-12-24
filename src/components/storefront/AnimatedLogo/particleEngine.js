import * as THREE from 'three';
import vertexShader from './shaders/vertex.glsl?raw';
import fragmentShader from './shaders/fragment.glsl?raw';
import { logoMotion } from './animationConfig';

const clamp01 = value => Math.max(0, Math.min(1, value));
const ease = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };

function sampleLogo(image) {
  const canvas = document.createElement('canvas');
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || !width || !height) return null;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height).data;
  const goldPixels = [];

  // The source is the original black logo image. Keep only its gold pixels;
  // the arch stays the real, sharp image underneath the transparent canvas.
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const red = pixels[offset];
    const green = pixels[offset + 1];
    const blue = pixels[offset + 2];
    if (pixels[offset + 3] > 100 && red > 58 && green > 38 &&
      red > blue * 1.1 && green > blue * 1.04 && red + green + blue > 180) {
      goldPixels.push(offset / 4);
    }
  }
  return goldPixels.length ? { pixels, goldPixels, width, height } : null;
}

function buildParticles(sample) {
  const lowPower = (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);
  const count = window.matchMedia('(max-width: 899px)').matches
    ? logoMotion.mobileParticles
    : lowPower ? logoMotion.lowPowerParticles : logoMotion.desktopParticles;
  const fields = {
    position: new Float32Array(count * 3),
    aStart: new Float32Array(count * 3),
    aColor: new Float32Array(count * 3),
    aSeed: new Float32Array(count),
    aSize: new Float32Array(count),
    aDelay: new Float32Array(count),
    aDepth: new Float32Array(count),
    aLayer: new Float32Array(count),
  };
  let randomState = 0x51e77a;
  const random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const aspect = sample.width / sample.height;

  for (let index = 0; index < count; index += 1) {
    const pixel = sample.goldPixels[Math.floor(random() * sample.goldPixels.length)];
    const x = pixel % sample.width;
    const y = Math.floor(pixel / sample.width);
    const offset = pixel * 4;
    const point = index * 3;
    const originalX = (x / sample.width - 0.5) * aspect;
    const originalY = 0.5 - y / sample.height;
    const seed = random();
    const angle = random() * Math.PI * 2;
    const scatter = 0.015 + random() * 0.06;
    const normalizedX = x / sample.width;
    const normalizedY = y / sample.height;
    // The illustration, wordmark and tagline occupy distinct areas of this source image.
    const layer = normalizedY >= 0.85 ? 4 : normalizedY >= 0.7 ? 3
      : normalizedY < 0.25 && normalizedX > 0.35 && normalizedX < 0.67 ? 0
        : normalizedX < 0.53 ? 1 : 2;

    fields.position[point] = originalX;
    fields.position[point + 1] = originalY;
    fields.position[point + 2] = 0;
    fields.aStart[point] = originalX + Math.cos(angle) * scatter;
    fields.aStart[point + 1] = originalY + Math.sin(angle) * scatter;
    fields.aStart[point + 2] = (random() - 0.5) * 0.06;
    fields.aColor[point] = sample.pixels[offset] / 255;
    fields.aColor[point + 1] = sample.pixels[offset + 1] / 255;
    fields.aColor[point + 2] = sample.pixels[offset + 2] / 255;
    fields.aSeed[index] = seed;
    fields.aSize[index] = 0.9 + random() * 1.25;
    fields.aDepth[index] = (random() - 0.5) * 0.018;
    fields.aLayer[index] = layer;
    fields.aDelay[index] = layer === 0 ? 0.02 + random() * 0.2
      : layer === 1 ? 0.05 + random() * 0.27
        : layer === 2 ? 0.16 + random() * 0.27
          : layer === 3 ? 0.53 + random() * 0.19 : 0.72 + random() * 0.06;
  }

  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(fields)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(values, name === 'position' || name === 'aStart' || name === 'aColor' ? 3 : 1));
  }
  return geometry;
}

export async function createParticleLogo(container, image) {
  await image.decode();
  const sample = sampleLogo(image);
  if (!sample) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const geometry = buildParticles(sample);
  const uniforms = {
    uTime: { value: 0 },
    uFormationProgress: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uPointerVelocity: { value: 0 },
    uHoverStrength: { value: 0 },
    uInteractionRadius: { value: 0.28 },
    uRippleAmplitude: { value: logoMotion.rippleAmplitude },
    uRippleFrequency: { value: logoMotion.rippleFrequency },
    uRepulsionStrength: { value: logoMotion.repulsion },
    uNoiseStrength: { value: logoMotion.curl },
    uParticleSize: { value: logoMotion.particleSize },
    uRestoreProgress: { value: 1 },
    uRippleAge: { value: 10 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uEntranceOpacity: { value: 0 },
    uHoverOpacity: { value: 0.85 },
    uLightSweep: { value: -2 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true,
    depthTest: false, depthWrite: false, blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  const scene = new THREE.Scene();
  scene.add(points);
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
  camera.position.z = 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, logoMotion.maxPixelRatio));
  renderer.setClearColor(0x000000, 0);

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'absolute', inset: '0', width: '100%', height: '100%',
    pointerEvents: 'none', opacity: '0', transition: 'opacity 120ms ease',
  });
  container.appendChild(canvas);

  let disposed = false;
  let visible = true;
  let contextLost = false;
  let frame = 0;
  let lastFrameAt = 0;
  let elapsed = 0;
  let hover = 0;
  let velocity = 0;
  let pointerInside = false;
  let pointerMovedAt = -Infinity;
  let pointerX = 0;
  let pointerY = 0;
  let pointerAt = 0;
  let rippleAt = -Infinity;
  let touchPulseUntil = 0;

  const resize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.left = -aspect / 2;
    camera.right = aspect / 2;
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(uniforms.uResolution.value);
    uniforms.uInteractionRadius.value = Math.min(logoMotion.interactionRadiusPx, width * 0.35) / height;
  };
  resize();
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(container);
  if (!resizeObserver) window.addEventListener('resize', resize);

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastFrameAt = 0;
  };

  const tick = now => {
    frame = 0;
    if (disposed || !visible || contextLost || document.hidden) return;
    const delta = lastFrameAt ? Math.min((now - lastFrameAt) / 1000, 0.05) : 0;
    lastFrameAt = now;
    elapsed += delta;
    const inEntrance = elapsed < logoMotion.entranceSeconds;
    const moving = pointerInside ? clamp01(1 - (now - pointerMovedAt) / 550) : 0;
    const touchPulse = now < touchPulseUntil ? 0.65 : 0;
    const targetHover = Math.max(moving, touchPulse);
    hover += (targetHover - hover) * (1 - Math.exp(-logoMotion.returnRate * delta));
    velocity *= Math.exp(-5 * delta);

    uniforms.uTime.value = elapsed;
    uniforms.uFormationProgress.value = ease((elapsed - 0.35) / 1.5);
    uniforms.uPointerVelocity.value = velocity;
    uniforms.uHoverStrength.value = hover;
    uniforms.uRestoreProgress.value = 1 - hover;
    uniforms.uRippleAge.value = Math.max(0, (now - rippleAt) / 1000);
    uniforms.uLightSweep.value = elapsed >= 1.75 && elapsed <= 2.2
      ? -0.3 + (elapsed - 1.75) / 0.45 * 1.6 : -2;

    const dustIn = ease(elapsed / 0.35);
    const finish = ease((elapsed - 1.75) / 0.45);
    const entranceOpacity = inEntrance ? dustIn * (1 - finish) : 0;
    uniforms.uEntranceOpacity.value = entranceOpacity;
    const imageEntranceOpacity = elapsed < 0.25 ? 1
      : elapsed < 0.65 ? 1 - 0.78 * ease((elapsed - 0.25) / 0.4)
        : 0.22 + 0.78 * finish;
    image.style.opacity = String(inEntrance ? imageEntranceOpacity : 1);
    const showParticles = entranceOpacity > 0.005 || hover > 0.008;
    canvas.style.opacity = showParticles ? '1' : '0';
    if (showParticles) {
      try { renderer.render(scene, camera); }
      catch {
        contextLost = true;
        image.style.opacity = '1';
        canvas.style.opacity = '0';
        return;
      }
    }

    if (inEntrance || hover > 0.008 || targetHover > 0) frame = requestAnimationFrame(tick);
    else {
      image.style.opacity = '1';
      canvas.style.opacity = '0';
      lastFrameAt = 0;
    }
  };

  const start = () => {
    if (!frame && !disposed && visible && !contextLost && !document.hidden) frame = requestAnimationFrame(tick);
  };

  const pointerPosition = event => {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = clamp01((event.clientX - bounds.left) / bounds.width);
    const y = clamp01((event.clientY - bounds.top) / bounds.height);
    uniforms.uMouse.value.set((x - 0.5) * bounds.width / bounds.height, 0.5 - y);
    const now = performance.now();
    if (pointerAt) velocity = Math.min(1, Math.hypot(x - pointerX, y - pointerY) * 700 / Math.max(16, now - pointerAt));
    pointerX = x;
    pointerY = y;
    pointerAt = now;
    pointerMovedAt = now;
    rippleAt = now;
    container.style.setProperty('--logo-tilt-x', `${(0.5 - y) * 8}deg`);
    container.style.setProperty('--logo-tilt-y', `${(x - 0.5) * 8}deg`);
    start();
  };
  const onPointerMove = event => {
    if (event.pointerType === 'touch') return;
    pointerInside = true;
    pointerPosition(event);
  };
  const onPointerDown = event => {
    pointerPosition(event);
    touchPulseUntil = performance.now() + 500;
    start();
  };
  const resetTilt = () => {
    container.style.setProperty('--logo-tilt-x', '0deg');
    container.style.setProperty('--logo-tilt-y', '0deg');
  };
  const onPointerLeave = () => { pointerInside = false; pointerAt = 0; resetTilt(); start(); };
  const onPointerUp = event => { if (event.pointerType === 'touch') resetTilt(); };
  const onVisibility = () => {
    if (document.hidden) stop();
    else start();
  };
  const onContextLost = event => {
    event.preventDefault();
    contextLost = true;
    stop();
    image.style.opacity = '1';
    canvas.style.opacity = '0';
  };
  const onContextRestored = () => { contextLost = false; start(); };

  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  start();

  return {
    setVisible(nextVisible) {
      visible = nextVisible;
      if (visible) { resize(); start(); }
      else {
        stop();
        if (elapsed < logoMotion.entranceSeconds) elapsed = 0;
        image.style.opacity = '1';
        canvas.style.opacity = '0';
      }
    },
    dispose() {
      disposed = true;
      stop();
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', resize);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      image.style.opacity = '1';
      resetTilt();
      canvas.remove();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
