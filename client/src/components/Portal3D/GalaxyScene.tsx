import React, { useCallback, useRef, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import gsap from 'gsap';
import { PortalMesh, type PortalDocument } from './PortalMesh';
import { ParticleField } from './ParticleField';

interface GalaxySceneProps {
    documents: PortalDocument[];
    onEnterDocument: (docName: string) => void;
}

/**
 * Compute portal positions in a golden-spiral layout.
 * Each portal is placed along a spiral outward from center,
 * with slight z-variation for depth.
 */
function computePortalPositions(count: number): [number, number, number][] {
    const positions: [number, number, number][] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~137.5°

    for (let i = 0; i < count; i++) {
        const radius = 2.0 + Math.sqrt(i) * 1.8;
        const theta = i * goldenAngle;
        const x = Math.cos(theta) * radius;
        const y = Math.sin(theta) * radius;
        const z = (Math.random() - 0.5) * 2.0; // deeper depth variation
        positions.push([x, y, z]);
    }

    return positions;
}

/**
 * Inner scene content — must be used inside a Canvas.
 * Handles the 3D portals, lighting, camera fly-in animation, and particles.
 */
const GalaxyContent: React.FC<GalaxySceneProps> = ({
    documents,
    onEnterDocument,
}) => {
    const { camera } = useThree();
    const isAnimatingRef = useRef(false);
    const controlsRef = useRef<any>(null);

    // Pre-compute portal positions based on document count
    const portalPositions = useMemo(
        () => computePortalPositions(documents.length),
        [documents.length]
    );

    /**
     * On portal click: smooth camera fly-forward into the portal,
     * then fire the navigation callback.
     */
    const handleEnterDocument = useCallback(
        (docName: string) => {
            if (isAnimatingRef.current) return;
            isAnimatingRef.current = true;

            // Find the portal position for this doc
            const docIndex = documents.findIndex((d) => d.name === docName);
            const target = portalPositions[docIndex] || [0, 0, 0];

            // Disable orbit controls during fly-in
            if (controlsRef.current) controlsRef.current.enabled = false;

            // Animate camera toward the portal
            gsap.to(camera.position, {
                x: target[0],
                y: target[1],
                z: target[2] + 2.5, // stop slightly in front
                duration: 1.4,
                ease: 'power3.inOut',
                onComplete: () => {
                    onEnterDocument(docName);
                    // Reset camera for when user comes back
                    setTimeout(() => {
                        camera.position.set(0, 0, 14);
                        if (controlsRef.current) {
                            controlsRef.current.target.set(0, 0, 0);
                            controlsRef.current.enabled = true;
                        }
                        isAnimatingRef.current = false;
                    }, 100);
                },
            });
        },
        [camera, documents, portalPositions, onEnterDocument]
    );

    return (
        <>
            {/* Drag-to-rotate orbit controls with auto-rotate */}
            <OrbitControls
                ref={controlsRef}
                enableDamping
                dampingFactor={0.06}
                autoRotate
                autoRotateSpeed={0.4}
                minDistance={6}
                maxDistance={35}
                enablePan
                panSpeed={0.5}
                rotateSpeed={0.6}
                maxPolarAngle={Math.PI * 0.82}
                minPolarAngle={Math.PI * 0.18}
                zoomSpeed={0.8}
            />

            {/* Cinematic lighting */}
            <ambientLight intensity={0.2} color="#4facfe" />
            <pointLight
                position={[6, 6, 10]}
                intensity={1.5}
                color="#e94560"
                distance={30}
            />
            <pointLight
                position={[-8, -4, 6]}
                intensity={0.8}
                color="#4facfe"
                distance={25}
            />
            <pointLight
                position={[0, 0, -5]}
                intensity={0.4}
                color="#a855f7"
                distance={20}
            />

            {/* Document portals */}
            {documents.map((doc, i) => (
                <PortalMesh
                    key={doc._id || doc.name}
                    document={doc}
                    position={portalPositions[i]}
                    onEnterDocument={handleEnterDocument}
                />
            ))}

            {/* Background particle field */}
            <ParticleField />

            {/* Post-processing effects */}
            <EffectComposer>
                <Bloom
                    intensity={1.2}
                    luminanceThreshold={0.15}
                    luminanceSmoothing={0.9}
                    mipmapBlur
                />
                <Vignette
                    offset={0.25}
                    darkness={0.8}
                    blendFunction={BlendFunction.NORMAL}
                />
                <Noise
                    opacity={0.03}
                    blendFunction={BlendFunction.OVERLAY}
                />
            </EffectComposer>
        </>
    );
};

/**
 * GalaxyScene — the full R3F Canvas for the dashboard.
 *
 * Renders a 3D portal galaxy where each document is a swirling portal.
 * Portals hover, scale, glow on interaction. Clicking flies the camera
 * forward and navigates to the editor.
 *
 * Designed to fill the parent container, not full-screen.
 */
export const GalaxyScene: React.FC<GalaxySceneProps> = ({
    documents,
    onEnterDocument,
}) => {
    return (
        <Canvas
            camera={{ position: [0, 0, 14], fov: 60 }}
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
            <GalaxyContent
                documents={documents}
                onEnterDocument={onEnterDocument}
            />
        </Canvas>
    );
};
