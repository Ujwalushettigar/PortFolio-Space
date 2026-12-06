import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import NebulaSkybox from './NebulaSkybox';
import Starfield from './Starfield';
import Spaceship from './Spaceship';
import Planet from './Planet';
import AsteroidField from './AsteroidField';
import FlightPath from './FlightPath';
import ParticleSystem from './ParticleSystem';
import SpeedStreaks from './SpeedStreaks';
import CameraRig from './CameraRig';
import HUD from './HUD';
import {
  CAMERA_FAR,
  CAMERA_FOV,
  CAMERA_NEAR,
  DEV_CAMERA_POSITION,
} from '../config/scale';
import { DESTINATION_PLANETS } from '../config/worldLayout';
import { JOURNEY_STATES, useJourney } from '../hooks/useJourney';
import { useShipControls } from '../hooks/useShipControls';

function LoadingOverlay() {
  const { active, progress } = useProgress();
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));

  if (!active && clamped >= 100) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#03040a]/90 backdrop-blur-sm transition-opacity duration-500"
      aria-live="polite"
    >
      <div className="w-72 max-w-[85vw] rounded-xl border border-cyan-400/20 bg-slate-950/70 p-6 text-center shadow-2xl">
        <p className="text-[11px] font-semibold tracking-[0.26em] text-cyan-300/80 uppercase">
          Orbital Mission Control
        </p>
        <h1 className="mt-2 text-base font-medium tracking-wider text-slate-100">
          THE UJWAL EXPEDITION
        </h1>
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-200"
            style={{ width: `${clamped}%` }}
          />
        </div>
        <p className="mt-2.5 font-mono text-xs text-slate-400">
          Initializing systems... {clamped}%
        </p>
      </div>
    </div>
  );
}

function DevProfiler({ perfRef }) {
  const lastSampleRef = useRef(0);

  useFrame(({ gl }) => {
    const now = performance.now();
    const prev = lastSampleRef.current;
    lastSampleRef.current = now;
    if (prev <= 0 || !perfRef.current) return;

    const frameMs = now - prev;
    const p = perfRef.current;
    p.avgFrameMs = p.avgFrameMs === 0 ? frameMs : p.avgFrameMs * 0.9 + frameMs * 0.1;
    p.calls = gl.info.render.calls;
    p.triangles = gl.info.render.triangles;
    p.geometries = gl.info.memory.geometries;
    p.textures = gl.info.memory.textures;
    p.programs = gl.info.programs ? gl.info.programs.length : 0;
  });

  return null;
}

/**
 * Primary 3D cosmic expedition canvas coordinated by useJourney + useShipControls.
 */
