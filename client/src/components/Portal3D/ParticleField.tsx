import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 3500;
const SPREAD = 25;
const DRIFT_SPEED = 0.012;

/**
 * Floating particle field for the portal galaxy background.
 *
 * Creates a field of ~2000 tiny points that gently drift upward,
 * wrapping around when they reach the top boundary.
 * Uses additive blending for a subtle starfield effect.
 */
export const ParticleField: React.FC = () => {
    const pointsRef = useRef<THREE.Points>(null);

    // Generate initial random positions (computed once)
    const { positions, velocities } = useMemo(() => {
        const pos = new Float32Array(PARTICLE_COUNT * 3);
        const vel = new Float32Array(PARTICLE_COUNT * 3);

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const i3 = i * 3;
            // Random position within a cube
            pos[i3] = (Math.random() - 0.5) * SPREAD;
            pos[i3 + 1] = (Math.random() - 0.5) * SPREAD;
            pos[i3 + 2] = (Math.random() - 0.5) * SPREAD;

            // Slight random drift direction (mostly upward)
            vel[i3] = (Math.random() - 0.5) * 0.002;
            vel[i3 + 1] = Math.random() * DRIFT_SPEED + 0.003;
            vel[i3 + 2] = (Math.random() - 0.5) * 0.002;
        }

        return { positions: pos, velocities: vel };
    }, []);

    // Create the buffer geometry with position attribute
    const geometry = useMemo(() => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        return geo;
    }, [positions]);

    // Animate particles each frame
    useFrame(() => {
        if (!pointsRef.current) return;
        const positionAttr = pointsRef.current.geometry.getAttribute(
            'position'
        ) as THREE.BufferAttribute;
        const arr = positionAttr.array as Float32Array;
        const halfSpread = SPREAD / 2;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const i3 = i * 3;
            // Apply velocity
            arr[i3] += velocities[i3];
            arr[i3 + 1] += velocities[i3 + 1];
            arr[i3 + 2] += velocities[i3 + 2];

            // Wrap around boundaries
            if (arr[i3 + 1] > halfSpread) {
                arr[i3 + 1] = -halfSpread;
                arr[i3] = (Math.random() - 0.5) * SPREAD;
                arr[i3 + 2] = (Math.random() - 0.5) * SPREAD;
            }
        }

        positionAttr.needsUpdate = true;
    });

    return (
        <points ref={pointsRef} geometry={geometry}>
            <pointsMaterial
                size={0.035}
                color="#4facfe"
                transparent
                opacity={0.45}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                sizeAttenuation
            />
        </points>
    );
};
