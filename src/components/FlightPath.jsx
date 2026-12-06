import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EXPEDITION_PATH } from '../utils/flightCurve';

/**
 * Renders the subtle orbital navigation spline and stop-point beacons along EXPEDITION_PATH.
 */
export default function FlightPath() {
  const { lineObj, beaconGeo, beaconMat, beaconTransforms } = useMemo(() => {
    const points = EXPEDITION_PATH.curve.getPoints(480);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const line = new THREE.Line(lineGeo, lineMat);

    const bGeo = new THREE.RingGeometry(0.85, 1.15, 24);
    const bMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const zAxis = new THREE.Vector3(0, 0, 1);
    const transforms = EXPEDITION_PATH.stops.map((stop) => {
      const quat = new THREE.Quaternion().setFromUnitVectors(zAxis, stop.stopTangent);
      const euler = new THREE.Euler().setFromQuaternion(quat);
      return {
        id: stop.id,
        position: [stop.stopPoint.x, stop.stopPoint.y, stop.stopPoint.z],
        rotation: [euler.x, euler.y, euler.z],
      };
    });

    return {
      lineObj: line,
      beaconGeo: bGeo,
      beaconMat: bMat,
      beaconTransforms: transforms,
    };
  }, []);

  useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      lineObj.material.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
    };
  }, [lineObj, beaconGeo, beaconMat]);

  return (
    <group>
      <primitive object={lineObj} />
      {beaconTransforms.map((b) => (
        <mesh
          key={b.id}
          geometry={beaconGeo}
          material={beaconMat}
          position={b.position}
          rotation={b.rotation}
        />
      ))}
    </group>
  );
}
