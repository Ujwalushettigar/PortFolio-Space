import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { HUD } from './HUD';
import { InfoPanel } from './InfoPanel';
import { DiveOverlay } from '../components/DiveOverlay';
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
function SceneLighting({ journeyRef, diveRef }) {
  const ambientRef = useRef(null);
  const globalKeyRef = useRef(null);
  const globalFillRef = useRef(null);
  const diveKeyRef = useRef(null);
  const diveRimRef = useRef(null);

  const keyTarget = useMemo(() => new THREE.Object3D(), []);
  const rimTarget = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const blend = diveRef?.current?.blend ?? 0;
    const j = journeyRef?.current;
    const dest =
      DESTINATION_PLANETS[j?.activeIndex ?? 0] || DESTINATION_PLANETS[0];

    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.45, 0.08, blend);
    }
    if (globalKeyRef.current) {
      globalKeyRef.current.intensity = THREE.MathUtils.lerp(2.2, 0.12, blend);
    }
    if (globalFillRef.current) {
      globalFillRef.current.intensity = THREE.MathUtils.lerp(1.05, 0.1, blend);
    }

    const [px, py, pz] = dest.position;
    const [kx, ky, kz] = dest.divePose?.keyLightOffset || [95, 35, 10];
    const [rx, ry, rz] = dest.divePose?.rimLightOffset || [-85, 45, 55];

    keyTarget.position.set(px, py, pz);
    keyTarget.updateMatrixWorld();
    rimTarget.position.set(px, py, pz);
    rimTarget.updateMatrixWorld();

    if (diveKeyRef.current) {
      diveKeyRef.current.position.set(px + kx, py + ky, pz + kz);
      diveKeyRef.current.intensity = blend * 3.1;
    }
    if (diveRimRef.current) {
      diveRimRef.current.position.set(px + rx, py + ry, pz + rz);
      diveRimRef.current.intensity = blend * 0.85;
    }
  });

  return (
    <>
      <primitive object={keyTarget} />
      <primitive object={rimTarget} />
      <ambientLight ref={ambientRef} intensity={0.45} color="#93a5cf" />
      <directionalLight
        ref={globalKeyRef}
        position={[120, 140, -80]}
        intensity={2.2}
        color="#fff7ed"
      />
      <directionalLight
        ref={globalFillRef}
        position={[-110, -40, 90]}
        intensity={1.05}
        color="#38bdf8"
      />
      <directionalLight
        ref={diveKeyRef}
        target={keyTarget}
        intensity={0}
        color="#fff1e6"
      />
      <directionalLight
        ref={diveRimRef}
        target={rimTarget}
        intensity={0}
        color="#60a5fa"
      />
    </>
  );
}

function checkIsDevMode() {
  if (import.meta.env.DEV) return true;
  if (typeof window !== 'undefined') {
    return new URLSearchParams(window.location.search).has('dev');
  }
  return false;
}

