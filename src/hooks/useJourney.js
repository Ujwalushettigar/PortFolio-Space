import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import * as THREE from 'three';
import { BOOST_CONFIG } from '../config/scale.js';
import {
  DESTINATION_PLANETS,
  MARS_PROJECT_DIVE_POSES,
} from '../config/worldLayout.js';
import { EXPEDITION_PATH } from '../utils/flightCurve.js';

export const JOURNEY_STATES = {
  INTRO: 'INTRO',
  TRAVELLING: 'TRAVELLING',
  ARRIVED: 'ARRIVED',
  DISPLAYING_INFORMATION: 'DISPLAYING_INFORMATION',
  WAITING_FOR_USER: 'WAITING_FOR_USER',
  DIVING_IN: 'DIVING_IN',
  DIVE_VIEW: 'DIVE_VIEW',
  DIVING_OUT: 'DIVING_OUT',
  NEXT_DESTINATION: 'NEXT_DESTINATION',
  MISSION_COMPLETE: 'MISSION_COMPLETE',
};

const WORLD_UP = new THREE.Vector3(0, 1, 0);

/**
 * Pure kinematic step function for the spaceship along EXPEDITION_PATH.
 * Exported so stop accuracy under continuous Space boost can be unit-verified directly.
 */
export function advanceShipState({
  shipState,
  journeyState,
  targetIndex,
  controls,
  rawDelta,
  reducedMotion = false,
  onArrived,
}) {
  const dt = Math.min(rawDelta, 0.05);
  const s = shipState;
  const { curve, totalLength, stops } = EXPEDITION_PATH;
  const isTravelling = journeyState === JOURNEY_STATES.TRAVELLING;

  if (isTravelling) {
    const targetStop = stops[targetIndex];
    const targetT = targetStop ? targetStop.stopT : 0;
    const diffT = targetT - s.progress;
    const distUnits = diffT * totalLength;
    const absDist = Math.abs(distUnits);
    const dir = distUnits >= 0 ? 1 : -1;

    if (absDist <= 0.14) {
      s.progress = targetT;
      s.speed = 0;
      s.isFastJump = false;
      s.boostMultiplier = 1;
      s.targetLateral = 0;
      s.lateralOffset = THREE.MathUtils.damp(
        s.lateralOffset,
        0,
        BOOST_CONFIG.lateralDampLambda,
        dt
      );
      onArrived?.();
    } else {
      // 1. Boost multiplier from input, fading smoothly back to 1 near stop
      let rawMult = BOOST_CONFIG.normalMultiplier;
      if (controls?.maxBoost) {
        rawMult = BOOST_CONFIG.spaceMultiplier;
      } else if (controls?.accelerate) {
        rawMult = BOOST_CONFIG.arrowUpMultiplier;
      } else if (controls?.decelerate) {
        rawMult = BOOST_CONFIG.brakeMultiplier;
      }

      const approachZone = s.isFastJump
        ? BOOST_CONFIG.fastApproachZone
        : BOOST_CONFIG.normalApproachZone;
      const approachFactor = THREE.MathUtils.smoothstep(absDist, 8, approachZone);
      const effectiveTargetMult = 1.0 + (rawMult - 1.0) * approachFactor;

      s.boostMultiplier = THREE.MathUtils.damp(
        s.boostMultiplier,
        effectiveTargetMult,
        BOOST_CONFIG.multiplierDampLambda,
        dt
      );

      // 2. Kinematic braking ceiling from remaining distance (guarantees zero overshoot at 3x boost)
      const baseSpeed = s.isFastJump ? s.fastCruiseSpeed : s.cruiseSpeed;
      const decelEaseZone = s.isFastJump ? 64 : 42;
      const brakeDecel = s.isFastJump
        ? BOOST_CONFIG.fastBrakeDecel
        : BOOST_CONFIG.normalBrakeDecel;
      const brakeCap = Math.sqrt(2 * brakeDecel * Math.max(absDist, 0));

      let desiredMag = baseSpeed * s.boostMultiplier;
      if (absDist < decelEaseZone) {
        desiredMag = Math.min(
          desiredMag,
          Math.max(
            baseSpeed * Math.sqrt(absDist / decelEaseZone),
            Math.min(absDist * 4.5, 2.2)
          )
        );
      }
      desiredMag = Math.min(
        desiredMag,
        Math.max(brakeCap, Math.min(absDist * 4.5, 2.2))
      );

      const targetSpeed = dir * desiredMag;
      const isBraking = Math.abs(s.speed) > desiredMag;
      const accelLambda = isBraking ? 9.5 : s.isFastJump ? 4.8 : 3.2;
      s.speed = THREE.MathUtils.damp(s.speed, targetSpeed, accelLambda, dt);

      // Hard kinematic cap inside approachZone so high-speed boost cannot overshoot stopT
      if (absDist < approachZone) {
        const safeCap = Math.max(brakeCap, 2.2);
        if (Math.abs(s.speed) > safeCap) {
          s.speed = dir * safeCap;
        }
      }

      const nextProgress = s.progress + (s.speed * dt) / totalLength;
      const crossed =
        (dir > 0 && nextProgress >= targetT) ||
        (dir < 0 && nextProgress <= targetT);

      if (crossed) {
        s.progress = targetT;
        s.speed = 0;
        s.isFastJump = false;
        s.boostMultiplier = 1;
        onArrived?.();
      } else {
        s.progress = THREE.MathUtils.clamp(nextProgress, 0, 1);
      }

      // 3. Lateral steering (+s.right = screen left, -s.right = screen right)
      const steerDir =
        (controls?.steerLeft ? 1 : 0) + (controls?.steerRight ? -1 : 0);

      if (steerDir !== 0 && approachFactor > 0.15) {
        s.targetLateral = THREE.MathUtils.clamp(
          s.targetLateral + steerDir * BOOST_CONFIG.steerSpeed * dt,
          -BOOST_CONFIG.maxLateralOffset,
          BOOST_CONFIG.maxLateralOffset
        );
      } else {
        s.targetLateral = THREE.MathUtils.damp(
          s.targetLateral,
          0,
          BOOST_CONFIG.lateralDampLambda,
          dt
        );
      }

      const desiredLateral = s.targetLateral * approachFactor;
      s.lateralOffset = THREE.MathUtils.damp(
        s.lateralOffset,
        desiredLateral,
        BOOST_CONFIG.lateralDampLambda,
        dt
      );
      s.steerRoll = THREE.MathUtils.damp(
        s.steerRoll,
        reducedMotion ? 0 : -steerDir * BOOST_CONFIG.steerRollAmount * approachFactor,
        7.0,
        dt
      );
    }
  } else {
    s.speed = THREE.MathUtils.damp(s.speed, 0, 8, dt);
    s.boostMultiplier = THREE.MathUtils.damp(s.boostMultiplier, 1, 6, dt);
    s.targetLateral = THREE.MathUtils.damp(
      s.targetLateral,
      0,
      BOOST_CONFIG.lateralDampLambda,
      dt
    );
    s.lateralOffset = THREE.MathUtils.damp(
      s.lateralOffset,
      0,
      BOOST_CONFIG.lateralDampLambda,
      dt
    );
    s.steerRoll = THREE.MathUtils.damp(s.steerRoll, 0, 7.0, dt);
  }

  // 4. Sample spline + orthonormal basis + apply lateral offset
  curve.getPointAt(s.progress, s.position);
  curve.getTangentAt(s.progress, s.tangent).normalize();

  s.right.crossVectors(WORLD_UP, s.tangent);
  if (s.right.lengthSq() < 1e-6) {
    s.right.set(1, 0, 0);
  } else {
    s.right.normalize();
  }

  s.position.addScaledVector(s.right, s.lateralOffset);

  // 5. Curvature banking + steering roll
  let targetBank = s.steerRoll;
  if (!reducedMotion && isTravelling && Math.abs(s.speed) > 0.5) {
    const tA = THREE.MathUtils.clamp(s.progress + 0.006, 0, 1);
    const tB = THREE.MathUtils.clamp(s.progress - 0.006, 0, 1);
    curve.getTangentAt(tA, s.tanAhead);
    curve.getTangentAt(tB, s.tanBehind);
    s.curvature.subVectors(s.tanAhead, s.tanBehind);
    const turnLateral = s.curvature.dot(s.right);
    const speedRatio = Math.min(Math.abs(s.speed) / s.cruiseSpeed, 1.5);
    targetBank += THREE.MathUtils.clamp(-turnLateral * 18 * speedRatio, -0.35, 0.35);
  }
  s.bankAngle = THREE.MathUtils.damp(
    s.bankAngle,
    THREE.MathUtils.clamp(targetBank, -0.55, 0.55),
    6.0,
    dt
  );

  // 6. Smooth boostVisual [0..1] for engine flames, particles, speed streaks & camera
  let targetBoostVisual = 0.12; // low idle glow when holding
  if (isTravelling) {
    const speedNorm = Math.abs(s.speed) / s.cruiseSpeed;
    if (s.isFastJump || s.boostMultiplier >= 2.2) {
      targetBoostVisual = THREE.MathUtils.clamp(0.75 + (s.boostMultiplier - 2.0) * 0.25, 0.75, 1.0);
    } else if (s.boostMultiplier > 1.05) {
      targetBoostVisual = THREE.MathUtils.clamp(
        0.45 + ((s.boostMultiplier - 1.0) / 2.0) * 0.55,
        0.45,
        1.0
      );
    } else if (s.boostMultiplier < 0.85) {
      targetBoostVisual = 0.2; // braking
    } else {
      targetBoostVisual = THREE.MathUtils.clamp(0.14 + speedNorm * 0.31, 0.14, 0.45);
    }
  }
  s.boostVisual = THREE.MathUtils.damp(s.boostVisual, targetBoostVisual, 6.5, dt);

  return dt;
}

