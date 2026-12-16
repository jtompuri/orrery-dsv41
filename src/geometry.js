import * as THREE from 'three';
import { GEAR, TAU, toothProfile } from './mechanism.js';

/**
 * Add a toothed outline to a Shape.  Tooth j is centred at +2*PI*j/N in the
 * shape's own frame, exactly as specified.  The space between teeth follows
 * the root circle.
 */
function addToothedOutline(shape, teeth, innerRadius = null) {
  const p = toothProfile(teeth);
  const step = p.pitchStep;
  const rootSegments = 8;

  const pt = (r, a) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));

  shape.moveTo(...pt(p.rRoot, -p.halfRoot).toArray());

  for (let j = 0; j < teeth; j++) {
    const c = j * step;
    const points = [
      [p.rPitch, c - p.halfPitch],
      [p.rTip, c - p.halfTip],
      [p.rTip, c + p.halfTip],
      [p.rPitch, c + p.halfPitch],
      [p.rRoot, c + p.halfRoot],
    ];
    for (const [r, a] of points) {
      const v = pt(r, a);
      shape.lineTo(v.x, v.y);
    }

    // Follow the root circle to the next tooth.  Points lie exactly on the
    // specified root radius.
    const a0 = c + p.halfRoot;
    const a1 = (j + 1) * step - p.halfRoot;
    for (let s = 1; s <= rootSegments; s++) {
      const a = a0 + (a1 - a0) * s / rootSegments;
      const v = pt(p.rRoot, a);
      shape.lineTo(v.x, v.y);
    }
  }
  shape.closePath();

  if (innerRadius !== null) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerRadius, 0, TAU, true);
    shape.holes.push(hole);
  }
  return p;
}

/** Flat annulus with vertical thickness, centred on y = 0. */
export function annulusGeometry(innerRadius, outerRadius, thickness, segments = 96) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, TAU, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, TAU, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: Math.max(16, Math.ceil(segments / 4)),
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Closed ring of revolution, centred on y = 0. */
export function latheRingGeometry(innerRadius, outerRadius, height, segments = 96) {
  const h = height / 2;
  const profile = [
    new THREE.Vector2(innerRadius, -h),
    new THREE.Vector2(outerRadius, -h),
    new THREE.Vector2(outerRadius, h),
    new THREE.Vector2(innerRadius, h),
    new THREE.Vector2(innerRadius, -h),
  ];
  return new THREE.LatheGeometry(profile, segments);
}

/** Open-ended tube wall (annular cylinder), centred on y = 0. */
export function tubeGeometry(innerRadius, outerRadius, height, segments = 64) {
  return latheRingGeometry(innerRadius, outerRadius, height, segments);
}

/** A flat bar with rounded ends, lying horizontally along +X. */
export function stadiumBarGeometry(length, width, thickness) {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(r, r);
  shape.lineTo(length - r, r);
  shape.absarc(length - r, 0, r, Math.PI / 2, -Math.PI / 2, true);
  shape.lineTo(r, -r);
  shape.absarc(r, 0, r, -Math.PI / 2, -Math.PI * 1.5, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

function spokeCount(teeth) {
  if (teeth >= 110) return 6;
  if (teeth >= 70) return 5;
  return 4;
}

/**
 * Build one gear: a toothed flat solid of exactly the specified thickness,
 * with a solid rim and hub and cut-out spokes on the larger wheels.
 * The returned group is centred on the origin, axis along Y, tooth 0 on +X.
 */
export function buildGear({ teeth, boreRadius, material, thickness = GEAR.thickness, name = 'gear' }) {
  const group = new THREE.Group();
  group.name = name;
  group.userData.type = 'gear';

  const p = toothProfile(teeth);
  const rimWidth = 0.06;
  const rimInner = p.rRoot - rimWidth;
  const hubOuter = boreRadius + 0.052;
  const canSpoke = p.rRoot > 0.5 && rimInner - hubOuter > 0.14;

  let bodyShape;
  if (canSpoke) {
    bodyShape = new THREE.Shape();
    addToothedOutline(bodyShape, teeth, rimInner);
  } else {
    bodyShape = new THREE.Shape();
    addToothedOutline(bodyShape, teeth, boreRadius);
  }

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 8,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  bodyGeo.translate(0, -thickness / 2, 0);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, material);
  body.name = `${name}-wheel`;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  if (canSpoke) {
    const hub = new THREE.Mesh(
      latheRingGeometry(boreRadius, hubOuter, thickness, 64),
      material,
    );
    hub.name = `${name}-hub`;
    hub.castShadow = true;
    hub.receiveShadow = true;
    group.add(hub);

    const count = spokeCount(teeth);
    const length = rimInner - hubOuter + 0.012;
    const spokeThickness = thickness - 0.004;
    const spokeWidth = Math.min(0.075, Math.max(0.045, p.rPitch * 0.07));
    const spokeGeo = stadiumBarGeometry(length, spokeWidth, spokeThickness);
    for (let i = 0; i < count; i++) {
      const spoke = new THREE.Mesh(spokeGeo, material);
      const a = (i / count) * TAU;
      spoke.position.x = hubOuter - 0.006;
      spoke.rotation.y = -a;
      spoke.castShadow = true;
      spoke.receiveShadow = true;
      group.add(spoke);
    }
  }

  group.userData.profile = p;
  return group;
}

/** Generic lathe from an array of [radius, y] pairs. */
export function latheGeometryFromProfile(points, segments = 64) {
  const prof = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(prof, segments);
}

/** RingGeometry whose UVs run radially; lies in the XZ plane. */
export function radialRingGeometry(innerRadius, outerRadius, segments = 192) {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = outerRadius - innerRadius;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    uv.setXY(i, (r - innerRadius) / span, (a + Math.PI) / TAU);
  }
  uv.needsUpdate = true;
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
