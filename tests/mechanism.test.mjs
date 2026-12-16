import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAU, GEAR, PLANETS, DRIVE_RATE_AT_1X, ORBITAL_PLANE_Y, SUN,
  toothProfile, meshOffset, tubeAngle, armAngle, mechanismState,
  readout, speedFromSlider, sliderFromSpeed, DEFAULT_SPEED,
  DEFAULT_SPEED_SLIDER, planetByName,
} from '../src/mechanism.js';

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('gear table: module, thickness, 144-tooth pairs, 1.44 centre distance', () => {
  assert.equal(GEAR.module, 0.02);
  assert.equal(GEAR.thickness, 0.07);
  assert.equal(GEAR.totalTeeth, 144);
  assert.equal(GEAR.centerDistance, 1.44);
  PLANETS.forEach((p, k) => {
    assert.equal(p.layer, k);
    assert.equal(p.driveTeeth + p.tubeTeeth, 144);
    close(GEAR.module * (p.driveTeeth + p.tubeTeeth) / 2, 1.44);
    close(p.gearY, 0.45 + 0.14 * k);
  });
});

test('tooth profile matches the specified polar points', () => {
  for (const p of PLANETS) {
    for (const teeth of [p.driveTeeth, p.tubeTeeth]) {
      const t = toothProfile(teeth);
      const pitchStep = TAU / teeth;
      const rPitch = 0.02 * teeth / 2;
      const halfPitch = 0.38 * pitchStep / 2;
      const halfTip = 0.55 * halfPitch;
      close(t.pitchStep, pitchStep);
      close(t.rPitch, rPitch);
      close(t.rTip, rPitch + 0.02);
      close(t.rRoot, rPitch - 0.025);
      close(t.halfPitch, halfPitch);
      close(t.halfTip, halfTip);
      close(t.halfRoot, halfPitch + (halfPitch - halfTip) * 1.25);
      assert.ok(t.rTip > t.rPitch && t.rPitch > t.rRoot);
      assert.ok(t.halfRoot > t.halfPitch && t.halfPitch > t.halfTip);
    }
  }
});

test('mesh offset is PI - PI / tubeTeeth', () => {
  for (const p of PLANETS) close(meshOffset(p.tubeTeeth), Math.PI - Math.PI / p.tubeTeeth);
});

test('every tube angle follows -(drive/tube) * driveAngle + meshOffset', () => {
  const angles = [-100, -7.25, -TAU, -0.5, 0, 0.25, 1, 3.7, TAU, 12.5, 987.5];
  for (const a of angles) {
    for (const p of PLANETS) {
      const expected = -(p.driveTeeth / p.tubeTeeth) * a + Math.PI - Math.PI / p.tubeTeeth;
      close(tubeAngle(a, p), expected);
      close(tubeAngle(a, p.layer), expected);
      close(tubeAngle(a, p.name ? p : p), expected);
    }
  }
});

test('drive rate: Mercury 8 s, Saturn 968 s at 1x', () => {
  close(DRIVE_RATE_AT_1X, TAU / 88);
  const mercury = planetByName('Mercury');
  const saturn = planetByName('Saturn');
  const mercuryTubeRate = Math.abs((mercury.driveTeeth / mercury.tubeTeeth) * DRIVE_RATE_AT_1X);
  const saturnTubeRate = Math.abs((saturn.driveTeeth / saturn.tubeTeeth) * DRIVE_RATE_AT_1X);
  close(TAU / mercuryTubeRate, 8);
  close(TAU / saturnTubeRate, 968);
});

test('tooth 0 phases and mesh offsets line up at contact', () => {
  // A tooth at index j sits at baseAngle + 2 PI j / N; drive tooth 0 is on
  // world angle driveAngle, tube tooth 0 on world angle tubeAngle.
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const p of PLANETS) {
    const stepD = TAU / p.driveTeeth;
    const stepT = TAU / p.tubeTeeth;
    // Try several exact tooth-meshing moments, a = 2 PI k / driveTeeth.
    for (const k of [0, 1, 2, 5, p.driveTeeth - 1]) {
      const a = TAU * k / p.driveTeeth;
      const tA = tubeAngle(a, p);

      // Drive tooth 0 is at a; the tooth at the line of centres (angle 0) is
      // tooth j = -a / stepD (mod N) and is exactly on the centre line.
      const jD = Math.round(-a / stepD);
      const driveWorld = a + jD * stepD;
      close(wrap(driveWorld), 0, 1e-9);

      // At the same moment the tube must present a gap at angle PI.
      // Gap centres are tubeAngle + PI/N + 2 PI j / N.
      const jT = Math.round((Math.PI - tA - Math.PI / p.tubeTeeth) / stepT);
      const gapWorld = tA + Math.PI / p.tubeTeeth + jT * stepT;
      close(wrap(gapWorld - Math.PI), 0, 1e-9);

      // The tube tooth index that would be at PI is offset by half a pitch:
      // the contact is a gap, never a tooth.
      const toothAtPi = tA + jT * stepT;
      close(Math.abs(wrap(toothAtPi - Math.PI)), stepT / 2, 1e-9);
    }
  }
});

