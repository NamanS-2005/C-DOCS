/**
 * Dashboard portal fragment shader.
 *
 * Implements the full "Portal Journey"-style swirling vortex:
 *   1. Radial distance from UV center → base falloff
 *   2. Multi-layer swirl distortion (sin/cos rotation on UV)
 *   3. Three-color gradient blend: outer → mid → core
 *   4. Smooth glow falloff with configurable intensity
 *   5. Animated via uTime uniform
 *
 * Uniforms:
 *   uTime         – elapsed seconds (drives animation)
 *   uColorA       – outer color  (default: deep purple #2a0845)
 *   uColorB       – mid color    (default: electric blue #4facfe)
 *   uColorCore    – core color   (default: white #ffffff)
 *   uGlowIntensity– overall glow multiplier (0–3, default 1.0)
 */
export const portalFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3  uColorA;      // outer ring
  uniform vec3  uColorB;      // mid ring
  uniform vec3  uColorCore;   // bright core
  uniform float uGlowIntensity;

  varying vec2 vUv;
  varying vec3 vPosition;

  // ─── Helpers ──────────────────────────────────────────────

  /**
   * 2D rotation matrix.
   * Rotates a vec2 by 'angle' radians around the origin.
   */
  mat2 rotate2D(float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c, -s, s, c);
  }

  /**
   * Simplex-noise-like pseudo-random for organic variation.
   * Returns a value in roughly [−1, 1].
   */
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // Hermite smoothing
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
  }

  // ─── Main ─────────────────────────────────────────────────

  void main() {
    // Centre UV so (0,0) is the middle of the mesh
    vec2 centeredUv = vUv - 0.5;

    // Radial distance from centre (0 at centre, 0.5+ at edges)
    float dist = length(centeredUv);

    // Angle from centre — used for swirl calculation
    float angle = atan(centeredUv.y, centeredUv.x);

    // ── Layer 1: Primary swirl ──────────────────────────────
    // Rotate UV by an amount that depends on distance and time.
    // Closer to the centre → more rotation (tighter spiral).
    float swirlStrength = 3.0;
    float swirlSpeed    = 0.4;
    float twist = swirlStrength * (1.0 - dist * 2.0) + uTime * swirlSpeed;
    vec2  swirledUv = rotate2D(twist) * centeredUv;

    // ── Layer 2: Secondary micro-swirl for organic feel ─────
    float microTwist = sin(dist * 12.0 - uTime * 1.2) * 0.3;
    swirledUv = rotate2D(microTwist) * swirledUv;

    // ── Layer 3: Noise-based displacement ───────────────────
    float n = noise(swirledUv * 4.0 + uTime * 0.3);
    float displacement = n * 0.08 * (1.0 - dist * 1.5);
    swirledUv += displacement;

    // Recompute distance after distortion
    float swirlDist = length(swirledUv);

    // ── Color blending ──────────────────────────────────────
    // Three-stop gradient: outer(A) → mid(B) → core
    //  ┌──────────┬──────────┬──────────┐
    //  0 (centre)  0.15       0.35       0.5 (edge)

    float coreBlend = smoothstep(0.18, 0.0, swirlDist);   // white core
    float midBlend  = smoothstep(0.4, 0.1, swirlDist);     // electric blue
    float outerBlend = smoothstep(0.55, 0.25, swirlDist);  // deep purple

    vec3 color = uColorA;                         // start with outer
    color = mix(color, uColorB, midBlend);        // blend in mid
    color = mix(color, uColorCore, coreBlend);    // blend in core

    // ── Glow falloff ────────────────────────────────────────
    // Smooth radial mask so the portal fades to transparent at edges
    float glowMask = smoothstep(0.5, 0.15, dist);

    // Add a pulsating ring at the edge for extra energy
    float ring = smoothstep(0.02, 0.0, abs(dist - 0.38 + sin(uTime * 2.0) * 0.03));
    color += uColorB * ring * 0.6;

    // ── Combine ─────────────────────────────────────────────
    float alpha = glowMask * uGlowIntensity;

    // Slight inner brightness boost
    color *= 1.0 + (1.0 - dist * 2.0) * 0.4;

    gl_FragColor = vec4(color, alpha);
  }
`;
