import React, { useRef, useMemo } from 'react';
import { OrbitControls, Stars } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { SimulationState, AtomConfig } from '../types';
import ElectronCloud from './ElectronCloud';
import Nucleus from './Nucleus';
import GestureController from './GestureController';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRANSITION_SPEED, COLORS } from '../constants';

interface SceneProps {
  simulationState: SimulationState;
  atomData: AtomConfig[]; // Receive data as prop
  setSynthesized: (val: boolean) => void;
  setExcitationLevel: (val: number) => void;
  cycleMolecule: (direction: number) => void;
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
}

const Scene: React.FC<SceneProps> = ({ 
    simulationState, 
    atomData,
    setSynthesized, 
    setExcitationLevel, 
    cycleMolecule,
    videoRef,
    canvasRef
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useFrame((state, delta) => {
    // Subtle rotation of the whole system
    if (groupRef.current) {
        groupRef.current.rotation.y += delta * 0.05 * (1 + simulationState.excitationLevel * 2);
    }
  });

  return (
    <>
      <OrbitControls 
        ref={controlsRef}
        minDistance={5} 
        maxDistance={50} 
        enablePan={false}
        dampingFactor={0.05}
      />
      
      {/* Hand Gesture Integration - Logic Only */}
      <GestureController 
        controlsRef={controlsRef} 
        setSynthesized={setSynthesized}
        setExcitationLevel={setExcitationLevel}
        cycleMolecule={cycleMolecule}
        videoRef={videoRef}
        canvasRef={canvasRef}
      />
      
      <color attach="background" args={['#050505']} />
      
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />

      <group ref={groupRef}>
        <ElectronCloud simulationState={simulationState} atomData={atomData} />

        {/* Dynamic Nuclei Rendering */}
        {atomData.map((atom) => (
            <AnimatedNucleus 
                key={atom.id} 
                atom={atom} 
                isSynthesized={simulationState.isSynthesized} 
            />
        ))}
        
        {/* Dynamic Bonds */}
        <BondLines atoms={atomData} isSynthesized={simulationState.isSynthesized} />
      </group>

      <EffectComposer enableNormalPass={false}>
        <Bloom 
            luminanceThreshold={0.1} 
            mipmapBlur 
            intensity={1.2} 
            radius={0.5}
        />
        <Vignette eskil={false} offset={0.1} darkness={1.1} />
      </EffectComposer>
    </>
  );
};

// Sub-component to handle individual nucleus animation
const AnimatedNucleus: React.FC<{ atom: AtomConfig, isSynthesized: boolean }> = ({ atom, isSynthesized }) => {
    const groupRef = useRef<THREE.Group>(null);

    useFrame((state, delta) => {
        if (groupRef.current) {
            const lerpFactor = delta * TRANSITION_SPEED;
            const targetPos = isSynthesized 
                ? new THREE.Vector3(...atom.endPos) 
                : new THREE.Vector3(...atom.startPos);
            
            groupRef.current.position.lerp(targetPos, lerpFactor);
        }
    });

    return (
        <group ref={groupRef} position={atom.startPos}>
            <Nucleus type={atom.type} />
        </group>
    );
};

// Helper to draw lines between close atoms
const BondLines: React.FC<{ atoms: AtomConfig[], isSynthesized: boolean }> = ({ atoms, isSynthesized }) => {
    const lineRef = useRef<THREE.LineSegments>(null);
    const geometryRef = useRef<THREE.BufferGeometry>(null);

    // Pre-calculate pairs based on "endPos" proximity (Ideal geometry)
    const pairs = useMemo(() => {
        const p: [number, number][] = [];
        for (let i = 0; i < atoms.length; i++) {
            for (let j = i + 1; j < atoms.length; j++) {
                const p1 = new THREE.Vector3(...atoms[i].endPos);
                const p2 = new THREE.Vector3(...atoms[j].endPos);
                // If atoms are within typical bond distance ~4.0 units
                if (p1.distanceTo(p2) < 4.5) { // Slightly increased threshold for custom molecules
                    p.push([i, j]);
                }
            }
        }
        return p;
    }, [atoms]);

    // Animate line positions
    useFrame(() => {
        if (!geometryRef.current || !isSynthesized) return;
        
        const positions = [];
        for (let [idx1, idx2] of pairs) {
             const a1 = atoms[idx1].endPos;
             const a2 = atoms[idx2].endPos;
             positions.push(...a1, ...a2);
        }
        
        geometryRef.current.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    });

    return (
        <lineSegments ref={lineRef}>
            <bufferGeometry ref={geometryRef} />
            <lineBasicMaterial 
                color={COLORS.uiPrimary} 
                transparent 
                opacity={isSynthesized ? 0.2 : 0.0} 
                linewidth={1} 
            />
        </lineSegments>
    )
}

export default Scene;