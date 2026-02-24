/**
 * Sync-core fragment shader for the editor background portal.
 *
 * Extends the dashboard portal shader with:
 *   - uPulse uniform (0→1) driven by typing / remote sync events
 *   - Emission spike: multiplies luminance by (1 + uPulse * 2)
 *   - Faster swirl when pulsing
 *   - More dramatic core brightness
 *   - Output designed for additive blending
 *
 * Uniforms:
 *   uTime         – elapsed seconds
 *   uPulse        – 0..1 pulse intensity (decays over time on CPU side)
 *   uColorA       – outer color
 *   uColorB       – mid color
 *   uColorCore    – core color
 *   uGlowIntensity– overall glow multiplier
 */
export const syncCoreFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uPulse;
  uniform vec3  uColorA;
  uniform vec3  uColorB;
  uniform vec3  uColorCore;
  uniform float uGlowIntensity;

  varying vec2 vUv;
  varying vec3 vPosition;

  // ─── Helpers ──────────────────────────────────────────────

  mat2 rotate2D(float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c, -s, s, c);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
  }

  // ─── Main ─────────────────────────────────────────────────

  void main() {
    vec2 centeredUv = vUv - 0.5;
    float dist = length(centeredUv);
    float angle = atan(centeredUv.y, centeredUv.x);

    // ── Primary swirl — faster when pulsing ─────────────────
    float swirlStrength = 4.0 + uPulse * 3.0;   // tighter spiral on pulse
    float swirlSpeed    = 0.5 + uPulse * 1.5;    // faster spin on pulse
    float twist = swirlStrength * (1.0 - dist * 2.0) + uTime * swirlSpeed;
    vec2 swirledUv = rotate2D(twist) * centeredUv;

    // ── Secondary micro-swirl ───────────────────────────────
    float microTwist = sin(dist * 14.0 - uTime * 1.6) * 0.4;
    swirledUv = rotate2D(microTwist) * swirledUv;

    // ── Noise displacement — more chaotic when pulsing ──────
    float n = noise(swirledUv * 5.0 + uTime * 0.4);
    float noiseAmp = 0.1 + uPulse * 0.08;
    float displacement = n * noiseAmp * (1.0 - dist * 1.5);
    swirledUv += displacement;

    float swirlDist = length(swirledUv);

    // ── Color blending ──────────────────────────────────────
    float coreBlend  = smoothstep(0.2, 0.0, swirlDist);
    float midBlend   = smoothstep(0.42, 0.08, swirlDist);
    float outerBlend = smoothstep(0.55, 0.2, swirlDist);

    vec3 color = uColorA;
    color = mix(color, uColorB, midBlend);
    color = mix(color, uColorCore, coreBlend);

    // ── Glow falloff ────────────────────────────────────────
    float glowMask = smoothstep(0.5, 0.1, dist);

    // Pulsating energy ring — position shifts with pulse
    float ringPos = 0.35 + sin(uTime * 2.5) * 0.04;
    float ring = smoothstep(0.025, 0.0, abs(dist - ringPos));
    color += uColorB * ring * (0.5 + uPulse * 0.8);

    // ── Secondary outer ring that appears during pulse ──────
    float pulseRing = smoothstep(0.03, 0.0, abs(dist - 0.42)) * uPulse;
    color += uColorCore * pulseRing * 0.6;

    // ── Emission spike on pulse ─────────────────────────────
    // uPulse ranges 0→1; at peak, brightness nearly triples
    float emission = 1.0 + uPulse * 2.0;
    color *= emission;

    // ── Combine ─────────────────────────────────────────────
    float alpha = glowMask * uGlowIntensity;

    // Extra core brightness
    color *= 1.0 + (1.0 - dist * 2.0) * 0.5;

    gl_FragColor = vec4(color, alpha);
  }
`;
