uniform float uEntranceOpacity;
uniform float uHoverOpacity;
uniform float uLightSweep;

varying vec3 vColor;
varying float vLayer;
varying vec2 vLogoUv;
varying float vInteraction;

void main() {
  float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
  float roundEdge = 1.0 - smoothstep(0.28, 0.5, distanceFromCenter);
  float sweep = exp(-pow((vLogoUv.x + 0.32 * vLogoUv.y - uLightSweep) * 16.0, 2.0));
  vec3 gold = vColor + vec3(0.12, 0.09, 0.03) * sweep;
  float typographySoftness = mix(1.0, 0.9, step(2.5, vLayer));
  float opacity = max(uEntranceOpacity, uHoverOpacity * vInteraction);
  gl_FragColor = vec4(min(gold, vec3(1.0)), roundEdge * opacity * typographySoftness);
}
