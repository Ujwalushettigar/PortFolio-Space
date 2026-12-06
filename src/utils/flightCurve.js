import * as THREE from 'three';
import {
  ASTEROID_BELT_LAYOUT,
  DESTINATION_PLANETS,
  SHIP_END_POSITION,
  SHIP_START_POSITION,
} from '../config/worldLayout.js';

/**
 * Builds the smooth centripetal CatmullRomCurve3 connecting start -> all 6 planet
 * flybys (passing cleanly through the asteroid corridor between Mars and Jupiter) -> end,
 * and computes exact arc-length stop parameters `stopT` at each planet's standoffDistance.
 */
export function buildExpeditionPath() {
  const beltStart = new THREE.Vector3(...ASTEROID_BELT_LAYOUT.startPosition);
  const beltEnd = new THREE.Vector3(...ASTEROID_BELT_LAYOUT.endPosition);
  const beltCenter = new THREE.Vector3(...ASTEROID_BELT_LAYOUT.center);
  const beltAxis = new THREE.Vector3().subVectors(beltEnd, beltStart).normalize();

  // Two corridor anchor points ensure the curve threads dead-center through the asteroid tunnel
  const beltEntry = beltCenter.clone().addScaledVector(beltAxis, -38);
  const beltExit = beltCenter.clone().addScaledVector(beltAxis, 38);

  const waypoints = [];
  waypoints.push(new THREE.Vector3(...SHIP_START_POSITION));

  DESTINATION_PLANETS.forEach((dest, idx) => {
    const p = new THREE.Vector3(...dest.position);
    const offset = new THREE.Vector3(...(dest.flybyOffset || [22, 0, 0]));
    waypoints.push(p.add(offset));

    // Insert asteroid belt corridor between Mars (index 2) and Jupiter (index 3)
    if (idx === 2) {
      waypoints.push(beltEntry, beltCenter, beltExit);
    }
  });

  waypoints.push(new THREE.Vector3(...SHIP_END_POSITION));

  const curve = new THREE.CatmullRomCurve3(waypoints, false, 'centripetal', 0.5);
  curve.arcLengthDivisions = 800;
  const totalLength = curve.getLength();

  // Sample curve once to locate closest t per flyby waypoint, then step back to standoffDistance
  const sampleCount = 1200;
  const samples = new Array(sampleCount + 1);
  for (let s = 0; s <= sampleCount; s++) {
    const t = s / sampleCount;
    samples[s] = { t, point: curve.getPointAt(t) };
  }

  const stops = DESTINATION_PLANETS.map((dest) => {
    const planetPos = new THREE.Vector3(...dest.position);
    const flybyPos = planetPos
      .clone()
      .add(new THREE.Vector3(...(dest.flybyOffset || [22, 0, 0])));

    let closestT = 0;
    let bestDistSq = Infinity;
    for (let s = 0; s <= sampleCount; s++) {
      const dSq = samples[s].point.distanceToSquared(flybyPos);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        closestT = samples[s].t;
      }
    }

    // Walk backward from closestT along arc length until reaching standoffDistance from planet center
    const dtStep = 0.4 / totalLength;
    let stopT = closestT;
    let prevT = closestT;
    while (stopT > 0) {
      const pt = curve.getPointAt(stopT);
      if (pt.distanceTo(planetPos) >= dest.standoffDistance) {
        break;
      }
      prevT = stopT;
      stopT = Math.max(0, stopT - dtStep);
    }

    // Binary refine between stopT and prevT for sub-unit standoff accuracy
    let lo = stopT;
    let hi = prevT;
    for (let iter = 0; iter < 12; iter++) {
      const mid = (lo + hi) * 0.5;
      if (curve.getPointAt(mid).distanceTo(planetPos) >= dest.standoffDistance) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    stopT = lo;

    const stopPoint = curve.getPointAt(stopT);
    const stopTangent = curve.getTangentAt(stopT).normalize();

    return {
      id: dest.id,
      index: dest.index,
      stopT,
      closestT,
      stopPoint,
      stopTangent,
      planetPos,
      actualStandoff: stopPoint.distanceTo(planetPos),
    };
  });

  return { curve, totalLength, stops };
}

export const EXPEDITION_PATH = buildExpeditionPath();
