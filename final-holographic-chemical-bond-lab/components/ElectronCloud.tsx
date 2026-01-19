import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SimulationState, AtomType, AtomConfig } from '../types';
import { COLORS, TRANSITION_SPEED } from '../constants';

// ----------------------
// SHADERS (Identical logic, reused)
// ----------------------

const vertexShader = `
  uniform float uTime;
  uniform float uMixFactor;      // 0.0 (Independent) -> 1.0 (Bonded)
  uniform float uExcitation;     // 0.0 -> 1.0
  
  attribute vec3 aTargetPosition; // Where particle goes in synthesized state
  attribute float aSize;
  attribute float aPhase;
  
  varying float vAlpha;
  
  // Simplex Noise (Simplified 3D) logic for organic movement
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  
  float snoise(vec3 v) {
    const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
    const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
    
    vec3 i  = floor(v + dot(v, C.yyy) );
    vec3 x0 = v - i + dot(i, C.xxx) ;
    
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min( g.xyz, l.zxy );
    vec3 i2 = max( g.xyz, l.zxy );
    
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    
    i = mod289(i);
    vec4 p = permute( permute( permute(
               i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
             + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
             + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
             
    float n_ = 0.142857142857;
    vec3  ns = n_ * D.wyz - D.xzx;
    
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_ );
    
    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    
    vec4 b0 = vec4( x.xy, y.xy );
    vec4 b1 = vec4( x.zw, y.zw );
    
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
    
    vec3 p0 = vec3(a0.xy,h.x);
    vec3 p1 = vec3(a0.zw,h.y);
    vec3 p2 = vec3(a1.xy,h.z);
    vec3 p3 = vec3(a1.zw,h.w);
    
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                  dot(p2,x2), dot(p3,x3) ) );
  }

  void main() {
    // Linear interpolation between State A (position) and State B (aTargetPosition)
    vec3 mixedPos = mix(position, aTargetPosition, uMixFactor);
    
    // Quantum Vibration / Uncertainty
    float noiseFreq = 2.0 + (uExcitation * 10.0);
    float noiseAmp = 0.1 + (uExcitation * 0.4);
    
    // Add time-based noise
    float noiseVal = snoise(vec3(mixedPos.x + uTime, mixedPos.y, mixedPos.z));
    vec3 vibration = normalize(mixedPos) * noiseVal * noiseAmp;
    
    // Breathing effect
    float breathe = sin(uTime * 3.0 + aPhase) * (0.05 + uExcitation * 0.1);
    
    vec3 finalPos = mixedPos + vibration + (normalize(mixedPos) * breathe);
    
    gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
    
    // Size attenuation
    float sizeExcitation = 1.0 + (uExcitation * 2.0 * noiseVal);
    gl_PointSize = aSize * sizeExcitation * (300.0 / -gl_Position.z);
    
    // Distance fade for soft edges of cloud
    vAlpha = 1.0 - smoothstep(0.0, 1.0, length(vibration));
  }
`;

const fragmentShader = `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    // Create a soft, glowing particle
    vec2 coord = gl_PointCoord - vec2(0.5);
    float r = length(coord);
    if (r > 0.5) discard;
    
    // Radial glow
    float glow = 1.0 - (r * 2.0);
    glow = pow(glow, 1.5);
    
    gl_FragColor = vec4(uColor, glow * 0.8 * vAlpha);
  }
`;

interface ElectronCloudProps {
  simulationState: SimulationState;
  atomData: AtomConfig[];
}

const ElectronCloud: React.FC<ElectronCloudProps> = ({ simulationState, atomData }) => {
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  
  // Use passed prop data instead of looking up from constant
  const moleculeAtoms = atomData;

  // Dynamic particle count based on atom complexity
  const getParticleCountForAtom = (type: AtomType) => {
    switch (type) {
        case AtomType.CARBON: return 3000;
        case AtomType.OXYGEN: return 3000;
        case AtomType.NITROGEN: return 3000;
        case AtomType.HYDROGEN: return 1000;
        default: return 1000;
    }
  };

  const totalParticles = useMemo(() => {
    return moleculeAtoms.reduce((acc, atom) => acc + getParticleCountForAtom(atom.type), 0);
  }, [moleculeAtoms]);
  
  // Procedural Data Generation
  const { positions, targetPositions, sizes, phases } = useMemo(() => {
    const pos = new Float32Array(totalParticles * 3);
    const targetPos = new Float32Array(totalParticles * 3);
    const sz = new Float32Array(totalParticles);
    const ph = new Float32Array(totalParticles);
    
    const randomSpherePoint = (radius: number, centerX: number, centerY: number, centerZ: number) => {
      const r = radius * Math.pow(Math.random(), 1/3);
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      
      const x = centerX + (r * Math.sin(phi) * Math.cos(theta));
      const y = centerY + (r * Math.sin(phi) * Math.sin(theta));
      const z = centerZ + (r * Math.cos(phi));
      return { x, y, z };
    };

    let idx = 0;

    // Loop through each atom in the molecule structure
    moleculeAtoms.forEach(atom => {
        const pCount = getParticleCountForAtom(atom.type);
        const cloudRadius = atom.type === AtomType.HYDROGEN ? 1.2 : 2.0;

        for (let i = 0; i < pCount; i++) {
            // State A: Independent Start Position
            const pStart = randomSpherePoint(cloudRadius, atom.startPos[0], atom.startPos[1], atom.startPos[2]);
            pos[idx * 3] = pStart.x;
            pos[idx * 3 + 1] = pStart.y;
            pos[idx * 3 + 2] = pStart.z;

            // State B: Synthesized Target Position
            const pEnd = randomSpherePoint(cloudRadius, atom.endPos[0], atom.endPos[1], atom.endPos[2]);
            targetPos[idx * 3] = pEnd.x;
            targetPos[idx * 3 + 1] = pEnd.y;
            targetPos[idx * 3 + 2] = pEnd.z;

            sz[idx] = Math.random() * 0.5 + 0.5;
            ph[idx] = Math.random() * Math.PI * 2;
            idx++;
        }
    });

    return { positions: pos, targetPositions: targetPos, sizes: sz, phases: ph };
  }, [moleculeAtoms, totalParticles]);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uMixFactor: { value: 0 },
    uExcitation: { value: 0 },
    uColor: { value: new THREE.Color(COLORS.electron) }
  }), []);

  // Animation Loop
  useFrame((state, delta) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value += delta;

      const targetMix = simulationState.isSynthesized ? 1.0 : 0.0;
      shaderRef.current.uniforms.uMixFactor.value = THREE.MathUtils.lerp(
        shaderRef.current.uniforms.uMixFactor.value,
        targetMix,
        delta * TRANSITION_SPEED
      );

      const targetExcitation = simulationState.excitationLevel;
      shaderRef.current.uniforms.uExcitation.value = THREE.MathUtils.lerp(
        shaderRef.current.uniforms.uExcitation.value,
        targetExcitation,
        delta * 2.0
      );
    }
  });

  return (
    <points key={simulationState.moleculeType + (simulationState.customData?.length || 0)}> 
      {/* Key forces re-mount when molecule type changes or custom data size changes */}
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={totalParticles}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aTargetPosition"
          count={totalParticles}
          array={targetPositions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aSize"
          count={totalParticles}
          array={sizes}
          itemSize={1}
        />
        <bufferAttribute
          attach="attributes-aPhase"
          count={totalParticles}
          array={phases}
          itemSize={1}
        />
      </bufferGeometry>
      <shaderMaterial
        ref={shaderRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export default ElectronCloud;