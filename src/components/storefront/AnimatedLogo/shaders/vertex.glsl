attribute vec3 aStart;
attribute vec3 aColor;
attribute float aSeed;
attribute float aSize;
attribute float aDelay;
attribute float aDepth;
attribute float aLayer;

uniform float uTime;
uniform float uFormationProgress;
uniform vec2 uMouse;
uniform float uPointerVelocity;
uniform float uHoverStrength;
uniform float uInteractionRadius;
uniform float uRippleAmplitude;
uniform float uRippleFrequency;
uniform float uRepulsionStrength;
uniform float uNoiseStrength;
uniform float uParticleSize;
uniform float uRestoreProgress;
uniform float uRippleAge;
uniform vec2 uResolution;

varying vec3 vColor;
varying float vLayer;
varying vec2 vLogoUv;
varying float vInteraction;

void main() {
  float formed = smoothstep(aDelay, min(1.0, aDelay + 0.24), uFormationProgress);
  vec3 p = mix(aStart, position, formed);
  p.xy += vec2(cos(uTime * 2.0 + aSeed * 6.28), sin(uTime * 2.0 + aSeed * 6.28))
    * 0.007 * (1.0 - formed);
  p.z += aDepth;

  vec2 delta = position.xy - uMouse;
  float distanceFromPointer = length(delta);
  vec2 radial = delta / max(distanceFromPointer, 0.0001);
  float nearby = exp(-2.0 * pow(distanceFromPointer / max(uInteractionRadius, 0.001), 2.0));
  float force = nearby * uHoverStrength * (1.0 - 0.15 * uRestoreProgress);
  float rippleFront = uRippleAge * 0.28;
  float ripple = sin((distanceFromPointer - rippleFront) * uRippleFrequency)
    * exp(-9.0 * abs(distanceFromPointer - rippleFront))
    * uRippleAmplitude * force;
  float repulsion = uRepulsionStrength * force * (0.45 + 0.55 * uPointerVelocity);
  float curl = sin(uTime * 4.0 + aSeed * 19.0 + distanceFromPointer * 32.0)
    * uNoiseStrength * force;

  p.xy += radial * (repulsion + ripple);
  p.xy += vec2(-radial.y, radial.x) * curl;
  p.z += force * (0.008 + 0.006 * aSeed);

  vColor = aColor;
  vLayer = aLayer;
  vLogoUv = vec2(position.x + 0.5, position.y + 0.5);
  vInteraction = nearby * uHoverStrength;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = min(5.0, aSize * uParticleSize * clamp(uResolution.y / 170.0, 1.0, 1.8));
}