export default function SpaceScene({ deviceProfile, skyboxEmissive = 0.62 }) {
  const isDevMode = checkIsDevMode();
  const [devOrbitEnabled, setDevOrbitEnabled] = useState(false);
  const [hiddenPanelKey, setHiddenPanelKey] = useState(null);
  const [restoreProjectFocusIndex, setRestoreProjectFocusIndex] = useState(-1);
  const lastDiveItemRef = useRef(-1);
  const [devToggles, setDevToggles] = useState({
    flames: true,
    particles: true,
    streaks: true,
    camBoostFx: true,
  });
  const leftAnchorRef = useRef(null);
  const rightAnchorRef = useRef(null);
  const showToggleButtonRef = useRef(null);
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
    isMobileOrLowEnd,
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

  const {
    controlsRef,
    debugInputRef,
    setTouchControl,
    setControlsEnabled,
  } = useShipControls();
  const { journey, journeyRef, shipStateRef, diveRef, actions } = useJourney({
    reducedMotion,
    controlsRef,
  });

  const handleDiveProject = useCallback(
    (projectIdx) => {
      lastDiveItemRef.current = projectIdx;
      setRestoreProjectFocusIndex(-1);
      actions.startDive(projectIdx);
    },
    [actions]
  );

  const handleExitDive = useCallback(() => {
    setRestoreProjectFocusIndex(lastDiveItemRef.current);
    actions.exitDive();
  }, [actions]);

  const handleClearRestoreFocus = useCallback(() => {
    setRestoreProjectFocusIndex(-1);
  }, []);

  const isDiveState =
    journey.state === JOURNEY_STATES.DIVING_IN ||
    journey.state === JOURNEY_STATES.DIVE_VIEW ||
    journey.state === JOURNEY_STATES.DIVING_OUT;

  const panelKey =
    journey.state === JOURNEY_STATES.MISSION_COMPLETE
      ? 'mission-complete'
      : `dest-${journey.activeIndex}`;
  const isPanelHidden = hiddenPanelKey === panelKey;

  const togglePanelVisibility = useCallback(() => {
    setHiddenPanelKey((prev) => (prev === panelKey ? null : panelKey));
  }, [panelKey]);

  const hidePanel = useCallback(() => {
    setHiddenPanelKey(panelKey);
  }, [panelKey]);

  const toggleDevOrbit = useCallback(() => {
    setDevOrbitEnabled((prev) => !prev);
  }, []);

  useEffect(() => {
    useGLTF.preload(planetModelPath);
    useGLTF.preload(skyboxModelPath);
  }, [planetModelPath, skyboxModelPath]);

  // Enable keyboard/touch ship controls strictly during TRAVELLING; reset when leaving
  useEffect(() => {
    setControlsEnabled(journey.state === JOURNEY_STATES.TRAVELLING);
  }, [journey.state, setControlsEnabled]);

  // Fold DEV keys 0..6 into useJourney, and O into OrbitControls toggle
  useEffect(() => {
    if (!isDevMode) return undefined;

    const handleKeyDown = (event) => {
      if (event.repeat) return;
      const tag = event.target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        event.target?.isContentEditable
      ) {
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
  }, [actions, isDevMode]);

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

        {/* Coordinated ambient, cruise, and close-up dive lighting */}
        <SceneLighting journeyRef={journeyRef} diveRef={diveRef} />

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
            diveRef={diveRef}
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
              diveRef={diveRef}
              leftAnchorRef={leftAnchorRef}
              rightAnchorRef={rightAnchorRef}
              reducedMotion={reducedMotion}
            />
          )}

          {enableSpeedStreaks && devToggles.streaks && (
            <SpeedStreaks journeyRef={journeyRef} shipStateRef={shipStateRef} />
          )}

          {DESTINATION_PLANETS.map((planetCfg, idx) => (
            <Planet
              key={planetCfg.id}
              config={planetCfg}
              modelPath={planetModelPath}
              reducedMotion={reducedMotion}
              isMobileOrLowEnd={isMobileOrLowEnd}
              isDiving={isDiveState && journey.activeIndex === idx}
              diveRef={diveRef}
            />
          ))}

          <AsteroidField count={asteroidCount} reducedMotion={reducedMotion} />

          <CameraRig
            journeyRef={journeyRef}
            shipStateRef={shipStateRef}
            diveRef={diveRef}
            reducedMotion={reducedMotion}
            enableBoostFx={devToggles.camBoostFx}
            devOrbitEnabled={devOrbitEnabled}
          />

          {isDevMode && <DevProfiler perfRef={perfRef} />}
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
        isDevMode={isDevMode}
        isPanelHidden={isPanelHidden}
        onTogglePanel={togglePanelVisibility}
        showToggleButtonRef={showToggleButtonRef}
      />

      <InfoPanel
        journey={journey}
        actions={actions}
        isHidden={isPanelHidden}
        onHidePanel={hidePanel}
        showToggleButtonRef={showToggleButtonRef}
        onDiveProject={handleDiveProject}
        restoreFocusIndex={
          journey.state === JOURNEY_STATES.WAITING_FOR_USER
            ? restoreProjectFocusIndex
            : -1
        }
        onClearRestoreFocus={handleClearRestoreFocus}
        reducedMotion={reducedMotion}
      />

      {journey.state === JOURNEY_STATES.DIVE_VIEW && (
        <DiveOverlay
          projectIndex={journey.diveItemIndex}
          accentColor={
            DESTINATION_PLANETS[journey.activeIndex]?.accentColor || '#fb7185'
          }
          onSelectProject={actions.setDiveItem}
          onBack={handleExitDive}
          reducedMotion={reducedMotion}
        />
      )}

      <LoadingOverlay />
    </div>
  );
}