/**
 * Single source of truth for THE UJWAL EXPEDITION journey state machine.
 * Discrete UI transitions live in React state; continuous per-frame values
 * live in `shipStateRef` and are stepped cleanly via `stepShip(dt)`.
 */
export function useJourney({ reducedMotion = false, controlsRef } = {}) {
  const [journey, setJourney] = useState({
    state: JOURNEY_STATES.INTRO,
    activeIndex: 0,
    targetIndex: 0,
    diveItemIndex: -1,
  });

  const journeyRef = useRef(journey);
  const timerRef = useRef(null);
  const diveTweenRef = useRef(null);

  const diveRef = useRef({
    blend: 0,
    shipVisibility: 1,
    planetYawOffset: 0,
    camOrbitYaw: 0,
    camPitchDelta: 0,
    fovDelta: 0,
  });

  const shipStateRef = useRef({
    progress: 0,
    speed: 0,
    cruiseSpeed: 42,
    fastCruiseSpeed: 125,
    boostMultiplier: 1,
    boostVisual: 0.12,
    lateralOffset: 0,
    targetLateral: 0,
    steerRoll: 0,
    isFastJump: false,
    bankAngle: 0,
    position: EXPEDITION_PATH.curve.getPointAt(0).clone(),
    tangent: EXPEDITION_PATH.curve.getTangentAt(0).normalize(),
    right: new THREE.Vector3(1, 0, 0),
    tanAhead: new THREE.Vector3(),
    tanBehind: new THREE.Vector3(),
    curvature: new THREE.Vector3(),
  });

  const killDiveTween = useCallback(() => {
    if (diveTweenRef.current) {
      diveTweenRef.current.kill();
      diveTweenRef.current = null;
    }
    gsap.killTweensOf(diveRef.current);
  }, []);

  const cancelDiveImmediate = useCallback(() => {
    killDiveTween();
    const d = diveRef.current;
    d.blend = 0;
    d.shipVisibility = 1;
    d.planetYawOffset = 0;
    d.camOrbitYaw = 0;
    d.camPitchDelta = 0;
    d.fovDelta = 0;
  }, [killDiveTween]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const commitJourney = useCallback((next) => {
    journeyRef.current = next;
    setJourney(next);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      killDiveTween();
    };
  }, [clearTimers, killDiveTween]);

  const start = useCallback(() => {
    clearTimers();
    cancelDiveImmediate();
    shipStateRef.current.isFastJump = false;
    commitJourney({
      state: JOURNEY_STATES.TRAVELLING,
      activeIndex: 0,
      targetIndex: 0,
      diveItemIndex: -1,
    });
  }, [clearTimers, cancelDiveImmediate, commitJourney]);

  const resetToIntro = useCallback(() => {
    clearTimers();
    cancelDiveImmediate();
    const s = shipStateRef.current;
    s.progress = 0;
    s.speed = 0;
    s.boostMultiplier = 1;
    s.boostVisual = 0.12;
    s.lateralOffset = 0;
    s.targetLateral = 0;
    s.steerRoll = 0;
    s.bankAngle = 0;
    s.isFastJump = false;
    s.position.copy(EXPEDITION_PATH.curve.getPointAt(0));
    s.tangent.copy(EXPEDITION_PATH.curve.getTangentAt(0)).normalize();
    commitJourney({
      state: JOURNEY_STATES.INTRO,
      activeIndex: 0,
      targetIndex: 0,
      diveItemIndex: -1,
    });
  }, [clearTimers, cancelDiveImmediate, commitJourney]);

  const notifyArrived = useCallback(() => {
    const curr = journeyRef.current;
    if (curr.state !== JOURNEY_STATES.TRAVELLING) return;

    clearTimers();
    const arrivedIdx = curr.targetIndex;
    commitJourney({
      state: JOURNEY_STATES.ARRIVED,
      activeIndex: arrivedIdx,
      targetIndex: arrivedIdx,
      diveItemIndex: -1,
    });

    const infoDelay = reducedMotion ? 100 : 520;
    const waitDelay = reducedMotion ? 80 : 420;

    timerRef.current = setTimeout(() => {
      commitJourney({
        state: JOURNEY_STATES.DISPLAYING_INFORMATION,
        activeIndex: arrivedIdx,
        targetIndex: arrivedIdx,
        diveItemIndex: -1,
      });

      timerRef.current = setTimeout(() => {
        commitJourney({
          state: JOURNEY_STATES.WAITING_FOR_USER,
          activeIndex: arrivedIdx,
          targetIndex: arrivedIdx,
          diveItemIndex: -1,
        });
      }, waitDelay);
    }, infoDelay);
  }, [clearTimers, commitJourney, reducedMotion]);

  const stepShip = useCallback(
    (rawDelta) =>
      advanceShipState({
        shipState: shipStateRef.current,
        journeyState: journeyRef.current.state,
        targetIndex: journeyRef.current.targetIndex,
        controls: controlsRef?.current,
        rawDelta,
        reducedMotion,
        onArrived: notifyArrived,
      }),
    [controlsRef, notifyArrived, reducedMotion]
  );

  const continueMission = useCallback(() => {
    const curr = journeyRef.current;
    if (curr.state !== JOURNEY_STATES.WAITING_FOR_USER) return;

    clearTimers();
    cancelDiveImmediate();
    if (curr.activeIndex >= DESTINATION_PLANETS.length - 1) {
      commitJourney({
        state: JOURNEY_STATES.MISSION_COMPLETE,
        activeIndex: curr.activeIndex,
        targetIndex: curr.activeIndex,
        diveItemIndex: -1,
      });
      return;
    }

    const nextIdx = curr.activeIndex + 1;
    shipStateRef.current.isFastJump = false;
    commitJourney({
      state: JOURNEY_STATES.NEXT_DESTINATION,
      activeIndex: nextIdx,
      targetIndex: nextIdx,
      diveItemIndex: -1,
    });

    const launchDelay = reducedMotion ? 40 : 180;
    timerRef.current = setTimeout(() => {
      commitJourney({
        state: JOURNEY_STATES.TRAVELLING,
        activeIndex: nextIdx,
        targetIndex: nextIdx,
        diveItemIndex: -1,
      });
    }, launchDelay);
  }, [clearTimers, cancelDiveImmediate, commitJourney, reducedMotion]);

  const jumpTo = useCallback(
    (index) => {
      const clampedIdx = THREE.MathUtils.clamp(
        index,
        0,
        DESTINATION_PLANETS.length - 1
      );
      clearTimers();
      cancelDiveImmediate();
      shipStateRef.current.isFastJump = true;
      commitJourney({
        state: JOURNEY_STATES.TRAVELLING,
        activeIndex: clampedIdx,
        targetIndex: clampedIdx,
        diveItemIndex: -1,
      });
    },
    [clearTimers, cancelDiveImmediate, commitJourney]
  );

  const previous = useCallback(() => {
    const curr = journeyRef.current;
    const prevIdx = Math.max(0, curr.activeIndex - 1);
    jumpTo(prevIdx);
  }, [jumpTo]);

  const startDive = useCallback(
    (itemIndex = 0) => {
      const curr = journeyRef.current;
      const canDive =
        curr.state === JOURNEY_STATES.DISPLAYING_INFORMATION ||
        curr.state === JOURNEY_STATES.WAITING_FOR_USER ||
        curr.state === JOURNEY_STATES.DIVING_IN ||
        curr.state === JOURNEY_STATES.DIVE_VIEW ||
        curr.state === JOURNEY_STATES.DIVING_OUT;
      if (!canDive) return;

      clearTimers();
      killDiveTween();

      const safeIdx = Math.max(
        0,
        Math.min(itemIndex, MARS_PROJECT_DIVE_POSES.length - 1)
      );
      const pose = MARS_PROJECT_DIVE_POSES[safeIdx] || MARS_PROJECT_DIVE_POSES[0];
      const destIdx = curr.activeIndex;

      commitJourney({
        state: JOURNEY_STATES.DIVING_IN,
        activeIndex: destIdx,
        targetIndex: destIdx,
        diveItemIndex: safeIdx,
      });

      diveTweenRef.current = gsap.to(diveRef.current, {
        blend: 1,
        shipVisibility: 0,
        planetYawOffset: pose.planetYawOffset,
        camOrbitYaw: pose.camOrbitYaw,
        camPitchDelta: pose.camPitchDelta,
        fovDelta: pose.fovDelta,
        duration: reducedMotion ? 0.16 : 1.1,
        ease: 'power2.inOut',
        onComplete: () => {
          diveTweenRef.current = null;
          if (journeyRef.current.state === JOURNEY_STATES.DIVING_IN) {
            commitJourney({
              state: JOURNEY_STATES.DIVE_VIEW,
              activeIndex: destIdx,
              targetIndex: destIdx,
              diveItemIndex: safeIdx,
            });
          }
        },
      });
    },
    [clearTimers, killDiveTween, commitJourney, reducedMotion]
  );

  const setDiveItem = useCallback(
    (itemIndex) => {
      const curr = journeyRef.current;
      if (
        curr.state !== JOURNEY_STATES.DIVE_VIEW &&
        curr.state !== JOURNEY_STATES.DIVING_IN
      ) {
        return;
      }

      killDiveTween();
      const total = MARS_PROJECT_DIVE_POSES.length;
      const safeIdx = ((itemIndex % total) + total) % total;
      const pose = MARS_PROJECT_DIVE_POSES[safeIdx] || MARS_PROJECT_DIVE_POSES[0];

      commitJourney({
        state: JOURNEY_STATES.DIVE_VIEW,
        activeIndex: curr.activeIndex,
        targetIndex: curr.activeIndex,
        diveItemIndex: safeIdx,
      });

      diveTweenRef.current = gsap.to(diveRef.current, {
        blend: 1,
        shipVisibility: 0,
        planetYawOffset: pose.planetYawOffset,
        camOrbitYaw: pose.camOrbitYaw,
        camPitchDelta: pose.camPitchDelta,
        fovDelta: pose.fovDelta,
        duration: reducedMotion ? 0.12 : 0.72,
        ease: 'power2.inOut',
        onComplete: () => {
          diveTweenRef.current = null;
        },
      });
    },
    [killDiveTween, commitJourney, reducedMotion]
  );

  const exitDive = useCallback(() => {
    const curr = journeyRef.current;
    if (
      curr.state !== JOURNEY_STATES.DIVING_IN &&
      curr.state !== JOURNEY_STATES.DIVE_VIEW
    ) {
      return;
    }

    clearTimers();
    killDiveTween();

    const destIdx = curr.activeIndex;
    commitJourney({
      state: JOURNEY_STATES.DIVING_OUT,
      activeIndex: destIdx,
      targetIndex: destIdx,
      diveItemIndex: curr.diveItemIndex,
    });

    diveTweenRef.current = gsap.to(diveRef.current, {
      blend: 0,
      shipVisibility: 1,
      planetYawOffset: 0,
      camOrbitYaw: 0,
      camPitchDelta: 0,
      fovDelta: 0,
      duration: reducedMotion ? 0.14 : 0.85,
      ease: 'power2.inOut',
      onComplete: () => {
        diveTweenRef.current = null;
        if (journeyRef.current.state === JOURNEY_STATES.DIVING_OUT) {
          commitJourney({
            state: JOURNEY_STATES.WAITING_FOR_USER,
            activeIndex: destIdx,
            targetIndex: destIdx,
            diveItemIndex: -1,
          });
        }
      },
    });
  }, [clearTimers, killDiveTween, commitJourney, reducedMotion]);

  return {
    journey,
    journeyRef,
    shipStateRef,
    diveRef,
    actions: {
      start,
      resetToIntro,
      continueMission,
      previous,
      jumpTo,
      stepShip,
      startDive,
      setDiveItem,
      exitDive,
    },
  };
}
