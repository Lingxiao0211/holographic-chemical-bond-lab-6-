export interface SimulationState {
  isSynthesized: boolean;
  excitationLevel: number; // 0.0 to 1.0
  moleculeType: MoleculeType;
  customData?: AtomConfig[]; // For AI generated molecules
  chemicalProperties?: Record<string, string>; // New: Store properties like Mass, Polarity, etc.
}

export enum AtomType {
  OXYGEN = 'Oxygen',
  HYDROGEN = 'Hydrogen',
  CARBON = 'Carbon',
  NITROGEN = 'Nitrogen' // Added for more AI possibilities
}

export enum MoleculeType {
  WATER = 'Water (H₂O)',
  METHANE = 'Methane (CH₄)',
  DIAMOND = 'Diamond Lattice (C)',
  CUSTOM = 'AI Generated'
}

export interface AtomConfig {
  id: number;
  type: AtomType;
  startPos: [number, number, number]; // x, y, z
  endPos: [number, number, number];   // x, y, z
}

export interface ParticleSystemProps {
  count: number;
  simulationState: SimulationState;
}