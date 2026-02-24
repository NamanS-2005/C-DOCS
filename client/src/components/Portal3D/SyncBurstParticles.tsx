import React, { useRef, useMemo, useImperativeHandle, forwardRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const BURST_COUNT = 200;

export interface SyncBurstRef {
    /** Trigger a particle burst from center outward */
    triggerBurst: () => void;
}

/**
 * Imperative particle burst effect for sync events.
 *
 * When triggerBurst() is called, particles reset to the center
 * and explode outward with random velocities, fading out over time.
 *
 * Uses additive blending for a glowing energy burst effect.
 */
export const SyncBurstParticles = forwardRef<SyncBurstRef>((_props, ref) => {
    const pointsRef = useRef<THREE.Points>(null);
    const activeRef = useRef(false);
    const lifeRef = useRef(0);

    // Pre-allocate position, velocity, and life arrays
    const { positions, velocities } = useMemo(() => {
        const pos = new Float32Array(BURST_COUNT * 3);
        const vel = new Float32Array(BURST_COUNT * 3);
        return { positions: pos, velocities: vel };
    }, []);

    const geometry = useMemo(() => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
            'position',
            new THREE.BufferAttribute(positions, 3)
        );
        return geo;
    }, [positions]);

    // Expose triggerBurst to parent components
    useImperativeHandle(ref, () => ({
        triggerBurst: () => {
            // Reset all particles to center with random outward velocities
            for (let i = 0; i < BURST_COUNT; i++) {
                const i3 = i * 3;
                positions[i3] = 0;
                positions[i3 + 1] = 0;
                positions[i3 + 2] = 0;

                // Random direction on a sphere surface, then scale by speed
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);
                const speed = 0.02 + Math.random() * 0.06;
                velocities[i3] = Math.sin(phi) * Math.cos(theta) * speed;
                velocities[i3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
                velocities[i3 + 2] = Math.cos(phi) * speed;
            }

            activeRef.current = true;
            lifeRef.current = 1.0; // full life
        },
    }));

    useFrame((_, delta) => {
        if (!activeRef.current || !pointsRef.current) return;

        const positionAttr = pointsRef.current.geometry.getAttribute(
            'position'
        ) as THREE.BufferAttribute;
        const arr = positionAttr.array as Float32Array;

        // Decay life
        lifeRef.current -= delta * 0.8;
        if (lifeRef.current <= 0) {
            activeRef.current = false;
            lifeRef.current = 0;
        }

        // Move particles outward and apply friction
        const friction = 0.97;
        for (let i = 0; i < BURST_COUNT; i++) {
            const i3 = i * 3;
            velocities[i3] *= friction;
            velocities[i3 + 1] *= friction;
            velocities[i3 + 2] *= friction;

            arr[i3] += velocities[i3];
            arr[i3 + 1] += velocities[i3 + 1];
            arr[i3 + 2] += velocities[i3 + 2];
        }

        positionAttr.needsUpdate = true;

        // Fade opacity with life
        const mat = pointsRef.current.material as THREE.PointsMaterial;
        mat.opacity = lifeRef.current * 0.8;
    });

    return (
        <points ref={pointsRef} geometry={geometry}>
            <pointsMaterial
                size={0.04}
                color="#4facfe"
                transparent
                opacity={0}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                sizeAttenuation
            />
        </points>
    );
});

SyncBurstParticles.displayName = 'SyncBurstParticles';
