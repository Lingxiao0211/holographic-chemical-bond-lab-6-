import React, { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';

interface GestureControllerProps {
  controlsRef: React.RefObject<OrbitControlsImpl>;
  setSynthesized: (val: boolean) => void;
  setExcitationLevel: (val: number) => void;
  cycleMolecule: (direction: number) => void;
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
}

// MediaPipe types
declare global {
  interface Window {
    Hands: any;
    Camera: any;
    drawConnectors: any;
    drawLandmarks: any;
    HAND_CONNECTIONS: any;
  }
}

const GestureController: React.FC<GestureControllerProps> = ({ 
    controlsRef, 
    setSynthesized, 
    setExcitationLevel, 
    cycleMolecule,
    videoRef,
    canvasRef
}) => {
  const lastHandCentroid = useRef<{x: number, y: number} | null>(null);
  const lastCycleTime = useRef<number>(0); 
  const smoothedHandSize = useRef<number>(0.15); 
  
  useEffect(() => {
    let hands: any;
    let cameraUtils: any;

    // Retry mechanism to ensure global scripts are loaded
    const initMediaPipe = () => {
      if (!window.Hands || !window.Camera || !videoRef.current || !canvasRef.current) {
        console.log("Waiting for MediaPipe & Video Refs...");
        setTimeout(initMediaPipe, 500); // Retry every 500ms
        return;
      }

      console.log("Initializing MediaPipe Hands...");

      hands = new window.Hands({locateFile: (file: string) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
      }});

      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.7
      });

      hands.onResults((results: any) => {
        drawGestures(results);
        handleGestures(results);
      });

      // Initialize Camera
      cameraUtils = new window.Camera(videoRef.current, {
        onFrame: async () => {
          if (videoRef.current && hands) {
              await hands.send({image: videoRef.current});
          }
        },
        width: 320,
        height: 240
      });

      cameraUtils.start();
    };

    initMediaPipe();

    return () => {
        if (cameraUtils) cameraUtils.stop();
        if (hands) hands.close();
    };
  }, []); 

  const drawGestures = (results: any) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      // Clear canvas
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      if (results.multiHandLandmarks) {
        for (const landmarks of results.multiHandLandmarks) {
          if (window.drawConnectors) {
              window.drawConnectors(ctx, landmarks, window.HAND_CONNECTIONS, {color: '#00f3ff', lineWidth: 2});
          }
          if (window.drawLandmarks) {
              window.drawLandmarks(ctx, landmarks, {color: '#ffd700', lineWidth: 1, radius: 3});
          }
        }
      }
      ctx.restore();
  };

  const isFingerFolded = (landmarks: any[], tipIdx: number, mcpIdx: number, wristIdx: number = 0) => {
      const wrist = landmarks[wristIdx];
      const tip = landmarks[tipIdx];
      const mcp = landmarks[mcpIdx];
      
      const distTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
      const distMcp = Math.hypot(mcp.x - wrist.x, mcp.y - wrist.y);
      
      return distTip < distMcp || (distTip - distMcp) < 0.05; 
  };

  const handleGestures = (results: any) => {
    const landmarks = results.multiHandLandmarks;

    if (landmarks && landmarks.length >= 2) {
        setExcitationLevel(1.0);
    } else {
        setExcitationLevel(0.0);
    }

    if (!landmarks || landmarks.length === 0) {
      lastHandCentroid.current = null;
      return;
    }

    const primaryHand = landmarks[0];
    const centroid = { x: primaryHand[9].x, y: primaryHand[9].y };
    
    // Pinch Detection
    const thumbTip = primaryHand[4];
    const indexTip = primaryHand[8];
    const pinchDist = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
    
    if (pinchDist < 0.05) { 
        setSynthesized(true);
    } else {
        setSynthesized(false);
    }

    // Zoom Logic
    const wrist = primaryHand[0];
    const middleMcp = primaryHand[9];
    const rawPalmSize = Math.hypot(wrist.x - middleMcp.x, wrist.y - middleMcp.y);
    
    smoothedHandSize.current = THREE.MathUtils.lerp(smoothedHandSize.current, rawPalmSize, 0.05);
    
    if (controlsRef.current) {
        const targetDist = THREE.MathUtils.mapLinear(smoothedHandSize.current, 0.05, 0.25, 50, 10);
        const clampedDist = THREE.MathUtils.clamp(targetDist, 8, 60);
        
        const controls = controlsRef.current;
        const currentPos = controls.object.position;
        const target = controls.target;
        
        const direction = new THREE.Vector3().subVectors(currentPos, target).normalize();
        const newPos = target.clone().add(direction.multiplyScalar(clampedDist));
        
        controls.object.position.lerp(newPos, 0.05);
    }

    // Cycle Logic
    const indexFolded = isFingerFolded(primaryHand, 8, 5);
    const middleFolded = isFingerFolded(primaryHand, 12, 9);
    const ringFolded = isFingerFolded(primaryHand, 16, 13);
    const pinkyFolded = isFingerFolded(primaryHand, 20, 17);
    
    const isFist = indexFolded && middleFolded && ringFolded && pinkyFolded;

    if (isFist) {
        const tTip = primaryHand[4];
        const tMcp = primaryHand[2];
        const diffX = tTip.x - tMcp.x;
        
        const now = Date.now();
        if (now - lastCycleTime.current > 1200) { 
            if (diffX < -0.05) {
                cycleMolecule(-1);
                lastCycleTime.current = now;
            } else if (diffX > 0.05) {
                cycleMolecule(1);
                lastCycleTime.current = now;
            }
        }
    }

    // Rotation Logic
    if (lastHandCentroid.current && !isFist) {
        const dx = centroid.x - lastHandCentroid.current.x;
        const dy = centroid.y - lastHandCentroid.current.y;
        
        if (controlsRef.current && Math.abs(dx) < 0.15) {
            const rotateSpeed = 0.8; 
            const controls = controlsRef.current;
            const offset = new THREE.Vector3().subVectors(controls.object.position, controls.target);
            const sph = new THREE.Spherical().setFromVector3(offset);
            
            sph.theta -= dx * rotateSpeed; 
            sph.phi -= dy * rotateSpeed;
            sph.phi = Math.max(0.1, Math.min(Math.PI - 0.1, sph.phi));
            
            const newOffset = new THREE.Vector3().setFromSpherical(sph);
            controls.object.position.copy(controls.target.clone().add(newOffset));
            controls.update();
        }
    }

    lastHandCentroid.current = centroid;
  };

  return null; 
};

export default GestureController;