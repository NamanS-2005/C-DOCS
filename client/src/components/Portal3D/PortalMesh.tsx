import React, { useRef, useMemo, useState, useCallback, memo } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { PortalMaterial } from './materials/PortalMaterial';

/** Document shape expected by PortalMesh */
export interface PortalDocument {
    _id: string;
    name: string;
    title: string;
    activeUsers: number;
}

interface PortalMeshProps {
    document: PortalDocument;
    position: [number, number, number];
    onEnterDocument: (docName: string) => void;
    onHover?: (docName: string | null) => void;
}

/**
 * A single floating portal mesh representing a document.
 *
 * - Renders a CircleGeometry with custom PortalMaterial shader
 * - Hover: scales up 1.15×, boosts glow intensity
 * - Click: fires onEnterDocument callback
 * - Active users > 0 → dynamic blue/purple glow
 * - No active users → neutral gray glow
 * - Shows document title via drei <Html> overlay
 */
const PortalMeshComponent: React.FC<PortalMeshProps> = ({
    document,
    position,
    onEnterDocument,
    onHover,
}) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const materialRef = useRef<PortalMaterial>(null);
    const [hovered, setHovered] = useState(false);

    // Each portal gets a unique time offset so they don't swirl in sync
    const timeOffset = useMemo(() => Math.random() * 100, []);

    // Create material instance once
    const material = useMemo(() => {
        const mat = new PortalMaterial();
        if (document.activeUsers > 0) {
            mat.setActiveColors();
        } else {
            mat.setNeutralColors();
        }
        return mat;
    }, [document.activeUsers]);

    // Cache the ref to avoid losing it
    useMemo(() => {
        if (materialRef.current !== material) {
            (materialRef as React.MutableRefObject<PortalMaterial>).current = material;
        }
    }, [material]);

    // Animate every frame
    useFrame((state) => {
        const mat = materialRef.current;
        const mesh = meshRef.current;
        if (!mat || !mesh) return;

        // Tick shader time with unique offset
        mat.time = state.clock.elapsedTime + timeOffset;

        // Smooth hover scale animation
        const targetScale = hovered ? 1.22 : 1.0;
        mesh.scale.lerp(
            new THREE.Vector3(targetScale, targetScale, targetScale),
            0.1
        );

        // Smooth glow intensity transition
        const targetGlow = hovered ? 2.2 : 1.0;
        mat.glowIntensity += (targetGlow - mat.glowIntensity) * 0.1;

        // Gentle floating bob + subtle tilt
        mesh.position.y =
            position[1] + Math.sin(state.clock.elapsedTime * 0.5 + timeOffset) * 0.12;
        mesh.rotation.z =
            Math.sin(state.clock.elapsedTime * 0.3 + timeOffset) * 0.06;
        mesh.rotation.x =
            Math.cos(state.clock.elapsedTime * 0.25 + timeOffset) * 0.04;
    });

    const handlePointerEnter = useCallback(
        (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHovered(true);
            onHover?.(document.name);
            // Change cursor
            (document as any)._body = window.document.body.style.cursor;
            window.document.body.style.cursor = 'pointer';
        },
        [document.name, onHover]
    );

    const handlePointerLeave = useCallback(() => {
        setHovered(false);
        onHover?.(null);
        window.document.body.style.cursor = 'auto';
    }, [onHover]);

    const handleClick = useCallback(
        (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onEnterDocument(document.name);
        },
        [document.name, onEnterDocument]
    );

    return (
        <mesh
            ref={meshRef}
            position={position}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onClick={handleClick}
            material={material}
        >
            <circleGeometry args={[1.1, 64]} />

            {/* Document title label below the portal */}
            <Html
                position={[0, -1.5, 0]}
                center
                distanceFactor={10}
                style={{ pointerEvents: 'none' }}
            >
                <div
                    style={{
                        color: hovered ? '#4facfe' : '#d0d0e0',
                        fontSize: '20px',
                        fontFamily: "'Inter', sans-serif",
                        fontWeight: 700,
                        letterSpacing: '0.01em',
                        whiteSpace: 'nowrap',
                        textAlign: 'center',
                        transition: 'color 0.3s ease, transform 0.3s ease',
                        textShadow: hovered
                            ? '0 0 20px rgba(79, 172, 254, 0.6)'
                            : '0 0 12px rgba(79, 172, 254, 0.3)',
                        maxWidth: '240px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        transform: hovered ? 'scale(1.08)' : 'scale(1)',
                    }}
                >
                    {document.title || document.name}
                </div>
                {document.activeUsers > 0 && (
                    <div
                        style={{
                            color: '#4ecdc4',
                            fontSize: '14px',
                            fontFamily: "'Inter', sans-serif",
                            fontWeight: 500,
                            textAlign: 'center',
                            marginTop: '4px',
                            textShadow: '0 0 8px rgba(78, 205, 196, 0.3)',
                        }}
                    >
                        {document.activeUsers} active
                    </div>
                )}
            </Html>
        </mesh>
    );
};

export const PortalMesh = memo(PortalMeshComponent);
