import React, { useState } from 'react';
import { Atom, Zap, RefreshCw, Hexagon, Search, Loader2, Database } from 'lucide-react';
import { SimulationState, MoleculeType } from '../types';

interface UIOverlayProps {
  state: SimulationState;
  onToggleSynthesis: () => void;
  onToggleExcitation: () => void;
  onReset: () => void;
  onSelectMolecule: (m: MoleculeType) => void;
  videoRef?: React.RefObject<HTMLVideoElement>;
  canvasRef?: React.RefObject<HTMLCanvasElement>;
  
  // New AI props
  onAIGenerate?: (prompt: string) => void;
  isGenerating?: boolean;
  error?: string;
}

const UIOverlay: React.FC<UIOverlayProps> = ({ 
  state, 
  onToggleSynthesis, 
  onToggleExcitation, 
  onReset,
  onSelectMolecule,
  videoRef,
  canvasRef,
  onAIGenerate,
  isGenerating = false,
  error = ""
}) => {
  const [inputValue, setInputValue] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim() && onAIGenerate) {
        onAIGenerate(inputValue);
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex justify-between p-8">
      {/* Top Left: Header Info */}
      <div className="flex flex-col space-y-2 pointer-events-auto max-w-md">
        <div className="flex items-center space-x-2 text-cyan-400">
            <Hexagon size={32} className="animate-pulse" />
            <div className="flex flex-col">
                <h1 className="text-2xl font-bold tracking-widest font-['Rajdhani'] uppercase leading-none">
                    HOLOGRAPHIC
                </h1>
                <span className="text-white text-opacity-70 text-sm tracking-[0.2em]">MULTI-MOLECULAR INTERACTION LAB</span>
            </div>
        </div>
        
        {/* Status Panel */}
        <div className="backdrop-blur-md bg-black/40 border-l-2 border-cyan-500 pl-4 py-2 max-w-xs mt-4">
            <p className="text-gray-300 text-sm font-mono">
                System Status: <span className="text-green-400">ONLINE</span>
            </p>
            <p className="text-cyan-200 text-lg font-bold mt-1">
                {state.isSynthesized ? "STATUS: SYNTHESIZED" : "STATUS: DISSOCIATED"}
            </p>
            <p className="text-xs text-gray-400 mt-2">
                Active Model: {state.moleculeType === MoleculeType.CUSTOM ? "AI GENERATED" : state.moleculeType}
            </p>
        </div>
        
        {/* AI Input Panel & Data Display */}
        <div className="mt-6 w-full max-w-sm pointer-events-auto flex flex-col gap-2">
             <div className="bg-black/60 border border-cyan-500/30 rounded-lg p-4 backdrop-blur-sm shadow-[0_0_20px_rgba(0,243,255,0.1)]">
                 <p className="text-[10px] text-cyan-400 font-mono mb-2 uppercase tracking-widest flex items-center gap-2">
                    <Search size={10} /> AI Molecular Synthesis
                 </p>
                 <form onSubmit={handleSubmit} className="flex gap-2">
                     <div className="relative flex-1">
                         <input 
                            type="text" 
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder="e.g. Caffeine, ATP, Glucose..."
                            className="w-full bg-black/50 border border-white/20 rounded px-3 py-2 text-white text-sm focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 placeholder-gray-600 font-mono tracking-wide"
                            disabled={isGenerating}
                         />
                         {isGenerating && (
                            <div className="absolute right-2 top-2">
                                <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
                            </div>
                         )}
                     </div>
                     <button 
                        type="submit"
                        disabled={isGenerating || !inputValue.trim()}
                        className="bg-cyan-900/40 border border-cyan-500/50 text-cyan-400 p-2 rounded hover:bg-cyan-800/50 disabled:opacity-50 transition-colors"
                     >
                        <Search size={18} />
                     </button>
                 </form>
                 {error && (
                     <p className="text-red-400 text-xs mt-2 font-mono">{error}</p>
                 )}
             </div>

             {/* PROPERTIES DATA BOX (Only shows if there is data and it's an AI model) */}
             {state.moleculeType === MoleculeType.CUSTOM && state.chemicalProperties && (
                <div className="bg-cyan-950/20 border border-cyan-500/20 rounded-lg p-3 backdrop-blur-sm animate-in fade-in slide-in-from-top-2 duration-500">
                    <div className="flex items-center gap-2 mb-2 border-b border-cyan-500/20 pb-1">
                        <Database size={12} className="text-cyan-400" />
                        <p className="text-[10px] text-cyan-300 font-mono uppercase tracking-widest">
                            Chemical Data Analysis
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                        {Object.entries(state.chemicalProperties).map(([key, value]) => (
                            <div key={key} className="flex justify-between items-baseline text-xs font-mono group">
                                <span className="text-gray-400 uppercase text-[10px] tracking-wider">{key}:</span>
                                <span className="text-cyan-100 group-hover:text-cyan-400 transition-colors text-right">{value}</span>
                            </div>
                        ))}
                    </div>
                </div>
             )}
        </div>
      </div>

      {/* Right Side: Control Panel */}
      <div className="flex flex-col justify-center space-y-6 pointer-events-auto">
        <div className="backdrop-blur-xl bg-black/60 border border-white/10 p-6 rounded-2xl shadow-[0_0_30px_rgba(0,243,255,0.1)] w-72 transform transition-all hover:scale-105">
            
            {/* Molecule Selection */}
            <h2 className="text-cyan-400 text-xs font-bold mb-3 uppercase tracking-wider">
                Preset Models
            </h2>
            <div className="grid grid-cols-3 gap-2 mb-6">
                {Object.values(MoleculeType).filter(m => m !== MoleculeType.CUSTOM).map((m) => (
                    <button
                        key={m}
                        onClick={() => onSelectMolecule(m)}
                        className={`text-xs p-2 rounded border transition-all ${
                            state.moleculeType === m
                            ? 'bg-cyan-900/50 border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(0,243,255,0.3)]'
                            : 'bg-white/5 border-white/10 text-gray-500 hover:text-white hover:border-white/30'
                        }`}
                    >
                        {m.split(' ')[0]}
                    </button>
                ))}
            </div>

            <h2 className="text-cyan-400 text-xs font-bold mb-3 uppercase tracking-wider border-t border-white/10 pt-4">
                Operations
            </h2>
            
            <div className="space-y-4">
                {/* Synthesis Button */}
                <button
                    onClick={onToggleSynthesis}
                    className={`w-full group relative overflow-hidden rounded-lg p-4 transition-all duration-300 border ${
                        state.isSynthesized 
                        ? 'border-cyan-500 bg-cyan-900/30 text-cyan-100' 
                        : 'border-white/20 bg-white/5 text-gray-300 hover:border-cyan-400/50'
                    }`}
                >
                    <div className="flex items-center justify-between relative z-10">
                        <span className="font-bold tracking-wider">
                            {state.isSynthesized ? 'DISSOCIATE' : 'SYNTHESIZE'}
                        </span>
                        <Atom className={`w-5 h-5 transition-transform ${state.isSynthesized ? 'animate-spin-slow' : ''}`} />
                    </div>
                    {/* Background fill animation */}
                    <div className={`absolute inset-0 bg-cyan-500/10 transform origin-left transition-transform duration-500 ${state.isSynthesized ? 'scale-x-100' : 'scale-x-0'}`} />
                </button>

                {/* Excitation Button */}
                <button
                    onClick={onToggleExcitation}
                    className={`w-full group relative overflow-hidden rounded-lg p-4 transition-all duration-300 border ${
                        state.excitationLevel > 0
                        ? 'border-yellow-500 bg-yellow-900/30 text-yellow-100' 
                        : 'border-white/20 bg-white/5 text-gray-300 hover:border-yellow-400/50'
                    }`}
                >
                    <div className="flex items-center justify-between relative z-10">
                        <span className="font-bold tracking-wider">EXCITATION</span>
                        <Zap className={`w-5 h-5 ${state.excitationLevel > 0 ? 'fill-yellow-400 text-yellow-400 animate-pulse' : ''}`} />
                    </div>
                </button>

                {/* Reset Button */}
                <button
                    onClick={onReset}
                    className="w-full group rounded-lg p-3 transition-all duration-300 border border-white/10 bg-white/5 text-gray-400 hover:bg-red-900/20 hover:text-red-300 hover:border-red-500/30 flex items-center justify-center space-x-2 mt-4"
                >
                    <RefreshCw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
                    <span className="text-sm">RESET VIEW</span>
                </button>
            </div>
        </div>
      </div>
      
      {/* Bottom Center: Instruction */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-center pointer-events-none">
          <p className="text-cyan-500/50 text-xs tracking-[0.3em] font-mono">
              MOLECULAR DATA VISUALIZATION
          </p>
      </div>

      {/* Bottom Left: Fixed Camera Feed for Gestures */}
      {videoRef && canvasRef && (
        <div className="pointer-events-auto fixed bottom-5 left-5 w-60 h-44 rounded-lg overflow-hidden border border-cyan-500/30 bg-black/80 shadow-[0_0_20px_rgba(0,243,255,0.1)] z-50">
             {/* Header */}
             <div className="absolute top-0 left-0 right-0 px-2 py-1 bg-cyan-500/10 border-b border-cyan-500/20 text-cyan-400 text-[10px] font-mono tracking-widest z-10">
                GESTURE SENSOR INPUT
            </div>
            
            {/* Video Feed (Mirrored) */}
            <video 
                ref={videoRef}
                className="absolute top-0 left-0 w-full h-full object-cover transform -scale-x-100 opacity-50"
                playsInline
                autoPlay
                muted
            />

            {/* Skeleton Overlay (Mirrored) */}
            <canvas 
                ref={canvasRef}
                width={320}
                height={240}
                className="absolute top-0 left-0 w-full h-full object-cover transform -scale-x-100"
            />

            {/* Decorative Corners */}
            <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-cyan-400"></div>
            <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-cyan-400"></div>
        </div>
      )}
    </div>
  );
};

export default UIOverlay;