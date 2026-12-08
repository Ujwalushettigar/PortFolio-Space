import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { CAMERA_FOV } from '../config/scale';
import { DESTINATION_PLANETS } from '../config/worldLayout';
import { JOURNEY_STATES } from '../hooks/useJourney';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const INTRO_CAM_POS = new THREE.Vector3(9.5, 4.8, -13.5);
const INTRO_LOOK_AT = new THREE.Vector3(4.0, 1.5, 22.0);

/**
 * Coordinates the active camera with the journey state machine (ONE writer):
 * - INTRO: wide establishing shot of the ship and route ahead
 * - TRAVELLING / NEXT_DESTINATION: smooth trailing chase + boost FOV/distance/shake
 * - ARRIVED / DISPLAYING_INFORMATION / WAITING_FOR_USER / MISSION_COMPLETE:
 *   eases into each destination's framing pose
 * - DIVING_IN / DIVE_VIEW / DIVING_OUT: blends smoothly into close-up orbital dive poses
 * - DEV Orbit toggle (key O): cleanly hands control to OrbitControls and back
 */
export default function CameraRig({
  journeyRef,
  shipStateRef,
  diveRef = null,
  reducedMotion = false,
  enableBoostFx = true,
  devOrbitEnabled = false,
}) {
  const orbitRef = useRef(null);
  const initializedRef = useRef(false);
  const camStateRef = useRef(null);

  useEffect(() => {
    if (devOrbitEnabled && orbitRef.current && camStateRef.current) {
      orbitRef.current.target.copy(camStateRef.current.currentLook);
      orbitRef.current.update();
    }
  }, [devOrbitEnabled]);

  useFrame((state, rawDelta) => {
    const cam = state.camera;
    const j = journeyRef?.current;
    const s = shipStateRef?.current;
    if (!j || !s) return;

    if (!camStateRef.current) {
      camStateRef.current = {
        currentPos: new THREE.Vector3().copy(INTRO_CAM_POS),
        currentLook: new THREE.Vector3().copy(INTRO_LOOK_AT),
        desiredPos: new THREE.Vector3(),
        desiredLook: new THREE.Vector3(),
        normalPos: new THREE.Vector3(),
        normalLook: new THREE.Vector3(),
        divePos: new THREE.Vector3(),
        diveLook: new THREE.Vector3(),
        right: new THREE.Vector3(),
        shakeOffset: new THREE.Vector3(),
        boostSmooth: 0,
        shakeTime: 0,
      };
    }
    const c = camStateRef.current;

    if (!initializedRef.current) {
      initializedRef.current = true;
      cam.position.copy(INTRO_CAM_POS);
      cam.lookAt(INTRO_LOOK_AT);
      c.currentPos.copy(INTRO_CAM_POS);
      c.currentLook.copy(INTRO_LOOK_AT);
    }

    if (devOrbitEnabled) {
      c.currentPos.copy(cam.position);
      if (orbitRef.current) {
        c.currentLook.copy(orbitRef.current.target);
      }
      return;
    }

    const dt = Math.min(rawDelta, 0.05);
    const isTravelling = j.state === JOURNEY_STATES.TRAVELLING;
    const rawBoostPunch =
      isTravelling && enableBoostFx
        ? THREE.MathUtils.clamp(((s.boostVisual ?? 0.12) - 0.45) / 0.55, 0, 1)
        : 0;
    c.boostSmooth = THREE.MathUtils.damp(c.boostSmooth, rawBoostPunch, 5.0, dt);

    let posLambda = reducedMotion ? 12 : 3.2;
    let lookLambda = reducedMotion ? 12 : 4.5;
    let targetFov =
      reducedMotion || !enableBoostFx
        ? CAMERA_FOV
        : CAMERA_FOV + c.boostSmooth * 7.5;

    if (j.state === JOURNEY_STATES.INTRO) {
      c.desiredPos.copy(INTRO_CAM_POS);
      c.desiredLook.copy(INTRO_LOOK_AT);
      posLambda = reducedMotion ? 12 : 3.0;
      lookLambda = reducedMotion ? 12 : 3.5;
    } else if (isTravelling || j.state === JOURNEY_STATES.NEXT_DESTINATION) {
      c.right.crossVectors(WORLD_UP, s.tangent);
      if (c.right.lengthSq() < 1e-6) {
        c.right.set(1, 0, 0);
      } else {
        c.right.normalize();
      }

      const trailDist = 7.2 + (reducedMotion ? 0 : c.boostSmooth * 1.9);

      c.desiredPos
        .copy(s.position)
        .addScaledVector(s.tangent, -trailDist)
        .addScaledVector(WORLD_UP, 2.4)
        .addScaledVector(c.right, 0.7);

      c.desiredLook
        .copy(s.position)
        .addScaledVector(s.tangent, 14.0)
        .addScaledVector(WORLD_UP, 0.35);

      posLambda = reducedMotion ? 14 : s.isFastJump ? 6.2 : 3.8;
      lookLambda = reducedMotion ? 14 : s.isFastJump ? 7.5 : 5.5;
    } else {
      const dest = DESTINATION_PLANETS[j.activeIndex] || DESTINATION_PLANETS[0];
      const [px, py, pz] = dest.position;
      const [cx, cy, cz] = dest.cameraOffset;
      const [lx, ly, lz] = dest.lookAtOffset;

      c.normalPos.set(px + cx, py + cy, pz + cz);
      c.normalLook.set(px + lx, py + ly, pz + lz);

      const d = diveRef?.current;
      const diveBlend = d ? d.blend : 0;

      if (diveBlend > 0.0005 && dest.divePose) {
        const [dcx, dcy, dcz] = dest.divePose.cameraOffset;
        const [dlx, dly, dlz] = dest.divePose.lookAtOffset;

        c.divePos.set(dcx, dcy, dcz).applyAxisAngle(WORLD_UP, d.camOrbitYaw || 0);
        c.divePos.x += px;
        c.divePos.y += py;
        c.divePos.z += pz;

        c.diveLook.set(dlx, dly, dlz).applyAxisAngle(WORLD_UP, d.camOrbitYaw || 0);
        c.diveLook.x += px;
        c.diveLook.y += py + (d.camPitchDelta || 0);
        c.diveLook.z += pz;

        c.desiredPos.lerpVectors(c.normalPos, c.divePos, diveBlend);
        c.desiredLook.lerpVectors(c.normalLook, c.diveLook, diveBlend);

        const baseDiveFov = dest.divePose.fov ?? CAMERA_FOV;
        targetFov = THREE.MathUtils.lerp(
          CAMERA_FOV,
          baseDiveFov + (d.fovDelta || 0),
          diveBlend
        );
        posLambda = reducedMotion ? 14 : 4.2;
        lookLambda = reducedMotion ? 14 : 4.8;
      } else {
        c.desiredPos.copy(c.normalPos);
        c.desiredLook.copy(c.normalLook);
        posLambda = reducedMotion ? 12 : 2.6;
        lookLambda = reducedMotion ? 12 : 3.2;
      }
    }

    c.currentPos.x = THREE.MathUtils.damp(c.currentPos.x, c.desiredPos.x, posLambda, dt);
    c.currentPos.y = THREE.MathUtils.damp(c.currentPos.y, c.desiredPos.y, posLambda, dt);
    c.currentPos.z = THREE.MathUtils.damp(c.currentPos.z, c.desiredPos.z, posLambda, dt);

    c.currentLook.x = THREE.MathUtils.damp(c.currentLook.x, c.desiredLook.x, lookLambda, dt);
    c.currentLook.y = THREE.MathUtils.damp(c.currentLook.y, c.desiredLook.y, lookLambda, dt);
    c.currentLook.z = THREE.MathUtils.damp(c.currentLook.z, c.desiredLook.z, lookLambda, dt);

    const nextFov = THREE.MathUtils.damp(cam.fov, targetFov, reducedMotion ? 14 : 4.5, dt);
    if (Math.abs(cam.fov - nextFov) > 0.03) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }

    c.shakeOffset.set(0, 0, 0);
    if (!reducedMotion && enableBoostFx && isTravelling && c.boostSmooth > 0.38) {
      c.shakeTime += dt;
      const t = c.shakeTime;
      const amp = ((c.boostSmooth - 0.38) / 0.62) * 0.065;
      c.shakeOffset
        .set(
          Math.sin(t * 43) * 0.7 + Math.cos(t * 29) * 0.3,
          Math.cos(t * 37) * 0.7 + Math.sin(t * 53) * 0.3,
          0
        )
        .multiplyScalar(amp);
    }

    cam.position.copy(c.currentPos).add(c.shakeOffset);
    cam.lookAt(c.currentLook);
  });

  if (import.meta.env.DEV && devOrbitEnabled) {
    return (
      <OrbitControls
        ref={orbitRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={1.6}
        maxDistance={260}
      />
    );
  }

  return null;
}
