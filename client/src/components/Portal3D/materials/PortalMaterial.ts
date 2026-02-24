import * as THREE from 'three';
import { portalVertexShader } from '../shaders/portalVertex.glsl';
import { portalFragmentShader } from '../shaders/portalFragment.glsl';

/**
 * Custom ShaderMaterial for dashboard portal meshes.
 *
 * Renders a swirling vortex with 3-color gradient (outer → mid → core),
 * animated over time. The glow intensity can be adjusted on hover.
 *
 * Usage:
 *   const mat = new PortalMaterial();
 *   mat.uniforms.uTime.value = elapsed;
 *   mat.uniforms.uGlowIntensity.value = hovered ? 1.8 : 1.0;
 */
export class PortalMaterial extends THREE.ShaderMaterial {
    constructor() {
        super({
            vertexShader: portalVertexShader,
            fragmentShader: portalFragmentShader,
            uniforms: {
                uTime: { value: 0.0 },
                // Deep purple outer ring
                uColorA: { value: new THREE.Color('#2a0845') },
                // Electric blue mid ring
                uColorB: { value: new THREE.Color('#4facfe') },
                // White-hot core
                uColorCore: { value: new THREE.Color('#ffffff') },
                // Glow intensity multiplier (bump on hover)
                uGlowIntensity: { value: 1.0 },
            },
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
    }

    /** Convenience getter/setters for common uniform updates */
    get time(): number {
        return this.uniforms.uTime.value;
    }
    set time(v: number) {
        this.uniforms.uTime.value = v;
    }

    get glowIntensity(): number {
        return this.uniforms.uGlowIntensity.value;
    }
    set glowIntensity(v: number) {
        this.uniforms.uGlowIntensity.value = v;
    }

    /**
     * Set the portal to an "active" color scheme (users editing)
     * or a "neutral" scheme (no users).
     */
    setActiveColors(): void {
        this.uniforms.uColorA.value.set('#2a0845');
        this.uniforms.uColorB.value.set('#4facfe');
        this.uniforms.uColorCore.value.set('#ffffff');
    }

    setNeutralColors(): void {
        this.uniforms.uColorA.value.set('#1a1a2e');
        this.uniforms.uColorB.value.set('#3a3a5c');
        this.uniforms.uColorCore.value.set('#8b8b9e');
    }
}