export default function SpaceScene({ deviceProfile, skyboxEmissive = 0.62 }) {
  const [devOrbitEnabled, setDevOrbitEnabled] = useState(false);
  const [devToggles, setDevToggles] = useState({
    flames: true,
    particles: true,
    streaks: true,
    camBoostFx: true,
  });
  const leftAnchorRef = useRef(null);
  const rightAnchorRef = useRef(null);
  const perfRef = useRef({
    avgFrameMs: 0,
    calls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    programs: 0,
  });

  const toggleDevFeature = useCallback((key) => {
    setDevToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const {
    isCoarsePointer,
    reducedMotion,
    planetModelPath,
    skyboxModelPath,
    asteroidCount,
    starCount,
    dustCount,
    exhaustParticleCount,
    enableSpeedStreaks,
    dprMax,
  } = deviceProfile;

  const { controlsRef, debugInputRef, setTouchControl, resetAllControls } =
    useShipControls();
  const { journey, journeyRef, shipStateRef, actions } = useJourney({
    reducedMotion,
    controlsRef,
  });

  const toggleDevOrbit = useCallback(() => {
    setDevOrbitEnabled((prev) => !prev);
  }, []);

  useEffect(() => {
    useGLTF.preload(planetModelPath);
    useGLTF.preload(skyboxModelPath);
  }, [planetModelPath, skyboxModelPath]);

  // Clear held controls whenever leaving TRAVELLING so touch/key states never stick
  useEffect(() => {
    if (journey.state !== JOURNEY_STATES.TRAVELLING) {
      resetAllControls();
    }
  }, [journey.state, resetAllControls]);

  // Fold DEV keys 0..6 into useJourney, and O into OrbitControls toggle
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;

    const handleKeyDown = (event) => {
      if (event.repeat) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) {
        return;
      }

      if (event.key === 'o' || event.key === 'O') {
        setDevOrbitEnabled((prev) => !prev);
        return;
      }

      if (event.key === '0') {
        actions.resetToIntro();
        return;
      }

      const idx = Number.parseInt(event.key, 10);
      if (idx >= 1 && idx <= DESTINATION_PLANETS.length) {
        actions.jumpTo(idx - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#03040a]">
      <Canvas
        dpr={[1, dprMax]}
        camera={{
          position: DEV_CAMERA_POSITION,
          fov: CAMERA_FOV,
          near: CAMERA_NEAR,
          far: CAMERA_FAR,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
      >
        <color attach="background" args={['#03040a']} />

        {/* Soft fill + directional key light + cool cyan rim light */}
        <ambientLight intensity={0.45} color="#93a5cf" />
        <directionalLight position={[120, 140, -80]} intensity={2.2} color="#fff7ed" />
        <directionalLight position={[-110, -40, 90]} intensity={1.05} color="#38bdf8" />

        <Suspense fallback={null}>
          <NebulaSkybox
            modelPath={skyboxModelPath}
            emissiveIntensity={skyboxEmissive}
          />
          <Starfield
            starCount={starCount}
            dustCount={dustCount}
            reducedMotion={reducedMotion}
          />
          <FlightPath />

          {/* Spaceship updates shipStateRef first; ParticleSystem & CameraRig follow */}
          <Spaceship
            journeyRef={journeyRef}
            shipStateRef={shipStateRef}
            stepShip={actions.stepShip}
            leftAnchorRef={leftAnchorRef}
            rightAnchorRef={rightAnchorRef}
            showFlames={devToggles.flames}
            reducedMotion={reducedMotion}
          />

          {devToggles.particles && (
            <ParticleSystem
              capacity={exhaustParticleCount}
              journeyRef={journeyRef}
              shipStateRef={shipStateRef}
              leftAnchorRef={leftAnchorRef}
              rightAnchorRef={rightAnchorRef}
              reducedMotion={reducedMotion}
            />
          )}

          {enableSpeedStreaks && devToggles.streaks && (
            <SpeedStreaks journeyRef={journeyRef} shipStateRef={shipStateRef} />
          )}

          {DESTINATION_PLANETS.map((planetCfg) => (
            <Planet
              key={planetCfg.id}
              config={planetCfg}
              modelPath={planetModelPath}
              reducedMotion={reducedMotion}
            />
          ))}

          <AsteroidField count={asteroidCount} reducedMotion={reducedMotion} />

          <CameraRig
            journeyRef={journeyRef}
            shipStateRef={shipStateRef}
            reducedMotion={reducedMotion}
            enableBoostFx={devToggles.camBoostFx}
            devOrbitEnabled={devOrbitEnabled}
          />

          {import.meta.env.DEV && <DevProfiler perfRef={perfRef} />}
        </Suspense>
      </Canvas>

      <HUD
        journey={journey}
        actions={actions}
        shipStateRef={shipStateRef}
        controlsRef={controlsRef}
        debugInputRef={debugInputRef}
        perfRef={perfRef}
        devToggles={devToggles}
        onToggleDevFeature={toggleDevFeature}
        isCoarsePointer={isCoarsePointer}
        onTouchControl={setTouchControl}
        devOrbitEnabled={devOrbitEnabled}
        onToggleDevOrbit={toggleDevOrbit}
      />

      <LoadingOverlay />
    </div>
  );
}
