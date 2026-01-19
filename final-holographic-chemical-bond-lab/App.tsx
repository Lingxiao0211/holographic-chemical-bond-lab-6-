import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import Scene from './components/Scene';
import UIOverlay from './components/UIOverlay';
import { SimulationState, MoleculeType, AtomType, AtomConfig } from './types';
import { MOLECULE_DATA } from './constants';
// Removed GoogleGenAI import - we now use our backend API

// --- NORMALIZATION HELPER ---
// Ensures AI molecules fit the screen while PRESERVING ANGLES.
function normalizeMolecule(atoms: any[]): any[] {
    if (!atoms || atoms.length === 0) return [];
    if (atoms.length === 1) return [{ ...atoms[0], x: 0, y: 0, z: 0 }];

    // 1. Center the molecule
    let cx = 0, cy = 0, cz = 0;
    atoms.forEach((a: any) => { cx += a.x; cy += a.y; cz += a.z; });
    cx /= atoms.length;
    cy /= atoms.length;
    cz /= atoms.length;

    const centered = atoms.map((a: any) => ({
        ...a,
        x: a.x - cx,
        y: a.y - cy,
        z: a.z - cz
    }));

    // 2. Scale based on Average Bond Length
    // In our visual system, bonds are roughly 3.0 to 4.0 units long.
    // AI usually returns Angstroms (~1.0 - 1.5) or arbitrary units.
    let totalDist = 0;
    let count = 0;
    
    centered.forEach((a: any) => {
        const d = Math.sqrt(a.x*a.x + a.y*a.y + a.z*a.z);
        if (d > 0.01) {
            totalDist += d;
            count++;
        }
    });

    let scale = 1;
    if (count > 0) {
        const avgDist = totalDist / count;
        // Target visual distance ~3.5
        scale = avgDist > 0.001 ? 3.5 / avgDist : 1;
    }

    return centered.map((a: any) => ({
        ...a,
        x: a.x * scale,
        y: a.y * scale,
        z: a.z * scale
    }));
}