test('arm offset is fixed to the arm and never enters the gear phase', () => {
  for (const p of PLANETS) {
    for (const a of [-2, 0, 0.7, 4.1]) {
      close(armAngle(a, p), tubeAngle(a, p) + p.armOffsetDeg * Math.PI / 180);
      close(
        (armAngle(a + 0.1, p) - armAngle(a, p)) / 0.1,
        -(p.driveTeeth / p.tubeTeeth),
        1e-9,
      );
    }
  }
});

test('nothing moves when the drive angle does not change', () => {
  for (const a of [-3.25, 0, 2.5, 10]) {
    const first = mechanismState(a);
    const second = mechanismState(a);
    assert.deepEqual(first, second);
    // Calling the pure functions in any order cannot alter the result.
    tubeAngle(99, 0); armAngle(-4, 5); readout(123);
    assert.deepEqual(mechanismState(a), first);
    for (const s of first) {
      close(s.driveGearAngle, a);
      close(s.planetAngle ?? s.armAngle, s.armAngle);
      close(Math.hypot(s.x, s.z), s.orbitRadius);
      const wrapped = Math.atan2(Math.sin(s.armAngle), Math.cos(s.armAngle));
      close(Math.atan2(s.z, s.x), wrapped, 1e-9);
      assert.ok(Number.isFinite(s.tubeAngle));
    }
  }
  // The orbital plane and sun are fixed; no time variable enters.
  assert.equal(ORBITAL_PLANE_Y, 2.15);
  assert.deepEqual(SUN, { center: [0, 2.15, 0], radius: 0.38 });
});

test('readout turns and Earth years for known drive angles', () => {
  let r = readout(0);
  assert.equal(r.turns, 0);
  assert.equal(r.earthYears, 0);

  r = readout(TAU);
  close(r.turns, 1);
  close(r.earthYears, 105 / 39);

  r = readout(-TAU);
  close(r.turns, -1);
  close(r.earthYears, -105 / 39);

  // Earth's tube turns once per Earth year.
  const earth = planetByName('Earth');
  const yearAngle = TAU * earth.tubeTeeth / earth.driveTeeth;
  r = readout(yearAngle);
  close(r.turns, earth.tubeTeeth / earth.driveTeeth);
  close(r.earthYears, 1);

  // Two Earth years, and a reversed past-start angle.
  r = readout(2 * yearAngle);
  close(r.earthYears, 2);
  close(readout(-2 * yearAngle).earthYears, -2);

  // The relation turns * 105 / 39 holds everywhere.
  for (const a of [-15.3, 0.1, 1, 77.7]) {
    const q = readout(a);
    close(q.earthYears, q.turns * 105 / 39);
    close(q.earthYears, (a / TAU) * 105 / 39);
  }
});

test('logarithmic speed slider: 0.25x .. 32x, default 2x', () => {
  close(speedFromSlider(0), 0.25);
  close(speedFromSlider(1), 32);
  close(speedFromSlider(-3), 0.25);
  close(speedFromSlider(9), 32);
  close(speedFromSlider(0.5), Math.sqrt(0.25 * 32), 1e-12);
  close(DEFAULT_SPEED, 2);
  close(speedFromSlider(DEFAULT_SPEED_SLIDER), 2);
  close(sliderFromSpeed(2), DEFAULT_SPEED_SLIDER);
  close(sliderFromSpeed(speedFromSlider(0.37)), 0.37);
  let previous = 0;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const v = speedFromSlider(t);
    assert.ok(v >= previous - 1e-12);
    previous = v;
  }
});

test('real periods are the specified values', () => {
  const expected = {
    Mercury: 87.969, Venus: 224.701, Earth: 365.256,
    Mars: 686.980, Jupiter: 4332.59, Saturn: 10759.22,
  };
  for (const p of PLANETS) assert.equal(p.periodDays, expected[p.name]);
});
