/**
 * World scale, ship alignment, camera frustum, and Phase 5 boost/steering constants.
 */

export const PLANET_TARGET_RADIUS = 10;
export const PLANET_RAW_RADIUS = 1.0001;
export const PLANET_SCALE = PLANET_TARGET_RADIUS / PLANET_RAW_RADIUS;

export const SHIP_TARGET_LENGTH = 2;
export const SHIP_RAW_LENGTH = 3.7558;
export const SHIP_SCALE = SHIP_TARGET_LENGTH / SHIP_RAW_LENGTH; // ~0.5325

// Raw model origin sits at landing-gear plane (Y = 0); geometric center is Y = 0.5227
export const SHIP_PIVOT_Y_OFFSET = -0.5227;

// Engine nozzle centers in raw spaceship.glb coordinates (inside the centered inner group)
export const SHIP_ENGINE_ANCHORS = {
  left: [-0.489, 0.597, 1.63],
  right: [0.48, 0.604, 1.63],
};

// Camera frustum & default inspection pose
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 3000;
export const CAMERA_FOV = 45;
export const DEV_CAMERA_POSITION = [3.2, 1.35, 3.6];

// Phase 5 Boost & Steering Configuration
export const BOOST_CONFIG = {
  normalMultiplier: 1.0,
  arrowUpMultiplier: 1.8,
  spaceMultiplier: 3.0,
  brakeMultiplier: 0.4,
  multiplierDampLambda: 5.5,
  // Keeps ship well inside the 11.5-unit asteroid corridor & clear of all planets
  maxLateralOffset: 5.5,
  steerSpeed: 9.5,
  lateralDampLambda: 6.0,
  steerRollAmount: 0.36,
  // Approach deceleration & fade zones (world units)
  normalApproachZone: 44,
  fastApproachZone: 68,
  normalBrakeDecel: 190,
  fastBrakeDecel: 360,
};
