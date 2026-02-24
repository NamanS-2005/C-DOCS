import * as THREE from 'three';
import { portalVertexShader } from '../shaders/portalVertex.glsl';
import { syncCoreFragmentShader } from '../shaders/syncCoreFragment.glsl';

/**
 * Custom ShaderMaterial for the editor-mode sync-core portal.
 *
 * Extends the portal visual with a uPulse uniform that drives:
 *  - Faster swirl animation
 *  - Emission brightness spike
 *  - Additional energy ring
 *
 * Uses additive blending for a holographic glow effect
 * when composited over the dark editor background.
 *
 * Usage:
 *   const mat = new SyncCoreMaterial();
 *   mat.time = elapsed;
 *   mat.pulse = 0.8; // set by triggerSyncPulse(), decays each frame
 */
export class SyncCoreMaterial extends THREE.ShaderMaterial {
    constructor() {
        super({
            vertexShader: portalVertexShader,
            fragmentShader: syncCoreFragmentShader,
            uniforms: {
                uTime: { value: 0.0 },
                uPulse: { value: 0.0 },
                uColorA: { value: new THREE.Color('#2a0845') },
                uColorB: { value: new THREE.Color('#4facfe') },
                uColorCore: { value: new THREE.Color('#e0e0ff') },
                uGlowIntensity: { value: 1.2 },
            },
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            // Additive blending for holographic glow
            blending: THREE.AdditiveBlending,
        });
    }

    get time(): number {
        return this.uniforms.uTime.value;
    }
    set time(v: number) {
        this.uniforms.uTime.value = v;
    }

    get pulse(): number {
        return this.uniforms.uPulse.value;
    }
    set pulse(v: number) {
        this.uniforms.uPulse.value = Math.max(0, Math.min(1, v));
    }

    get glowIntensity(): number {
        return this.uniforms.uGlowIntensity.value;
    }
    set glowIntensity(v: number) {
        this.uniforms.uGlowIntensity.value = v;
    }
}
