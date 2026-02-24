import React, {
    useRef,
    useMemo,
    useImperativeHandle,
    forwardRef,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { SyncCoreMaterial } from './materials/SyncCoreMaterial';
import { SyncBurstParticles, type SyncBurstRef } from './SyncBurstParticles';

export interface SyncCoreRef {
    /** Call when a Yjs update event fires (local or remote) */
    triggerSyncPulse: () => void;
}

/**
 * Inner scene content for the sync-core portal.
 * Renders a large central portal with SyncCoreMaterial and
 * a particle burst system triggered on sync events.
 */
const SyncCoreContent = forwardRef<SyncCoreRef>((_props, ref) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const materialRef = useRef<SyncCoreMaterial | null>(null);
    const burstRef = useRef<SyncBurstRef>(null);

    // Create the sync-core material once
    const material = useMemo(() => {
        const mat = new SyncCoreMaterial();
        materialRef.current = mat;
        return mat;
    }, []);

    // Expose triggerSyncPulse to parent
    useImperativeHandle(ref, () => ({
        triggerSyncPulse: () => {
            if (materialRef.current) {
                // Set pulse to 1.0; it decays each frame in useFrame
                materialRef.current.pulse = 1.0;
            }
            // Fire particle burst
            burstRef.current?.triggerBurst();
        },
    }));

    // Animate every frame
    useFrame((state, delta) => {
        const mat = materialRef.current;
        if (!mat) return;

        // Tick shader time
        mat.time = state.clock.elapsedTime;

        // Exponentially decay the pulse value
        // ~60fps: pulse goes from 1.0 → ~0.01 in about 0.7 seconds
        if (mat.pulse > 0.01) {
            mat.pulse *= Math.pow(0.03, delta); // fast decay
        } else {
            mat.pulse = 0;
        }

        // Subtle camera orbit
        const cam = state.camera;
        const t = state.clock.elapsedTime * 0.08;
        cam.position.x = Math.sin(t) * 0.2;
        cam.position.y = Math.cos(t) * 0.1;
        cam.lookAt(0, 0, 0);
    });

    return (
        <>
            {/* Ambient fill */}
            <ambientLight intensity={0.1} color="#2a0845" />

            {/* Central sync-core portal */}
            <mesh ref={meshRef} material={material}>
                <circleGeometry args={[2.5, 128]} />
            </mesh>

            {/* Particle burst on sync events */}
            <SyncBurstParticles ref={burstRef} />

            {/* Gentle bloom for glow */}
            <EffectComposer>
                <Bloom
                    intensity={0.5}
                    luminanceThreshold={0.15}
                    luminanceSmoothing={0.8}
                    mipmapBlur
                />
            </EffectComposer>
        </>
    );
});

SyncCoreContent.displayName = 'SyncCoreContent';

/**
 * SyncCoreScene — R3F Canvas for the editor background.
 *
 * Renders a large swirling portal behind the editor that acts as
 * a visual representation of real-time sync. When triggerSyncPulse()
 * is called (e.g. on Yjs update), the portal flares up and particles burst.
 *
 * Positioned as an absolute background layer via inline styles.
 */
export const SyncCoreScene = forwardRef<SyncCoreRef>((_props, ref) => {
    return (
        <div
            style={{
                position: 'absolute',
                inset: 0,
                zIndex: 0,
                pointerEvents: 'none',
                opacity: 0.35,
            }}
        >
            <Canvas
                camera={{ position: [0, 0, 4], fov: 50 }}
                dpr={[1, 1.5]}
                gl={{
                    antialias: true,
                    alpha: true,
                    powerPreference: 'high-performance',
                }}
                style={{
                    width: '100%',
                    height: '100%',
                    background: 'transparent',
                }}
            >
                <SyncCoreContent ref={ref} />
            </Canvas>
        </div>
    );
});

SyncCoreScene.displayName = 'SyncCoreScene';
