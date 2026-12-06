import { useEffect, useState } from 'react';

const PLANET_DESKTOP_PATH = '/models/planets.glb';
const PLANET_MOBILE_PATH = '/models/planets-mobile.glb';
const SKYBOX_DESKTOP_PATH = '/models/nebula-skybox-4k.glb';
const SKYBOX_MOBILE_PATH = '/models/nebula-skybox.glb';

function readDeviceProfile() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isMobileOrLowEnd: false,
      isCoarsePointer: false,
      reducedMotion: false,
      planetModelPath: PLANET_DESKTOP_PATH,
      skyboxModelPath: SKYBOX_DESKTOP_PATH,
      asteroidCount: 200,
      starCount: 2200,
      dustCount: 360,
      exhaustParticleCount: 360,
      enableSpeedStreaks: true,
      dprMax: 2,
    };
  }

  const reducedMotion = Boolean(
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );
  const coarsePointer = Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches
  );
  const lowMemory =
    typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;

  const isMobileOrLowEnd =
    lowMemory || lowCores || coarsePointer || reducedMotion;

  return {
    isMobileOrLowEnd,
    isCoarsePointer: coarsePointer,
    reducedMotion,
    planetModelPath: isMobileOrLowEnd ? PLANET_MOBILE_PATH : PLANET_DESKTOP_PATH,
    skyboxModelPath: isMobileOrLowEnd ? SKYBOX_MOBILE_PATH : SKYBOX_DESKTOP_PATH,
    asteroidCount: isMobileOrLowEnd ? 70 : 200,
    starCount: isMobileOrLowEnd ? 1200 : 2200,
    dustCount: isMobileOrLowEnd ? 180 : 360,
    exhaustParticleCount: isMobileOrLowEnd ? 120 : 360,
    enableSpeedStreaks: !isMobileOrLowEnd && !reducedMotion,
    dprMax: isMobileOrLowEnd ? 1.25 : 2,
  };
}

/**
 * Evaluates device capability and motion preferences to choose desktop vs mobile GLB
 * and particle/asteroid/streak budgets.
 */
export function useDeviceProfile() {
  const [profile, setProfile] = useState(readDeviceProfile);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerQuery = window.matchMedia('(pointer: coarse)');
    const handleChange = () => setProfile(readDeviceProfile());

    motionQuery.addEventListener('change', handleChange);
    pointerQuery.addEventListener('change', handleChange);

    return () => {
      motionQuery.removeEventListener('change', handleChange);
      pointerQuery.removeEventListener('change', handleChange);
    };
  }, []);

  return profile;
}
