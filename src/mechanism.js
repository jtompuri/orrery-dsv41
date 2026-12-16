/**
 * Pure mechanism description for the orrery.
 *
 * The drive angle is the only animated mechanical value.  Every tube angle,
 * planet position and readout value below is a pure function of it.
 * Units: world units, radians, seconds.  World convention: Y is up and angles
 * on the floor plan are measured from +X towards +Z.
 */

export const TAU = Math.PI * 2;

export const GEAR = Object.freeze({
  module: 0.02,
  thickness: 0.07,
  totalTeeth: 144,
  centerDistance: 1.44,
  driveShaftX: -1.44,
  driveShaftRadius: 0.07,
  tipAddendum: 1.0,
  rootDedendum: 1.25,
  halfPitchFraction: 0.38,
  halfTipFraction: 0.55,
  halfRootGrowth: 1.25,
});

/** Drive angle rate at the 1x setting: Mercury's tube turns in 8 s. */
export const DRIVE_RATE_AT_1X = TAU / 88;

/** All planets orbit in this horizontal plane. */
export const ORBITAL_PLANE_Y = 2.15;

export const SUN = Object.freeze({ center: [0, 2.15, 0], radius: 0.38 });

/** Layer order is fixed: Mercury innermost/lowest, Saturn outermost/highest. */
export const PLANETS = Object.freeze([
  Object.freeze({
    name: 'Mercury', layer: 0, driveTeeth: 132, tubeTeeth: 12, gearY: 0.45,
    tubeInner: 0.04, tubeOuter: 0.06, armY: 1.62, orbitRadius: 0.75,
    planetRadius: 0.05, armOffsetDeg: 20, periodDays: 87.969,
  }),
  Object.freeze({
    name: 'Venus', layer: 1, driveTeeth: 117, tubeTeeth: 27, gearY: 0.59,
    tubeInner: 0.07, tubeOuter: 0.09, armY: 1.57, orbitRadius: 1.10,
    planetRadius: 0.085, armOffsetDeg: 135, periodDays: 224.701,
  }),
  Object.freeze({
    name: 'Earth', layer: 2, driveTeeth: 105, tubeTeeth: 39, gearY: 0.73,
    tubeInner: 0.10, tubeOuter: 0.12, armY: 1.52, orbitRadius: 1.50,
    planetRadius: 0.09, armOffsetDeg: 250, periodDays: 365.256,
  }),
  Object.freeze({
    name: 'Mars', layer: 3, driveTeeth: 84, tubeTeeth: 60, gearY: 0.87,
    tubeInner: 0.13, tubeOuter: 0.15, armY: 1.47, orbitRadius: 1.90,
    planetRadius: 0.07, armOffsetDeg: 320, periodDays: 686.980,
  }),
  Object.freeze({
    name: 'Jupiter', layer: 4, driveTeeth: 26, tubeTeeth: 118, gearY: 1.01,
    tubeInner: 0.16, tubeOuter: 0.18, armY: 1.42, orbitRadius: 2.50,
    planetRadius: 0.19, armOffsetDeg: 75, periodDays: 4332.59,
  }),
  Object.freeze({
    name: 'Saturn', layer: 5, driveTeeth: 12, tubeTeeth: 132, gearY: 1.15,
    tubeInner: 0.19, tubeOuter: 0.21, armY: 1.37, orbitRadius: 3.15,
    planetRadius: 0.16, armOffsetDeg: 200, periodDays: 10759.22,
  }),
]);

export function planetByName(name) {
  return PLANETS.find((p) => p.name === name) || null;
}

/** The exact tooth profile from the specification. */
export function toothProfile(teeth) {
  const pitchStep = TAU / teeth;
  const rPitch = GEAR.module * teeth / 2;
  const halfPitch = 0.38 * pitchStep / 2;
  const halfTip = 0.55 * halfPitch;
  return {
    teeth,
    pitchStep,
    rPitch,
    rTip: rPitch + GEAR.tipAddendum * GEAR.module,
    rRoot: rPitch - GEAR.rootDedendum * GEAR.module,
    halfPitch,
    halfTip,
    halfRoot: halfPitch + (halfPitch - halfTip) * GEAR.halfRootGrowth,
  };
}

/** Mesh phase for a tube gear. */
export function meshOffset(tubeTeeth) {
  return Math.PI - Math.PI / tubeTeeth;
}

/** Tube angle for a layer, derived from the drive angle alone. */
export function tubeAngle(driveAngle, layer) {
  const p = typeof layer === 'number' ? PLANETS[layer] : layer;
  return -(p.driveTeeth / p.tubeTeeth) * driveAngle + meshOffset(p.tubeTeeth);
}

/** Planet-arm angle: the arm offset is a fixed part of the arm. */
export function armAngle(driveAngle, layer) {
  const p = typeof layer === 'number' ? PLANETS[layer] : layer;
  return tubeAngle(driveAngle, p) + p.armOffsetDeg * Math.PI / 180;
}

/** Complete mechanical state for a drive angle. */
export function mechanismState(driveAngle) {
  return PLANETS.map((p) => {
    const tube = tubeAngle(driveAngle, p);
    const arm = tube + p.armOffsetDeg * Math.PI / 180;
    return {
      name: p.name,
      driveAngle,
      driveGearAngle: driveAngle,
      tubeAngle: tube,
      armAngle: arm,
      orbitRadius: p.orbitRadius,
      x: p.orbitRadius * Math.cos(arm),
      z: p.orbitRadius * Math.sin(arm),
    };
  });
}

/** Turn counter / Earth-year readout. */
export function readout(driveAngle) {
  const turns = driveAngle / TAU;
  return { turns, earthYears: turns * 105 / 39 };
}

/** Logarithmic speed slider: t in [0,1] maps 0.25x .. 32x. */
export function speedFromSlider(t) {
  const lo = 0.25;
  const hi = 32;
  const clamped = Math.min(1, Math.max(0, t));
  return lo * Math.pow(hi / lo, clamped);
}

export function sliderFromSpeed(speed) {
  const lo = 0.25;
  const hi = 32;
  const clamped = Math.min(hi, Math.max(lo, speed));
  return Math.log(clamped / lo) / Math.log(hi / lo);
}

/** Default slider position for the specified 2x speed. */
export const DEFAULT_SPEED_SLIDER = sliderFromSpeed(2);
export const DEFAULT_SPEED = 2;
