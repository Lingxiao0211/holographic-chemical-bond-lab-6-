import { Color, Vector3, Euler } from 'three';
import { AtomType, MoleculeType, AtomConfig } from './types';

export const COLORS = {
  background: '#000000',
  electron: '#00f3ff', // Cyan blue
  electronCore: '#ffffff',
  nucleusGold: '#ffd700', // Gold (Oxygen)
  nucleusSilver: '#a0a0a0', // Silver (Carbon)
  nucleusWhite: '#ffffff', // White (Hydrogen)
  uiPrimary: '#00f3ff',
  uiSecondary: '#ffd700',
  uiText: '#e0e0e0',
};

// Physics / Visual constants
export const BOND_LENGTH_OH = 3.5;
export const BOND_LENGTH_CH = 3.5;
export const BOND_LENGTH_CC = 3.0;
export const TRANSITION_SPEED = 2.5;

// Helper to calculate Tetrahedral vertices
const getTetrahedralPoints = (radius: number) => {
  const a = radius / Math.sqrt(3);
  return [
    [a, a, a],
    [-a, -a, a],
    [-a, a, -a],
    [a, -a, -a]
  ];
};

// --- DATA GENERATION ---

// 1. Water Data
const waterAtoms: AtomConfig[] = [
  { id: 0, type: AtomType.OXYGEN, startPos: [0, 0, 0], endPos: [0, 0, 0] },
  { 
    id: 1, type: AtomType.HYDROGEN, 
    startPos: [-5, 2, 0], 
    endPos: [-Math.sin(104.5 * Math.PI / 360) * BOND_LENGTH_OH, -Math.cos(104.5 * Math.PI / 360) * BOND_LENGTH_OH, 0] 
  },
  { 
    id: 2, type: AtomType.HYDROGEN, 
    startPos: [5, -1, 0], 
    endPos: [Math.sin(104.5 * Math.PI / 360) * BOND_LENGTH_OH, -Math.cos(104.5 * Math.PI / 360) * BOND_LENGTH_OH, 0] 
  }
];

// 2. Methane Data (CH4)
const methaneTetra = getTetrahedralPoints(BOND_LENGTH_CH);
const methaneAtoms: AtomConfig[] = [
  { id: 0, type: AtomType.CARBON, startPos: [0, 0, 0], endPos: [0, 0, 0] },
  ...methaneTetra.map((pos, i) => ({
    id: i + 1,
    type: AtomType.HYDROGEN,
    startPos: [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 5] as [number, number, number],
    endPos: pos as [number, number, number]
  }))
];

// 3. Diamond Data (Crystal Lattice)
// Generate a central atom and its neighbors, then their neighbors
const diamondAtoms: AtomConfig[] = [];
const pushDiamondAtom = (x: number, y: number, z: number, layer: number) => {
  diamondAtoms.push({
    id: diamondAtoms.length,
    type: AtomType.CARBON,
    startPos: [(Math.random() - 0.5) * 15, (Math.random() - 0.5) * 15, (Math.random() - 0.5) * 15] as [number, number, number],
    endPos: [x, y, z]
  });
};

// Center
pushDiamondAtom(0, 0, 0, 0);
const diamondTetra1 = getTetrahedralPoints(BOND_LENGTH_CC);
// Layer 1
diamondTetra1.forEach((p1) => {
  pushDiamondAtom(p1[0], p1[1], p1[2], 1);
  // Layer 2 (Connect to Layer 1, inverted tetra relative to center)
  // For a perfect diamond lattice, we translate the tetrahedral basis
  // Simplified for visual representation: project out further
  const subTetra = getTetrahedralPoints(BOND_LENGTH_CC);
  subTetra.forEach(p2 => {
    // Basic lattice generation (not crystallographically perfect but visually correct for connections)
    // Avoid placing back on the parent (0,0,0) approx
    const nx = p1[0] + p2[0];
    const ny = p1[1] + p2[1];
    const nz = p1[2] + p2[2];
    const distToCenter = Math.sqrt(nx*nx + ny*ny + nz*nz);
    if (distToCenter > 0.1) {
       pushDiamondAtom(nx, ny, nz, 2);
    }
  });
});
// Limit diamond atoms to keep performance high if generation created duplicates (simple filter)
// For this visual demo, the simple expansion is okay.

export const MOLECULE_DATA: Record<MoleculeType, AtomConfig[]> = {
  [MoleculeType.WATER]: waterAtoms,
  [MoleculeType.METHANE]: methaneAtoms,
  [MoleculeType.DIAMOND]: diamondAtoms.slice(0, 17), // Limit to ~17 atoms for clarity
  [MoleculeType.CUSTOM]: [],
};