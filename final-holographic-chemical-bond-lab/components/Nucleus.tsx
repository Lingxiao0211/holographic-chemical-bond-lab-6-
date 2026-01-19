import React, { useMemo } from 'react';
import * as THREE from 'three';
import { COLORS } from '../constants';
import { AtomType } from '../types';

interface NucleusProps {
  type: AtomType;
}

const Nucleus: React.FC<NucleusProps> = ({ type }) => {
  const particleCount = type === AtomType.CARBON || type === AtomType.OXYGEN ? 800 : 300;
  const radius = type === AtomType.CARBON ? 0.25 : (type === AtomType.OXYGEN ? 0.22 : 0.15);
  
  const color = useMemo(() => {
    switch(type) {
      case AtomType.CARBON: return COLORS.nucleusSilver;
      case AtomType.OXYGEN: return COLORS.nucleusGold;
      default: return COLORS.nucleusWhite;
    }
  }, [type]);

  const particles = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      // Create a dense sphere
      const r = radius * Math.cbrt(Math.random());
      const theta = Math.random() * 2 * Math.PI;
      const phi = Math.acos(2 * Math.random() - 1);
      
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);
      
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }
    return pos;
  }, [particleCount, radius]);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={particles}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.06}
        color={color}
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        sizeAttenuation={true}
      />
    </points>
  );
};

export default Nucleus;