const App: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // AI & Simulation State
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  
  // Force scene remount
  const [generationId, setGenerationId] = useState(0);

  const [simulationState, setSimulationState] = useState<SimulationState>({
    isSynthesized: false,
    excitationLevel: 0.0,
    moleculeType: MoleculeType.WATER,
    customData: [],
    chemicalProperties: undefined
  });

  const currentAtomData = simulationState.moleculeType === MoleculeType.CUSTOM && simulationState.customData
    ? simulationState.customData
    : MOLECULE_DATA[simulationState.moleculeType];

  // --- SERVERLESS AI GENERATION ---
  const handleAIGenerate = async (promptText: string) => {
    if (!promptText.trim()) return;
    
    setIsGenerating(true);
    setGenerationError("");
    
    try {
        // CALL OUR SECURE BACKEND
        // Instead of calling Google directly, we ask our Vercel API
        const response = await fetch('/api/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ prompt: promptText }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Server Error: ${response.status}`);
        }

        const jsonResponse = await response.json();
        let responseText = jsonResponse.text;
        
        if (!responseText) {
            throw new Error("Empty response from AI");
        }

        // 4. Robust JSON Cleaning (Same logic as before, just processing the text)
        responseText = responseText.trim();
        if (responseText.startsWith('```json')) {
            responseText = responseText.replace(/^```json/, '').replace(/```$/, '');
        } else if (responseText.startsWith('```')) {
            responseText = responseText.replace(/^```/, '').replace(/```$/, '');
        }

        const data = JSON.parse(responseText);

        if (data.atoms && Array.isArray(data.atoms)) {
            console.log("AI Data:", data);

            const normalizedAtoms = normalizeMolecule(data.atoms);
            
            const newAtoms: AtomConfig[] = normalizedAtoms.map((a: any, idx: number) => {
                let type = AtomType.HYDROGEN;
                const el = (a.element || "H").toUpperCase();
                
                if (el.startsWith("C") && el !== "CL" && el !== "CA") type = AtomType.CARBON;
                else if (el.startsWith("O") && el !== "OS") type = AtomType.OXYGEN;
                else if (el.startsWith("N") && el !== "NA" && el !== "NE" && el !== "NI") type = AtomType.NITROGEN;
                
                return {
                    id: idx,
                    type: type,
                    startPos: [(Math.random()-0.5)*15, (Math.random()-0.5)*15, (Math.random()-0.5)*15], 
                    endPos: [a.x, a.y, a.z]
                };
            });

            setSimulationState(prev => ({
                ...prev,
                isSynthesized: false,
                moleculeType: MoleculeType.CUSTOM,
                customData: newAtoms,
                chemicalProperties: data.properties 
            }));

            setGenerationId(prev => prev + 1);

            setTimeout(() => {
                setSimulationState(prev => ({ ...prev, isSynthesized: true }));
            }, 800);
        } else {
            throw new Error("Invalid format: Missing 'atoms' array");
        }

    } catch (e: any) {
        console.error("AI Generation Error:", e);
        setGenerationError(e.message || "Failed to generate structure.");
    } finally {
        setIsGenerating(false);
    }
  };

  const toggleSynthesis = useCallback(() => {
    setSimulationState(prev => ({ ...prev, isSynthesized: !prev.isSynthesized }));
  }, []);

  const setSynthesized = useCallback((val: boolean) => {
    setSimulationState(prev => {
        if (prev.isSynthesized === val) return prev;
        return { ...prev, isSynthesized: val };
    });
  }, []);

  const setExcitationLevel = useCallback((level: number) => {
    setSimulationState(prev => {
        if (prev.excitationLevel === level) return prev;
        return { ...prev, excitationLevel: level };
    });
  }, []);

  const toggleExcitation = useCallback(() => {
    setSimulationState(prev => ({ ...prev, excitationLevel: prev.excitationLevel > 0 ? 0.0 : 1.0 }));
  }, []);

  const resetSimulation = useCallback(() => {
    setSimulationState(prev => ({ 
        ...prev, 
        isSynthesized: false, 
        excitationLevel: 0.0,
        chemicalProperties: undefined 
    }));
  }, []);

  const selectMolecule = useCallback((type: MoleculeType) => {
    // Reset AI properties when switching to presets
    setSimulationState({ 
        isSynthesized: false, 
        excitationLevel: 0.0, 
        moleculeType: type,
        chemicalProperties: undefined 
    });
    setGenerationId(prev => prev + 1);
  }, []);

  const cycleMolecule = useCallback((direction: number) => {
      setSimulationState(prev => {
          const types = Object.values(MoleculeType);
          const currentIndex = types.indexOf(prev.moleculeType);
          let nextIndex = currentIndex + direction;
          if (nextIndex >= types.length) nextIndex = 0;
          if (nextIndex < 0) nextIndex = types.length - 1;
          
          return {
              isSynthesized: false,
              excitationLevel: 0.0,
              moleculeType: types[nextIndex],
              customData: prev.customData,
              chemicalProperties: types[nextIndex] === MoleculeType.CUSTOM ? prev.chemicalProperties : undefined
          };
      });
      setGenerationId(prev => prev + 1);
  }, []);

  return (
    <div className="relative w-full h-screen bg-black">
      <Canvas
        camera={{ position: [0, 0, 18], fov: 45 }}
        gl={{ antialias: false, alpha: false }}
        dpr={[1, 2]}
      >
        <Scene 
            key={generationId} 
            simulationState={simulationState}
            atomData={currentAtomData} 
            setSynthesized={setSynthesized}
            setExcitationLevel={setExcitationLevel}
            cycleMolecule={cycleMolecule}
            videoRef={videoRef}
            canvasRef={canvasRef}
        />
      </Canvas>

      <UIOverlay 
        state={simulationState}
        onToggleSynthesis={toggleSynthesis}
        onToggleExcitation={toggleExcitation}
        onReset={resetSimulation}
        onSelectMolecule={selectMolecule}
        videoRef={videoRef}
        canvasRef={canvasRef}
        onAIGenerate={handleAIGenerate}
        isGenerating={isGenerating}
        error={generationError}
      />
    </div>
  );
};

export default App;