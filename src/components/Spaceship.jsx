import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  SHIP_ENGINE_ANCHORS,
  SHIP_PIVOT_Y_OFFSET,
  SHIP_SCALE,
} from '../config/scale';
import { JOURNEY_STATES } from '../hooks/useJourney';
import EngineBoost from './EngineBoost';

const SPACESHIP_MODEL_PATH = '/models/spaceship.glb';

/**
 * Hero spaceship driven by useJourney along EXPEDITION_PATH.
 * Keeps Phase 2 orientation (+Z outer forward via Y=PI inner rotation) and
 * centered fuselage Y pivot, attaching EngineBoost flames to the rear nozzles.
 */
export default function Spaceship({
  journeyRef,
  shipStateRef,
  diveRef = null,
  stepShip,
  leftAnchorRef,
  rightAnchorRef,
  showFlames = true,
  reducedMotion = false,
}) {
  const shipRootRef = useRef(null);
  const bankGroupRef = useRef(null);
  const hoverTimeRef = useRef(0);
  const scratchRef = useRef(null);
  const [debugVisible, setDebugVisible] = useState(false);

  const { scene } = useGLTF(SPACESHIP_MODEL_PATH);
  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;

    const handleKeyDown = (event) => {
      if (event.repeat) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) {
        return;
      }
      if (event.key === 'd' || event.key === 'D') {
        setDebugVisible((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const { anchorGeo, anchorMat, forwardArrow } = useMemo(() => {
    if (!import.meta.env.DEV) {
      return { anchorGeo: null, anchorMat: null, forwardArrow: null };
    }

    const geo = new THREE.SphereGeometry(0.11, 16, 12);
    const mat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const arrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 0),
      1.8,
      0x22d3ee,
      0.32,
      0.15
    );

    return { anchorGeo: geo, anchorMat: mat, forwardArrow: arrow };
  }, []);

  useEffect(() => {
    return () => {
      anchorGeo?.dispose();
      anchorMat?.dispose();
      if (forwardArrow) {
        forwardArrow.dispose?.();
        forwardArrow.line?.geometry?.dispose();
        forwardArrow.line?.material?.dispose();
        forwardArrow.cone?.geometry?.dispose();
        forwardArrow.cone?.material?.dispose();
      }
    };
  }, [anchorGeo, anchorMat, forwardArrow]);

  useFrame((_, rawDelta) => {
    const root = shipRootRef.current;
    const bankGroup = bankGroupRef.current;
    const j = journeyRef?.current;
    const s = shipStateRef?.current;
    if (!root || !bankGroup || !j || !s || !stepShip) return;

    if (!scratchRef.current) {
      scratchRef.current = {
        up: new THREE.Vector3(),
        basisMatrix: new THREE.Matrix4(),
        targetQuat: new THREE.Quaternion(),
      };
    }
    const m = scratchRef.current;

    const dt = stepShip(rawDelta);

    root.position.copy(s.position);

    // Build right-handed basis where +Z = tangent, +Y aligns upright
    m.up.crossVectors(s.tangent, s.right).normalize();
    m.basisMatrix.makeBasis(s.right, m.up, s.tangent);
    m.targetQuat.setFromRotationMatrix(m.basisMatrix);

    if (j.state === JOURNEY_STATES.INTRO) {
      root.quaternion.copy(m.targetQuat);
    } else {
      root.quaternion.slerp(m.targetQuat, 1 - Math.exp(-8 * dt));
    }

    const vis = diveRef?.current?.shipVisibility ?? 1;
    root.visible = vis > 0.03;
    root.scale.setScalar(THREE.MathUtils.clamp(vis, 0.001, 1));

    const isHolding = j.state !== JOURNEY_STATES.TRAVELLING;
    if (reducedMotion || !isHolding) {
      bankGroup.position.set(0, THREE.MathUtils.damp(bankGroup.position.y, 0, 6, dt), 0);
      bankGroup.rotation.set(0, 0, s.bankAngle);
    } else {
      hoverTimeRef.current += dt;
      const t = hoverTimeRef.current;
      bankGroup.position.set(0, Math.sin(t * 0.9) * 0.06, -(1 - vis) * 4.5);
      bankGroup.rotation.set(
        Math.cos(t * 0.5) * 0.016,
        0,
        s.bankAngle + Math.sin(t * 0.65) * 0.028
      );
    }
  });

  const showDebug = import.meta.env.DEV && debugVisible;

  return (
    <group ref={shipRootRef}>
      <group ref={bankGroupRef}>
        {/* Model nose is -Z; rotate Y=PI so outer +Z is forward */}
        <group scale={SHIP_SCALE} rotation={[0, Math.PI, 0]}>
          {/* Center vertical pivot at fuselage middle instead of landing gear */}
          <group position={[0, SHIP_PIVOT_Y_OFFSET, 0]}>
            <primitive object={clonedScene} />

            {/* Main rear nozzle anchors (+Z is rear inside this un-flipped group) */}
            <group
              ref={leftAnchorRef}
              name="engine-anchor-left"
              position={SHIP_ENGINE_ANCHORS.left}
            >
              {showFlames && (
                <EngineBoost
                  shipStateRef={shipStateRef}
                  seed={0}
                  reducedMotion={reducedMotion}
                />
              )}
              {showDebug && anchorGeo && anchorMat && (
                <mesh geometry={anchorGeo} material={anchorMat} />
              )}
            </group>
            <group
              ref={rightAnchorRef}
              name="engine-anchor-right"
              position={SHIP_ENGINE_ANCHORS.right}
            >
              {showFlames && (
                <EngineBoost
                  shipStateRef={shipStateRef}
                  seed={2.4}
                  reducedMotion={reducedMotion}
                />
              )}
              {showDebug && anchorGeo && anchorMat && (
                <mesh geometry={anchorGeo} material={anchorMat} />
              )}
            </group>
          </group>
        </group>

        {showDebug && forwardArrow && (
          <>
            <axesHelper args={[1.6]} />
            <primitive object={forwardArrow} />
          </>
        )}
      </group>
    </group>
  );
}

useGLTF.preload(SPACESHIP_MODEL_PATH);
