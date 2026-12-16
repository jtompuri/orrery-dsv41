import * as THREE from 'three';
import {
  GEAR, PLANETS, TAU, ORBITAL_PLANE_Y, SUN, tubeAngle, armAngle,
} from './mechanism.js';
import {
  buildGear, annulusGeometry, latheRingGeometry, stadiumBarGeometry,
  latheGeometryFromProfile, tubeGeometry, radialRingGeometry,
} from './geometry.js';
import {
  createWoodTextures, createBrassMaterials, createWoodMaterial,
  createWoodSideMaterial, createPlanetMaterial, createSunTextures,
  createRingTexture, createCartoucheTexture, createOrbitMaterial,
  createBrushedRoughness, createTurningRoughness,
} from './materials.js';

const PILLAR_ANGLES = [30, 90, 150, 210, 270, 330].map((d) => d * Math.PI / 180);
const PILLAR_RADIUS = 2.92;

function addMesh(parent, geo, mat, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function buildBevelGear({ radius, teeth, material, axis, toothMaterial }) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, 0.004, radius, 40, 1, false),
    material,
  );
  body.position.y = radius / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const toothGeo = new THREE.BoxGeometry(0.012, 0.02, 0.011);
  for (let i = 0; i < teeth; i++) {
    const a = i / teeth * TAU;
    const tooth = new THREE.Mesh(toothGeo, toothMaterial || material);
    tooth.position.set(
      Math.cos(a) * (radius - 0.004),
      radius * 0.86,
      Math.sin(a) * (radius - 0.004),
    );
    tooth.rotation.y = -a;
    tooth.rotation.z = 0.18;
    tooth.castShadow = true;
    group.add(tooth);
  }

  if (axis === 'x') group.rotation.z = Math.PI / 2;
  return group;
}

export function buildOrrery(scene) {
  const root = new THREE.Group();
  root.name = 'orrery';
  scene.add(root);

  const sectionPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 4.6);
  const cutMaterials = new Set();
  const cut = (material) => {
    material.clippingPlanes = [sectionPlane];
    material.clipShadows = true;
    cutMaterials.add(material);
    return material;
  };

  const woodTextures = createWoodTextures();
  const shared = {
    brushed: createBrushedRoughness(),
    turning: createTurningRoughness(),
  };
  const brass = createBrassMaterials(shared);

  const woodTop = createWoodMaterial(woodTextures);
  const woodSide = createWoodSideMaterial(woodTextures);

  // -----------------------------------------------------------------------
  // Base: dark lacquered wood with a brass trim ring.
  // -----------------------------------------------------------------------
  const baseGroup = new THREE.Group();
  baseGroup.name = 'base';
  root.add(baseGroup);

  const woodGeo = new THREE.CylinderGeometry(4.251, 4.251, 0.3485, 180, 1, false);
  const wood = new THREE.Mesh(woodGeo, [woodSide, woodTop, woodSide]);
  wood.position.y = -0.17525;
  wood.receiveShadow = true;
  wood.castShadow = true;
  baseGroup.add(wood);

  const trimMat = brass.trim;
  const trimGeo = latheRingGeometry(4.25, 4.35, 0.35, 180);
  const trim = addMesh(baseGroup, trimGeo, trimMat);
  trim.position.y = -0.175;

  // A fine dark reveal line where the dome sits.
  const revealMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b1c0d, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide,
  });
  const reveal = addMesh(baseGroup, annulusGeometry(4.19, 4.211, 0.006, 96), revealMat);
  reveal.position.y = 0.003;

  // Soft grounding shadow under the base.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d');
  const sg = sctx.createRadialGradient(128, 128, 40, 128, 128, 128);
  sg.addColorStop(0, 'rgba(0,0,0,0.55)');
  sg.addColorStop(0.62, 'rgba(0,0,0,0.32)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 13),
    new THREE.MeshBasicMaterial({
      map: shadowTex, transparent: true, depthWrite: false, color: 0x000000,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.353;
  baseGroup.add(shadowPlane);

  // -----------------------------------------------------------------------
  // Plates (open brass frames)
  // -----------------------------------------------------------------------
  const plateGroup = new THREE.Group();
  plateGroup.name = 'plates';
  root.add(plateGroup);

  const plateMat = cut(brass.plate);
  const rimMat = cut(brass.rim);
  const hardwareMat = cut(brass.trim.clone());
  const steelCut = cut(brass.steel.clone());
  const nutMat = cut(brass.dark.clone());
  const slotMat = cut(new THREE.MeshPhysicalMaterial({ color: 0x2b2418, roughness: 0.6, metalness: 0.6 }));

  function buildPlate(yBottom, thickness, isTop) {
    const g = new THREE.Group();
    const yc = yBottom + thickness / 2;

    const rim = addMesh(g, annulusGeometry(2.80, 3.00, thickness, 192), rimMat);
    rim.position.y = yc;

    const centerBearing = addMesh(g, annulusGeometry(0.24, 0.42, thickness, 96), plateMat);
    centerBearing.position.y = yc;

    const driveBearing = addMesh(g, annulusGeometry(0.09, 0.17, thickness, 64), plateMat);
    driveBearing.position.set(-1.44, yc, 0);

    // Six spokes, flat bars 0.10 wide, radius 0.40 .. 2.82.
    const spokeGeo = new THREE.BoxGeometry(2.82 - 0.40, thickness * 0.93, 0.10);
    for (const a of PILLAR_ANGLES) {
      const spoke = addMesh(g, spokeGeo, plateMat);
      spoke.position.set(Math.cos(a) * (2.82 + 0.40) / 2, yc, Math.sin(a) * (2.82 + 0.40) / 2);
      spoke.rotation.y = -a;
    }

    // Drive bar in two segments along X at Z = 0.
    const bar1 = addMesh(g, new THREE.BoxGeometry(1.29 - 0.40, thickness * 0.93, 0.10), plateMat);
    bar1.position.set(-(0.40 + 1.29) / 2, yc, 0);
    const bar2 = addMesh(g, new THREE.BoxGeometry(2.82 - 1.59, thickness * 0.93, 0.10), plateMat);
    bar2.position.set(-(1.59 + 2.82) / 2, yc, 0);

    // Nuts and screws where the plates meet the pillars.
    const nutGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.016, 6);
    for (const a of PILLAR_ANGLES) {
      const x = Math.cos(a) * PILLAR_RADIUS;
      const z = Math.sin(a) * PILLAR_RADIUS;
      const nut = addMesh(g, nutGeo, nutMat);
      nut.position.set(x, yBottom + thickness + 0.009, z);
      const screw = addMesh(
        g,
        new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16),
        steelCut,
      );
      screw.position.set(x, (isTop ? yBottom + thickness : yBottom + thickness) + 0.022, z);
      const slot = addMesh(g, new THREE.BoxGeometry(0.05, 0.006, 0.012), slotMat);
      slot.position.set(x, (isTop ? yBottom + thickness : yBottom + thickness) + 0.0285, z);
    }

    // Small screws around the central bearing.
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + Math.PI / 6;
      const x = Math.cos(a) * 0.33;
      const z = Math.sin(a) * 0.33;
      const screw = addMesh(g, new THREE.CylinderGeometry(0.026, 0.026, 0.012, 14), steelCut);
      screw.position.set(x, yBottom + thickness + 0.007, z);
      const slot = addMesh(g, new THREE.BoxGeometry(0.038, 0.005, 0.009), slotMat);
      slot.position.set(x, yBottom + thickness + 0.0135, z);
    }

    // Screws around the drive bearing.
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + Math.PI / 4;
      const x = -1.44 + Math.cos(a) * 0.13;
      const z = Math.sin(a) * 0.13;
      const screw = addMesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.011, 12), steelCut);
      screw.position.set(x, yBottom + thickness + 0.0065, z);
    }

    return { group: g, yBottom, thickness, isTop };
  }

  const bottomPlate = buildPlate(0.375, 0.03, false);
  const topPlate = buildPlate(1.25, 0.04, true);
  plateGroup.add(bottomPlate.group, topPlate.group);

  // Engraved maker's cartouche on the rim of the top plate.
  const cartoucheTex = createCartoucheTexture();
  const cartFront = new THREE.MeshPhysicalMaterial({
    map: cartoucheTex, color: 0xffffff, metalness: 0.8, roughness: 0.34,
    clearcoat: 0.3, clearcoatRoughness: 0.25,
  });
  cut(cartFront);
  const cartEdge = cut(brass.aged.clone());
  const cart = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.15, 0.014),
    [cartEdge, cartEdge, cartEdge, cartEdge, cartFront, cartEdge],
  );
  const cartAngle = 120 * Math.PI / 180;
  cart.position.set(Math.cos(cartAngle) * 3.008, 1.366, Math.sin(cartAngle) * 3.008);
  cart.rotation.y = Math.PI / 2 - cartAngle;
  cart.castShadow = true;
  cart.receiveShadow = true;
  plateGroup.add(cart);

  // -----------------------------------------------------------------------
  // Pillars, finials, fixed post
  // -----------------------------------------------------------------------
  const pillars = new THREE.Group();
  pillars.name = 'pillars';
  root.add(pillars);

  const pillarMat = cut(brass.aged.clone());
  const finialMat = cut(brass.polished.clone());
  const pillarGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.25, 32, 1);
  const finialGeo = latheGeometryFromProfile([
    [0.0, 0.0], [0.064, 0.0], [0.064, 0.010], [0.047, 0.017],
    [0.030, 0.026], [0.023, 0.040], [0.031, 0.058], [0.041, 0.080],
    [0.032, 0.098], [0.018, 0.113], [0.022, 0.124], [0.012, 0.137],
    [0.0, 0.148],
  ], 48);
  const baseCollarGeo = latheRingGeometry(0.04, 0.09, 0.026, 48);

  for (const a of PILLAR_ANGLES) {
    const x = Math.cos(a) * PILLAR_RADIUS;
    const z = Math.sin(a) * PILLAR_RADIUS;
    const pillar = addMesh(pillars, pillarGeo, pillarMat);
    pillar.position.set(x, 0.625, z);

    const collar = addMesh(pillars, baseCollarGeo, hardwareMat);
    collar.position.set(x, 0.0125, z);

    const finial = addMesh(pillars, finialGeo, finialMat);
    finial.position.set(x, 1.291, z);
  }

  const postMat = brass.steel.clone();
  const post = addMesh(root, new THREE.CylinderGeometry(0.03, 0.03, 1.77, 24), postMat);
  post.position.y = 0.885;

  // A turned brass cup where the sun sits on the post.
  const sunCupMat = brass.aged.clone();
  const sunCup = addMesh(root, latheGeometryFromProfile([
    [0.0, 0.0], [0.05, 0.0], [0.05, 0.012], [0.036, 0.022], [0.03, 0.045],
    [0.03, 0.06], [0.0, 0.06],
  ], 40), sunCupMat);
  sunCup.position.y = 1.71;

  // -----------------------------------------------------------------------
  // Drive shaft
  // -----------------------------------------------------------------------
  const shaftMat = brass.steel.clone();
  const driveShaft = new THREE.Group();
  driveShaft.name = 'drive-shaft';
  driveShaft.position.set(GEAR.driveShaftX, 0, 0);
  root.add(driveShaft);
  const driveShaftMesh = addMesh(
    driveShaft,
    new THREE.CylinderGeometry(GEAR.driveShaftRadius, GEAR.driveShaftRadius, 1.27 - 0.30, 32),
    shaftMat,
  );
  driveShaftMesh.position.set(0, (1.27 + 0.30) / 2, 0);
  // A shallow keyway makes the shaft's rotation readable.
  const keywayMat = new THREE.MeshPhysicalMaterial({
    color: 0x33383c, roughness: 0.45, metalness: 1, side: THREE.DoubleSide,
  });
  const keyway = addMesh(
    driveShaft,
    new THREE.BoxGeometry(0.012, 0.94, 0.008),
    keywayMat,
  );
  keyway.position.set(GEAR.driveShaftRadius - 0.002, 0.78, 0);

  // -----------------------------------------------------------------------
  // Bevel gears and hand crank
  // -----------------------------------------------------------------------
  const inputMat = brass.steel.clone();
  const bevelMat = brass.gearAlt.clone();
  const bevelGroup = new THREE.Group();
  bevelGroup.name = 'bevels';
  root.add(bevelGroup);

  const inputSpin = new THREE.Group();
  inputSpin.position.set(-(3.70 + 1.44) / 2, 0.30, 0);
  bevelGroup.add(inputSpin);
  const inputShaft = addMesh(
    inputSpin,
    new THREE.CylinderGeometry(0.028, 0.028, 3.70 - 1.44, 24),
    inputMat,
  );
  inputShaft.rotation.z = Math.PI / 2;
  const inputKeyway = addMesh(
    inputSpin,
    new THREE.BoxGeometry(3.70 - 1.44, 0.005, 0.005),
    keywayMat,
  );
  inputKeyway.position.y = 0.0285;

  const bevelVerticalSpin = new THREE.Group();
  bevelVerticalSpin.position.set(-1.44, 0.30, 0);
  bevelGroup.add(bevelVerticalSpin);
  const bevelVertical = buildBevelGear({
    radius: 0.06, teeth: 16, material: bevelMat, axis: 'y',
  });
  bevelVerticalSpin.add(bevelVertical);

  const bevelHorizontalOrient = new THREE.Group();
  bevelHorizontalOrient.position.set(-1.44, 0.30, 0);
  bevelHorizontalOrient.rotation.z = Math.PI / 2;
  bevelGroup.add(bevelHorizontalOrient);
  const bevelHorizontal = buildBevelGear({
    radius: 0.06, teeth: 16, material: bevelMat, axis: 'y',
  });
  bevelHorizontalOrient.add(bevelHorizontal);

  // Bearing block that carries the input shaft.
  const blockMat = cut(brass.aged.clone());
  const inputBearing = new THREE.Group();
  inputBearing.position.set(-3.34, 0.0, 0);
  const block = addMesh(inputBearing, new THREE.BoxGeometry(0.20, 0.05, 0.14), blockMat);
  block.position.y = 0.275;
  const blockPost = addMesh(inputBearing, new THREE.CylinderGeometry(0.024, 0.032, 0.27, 20), blockMat);
  blockPost.position.y = 0.135;
  const bearingRing = addMesh(inputBearing, annulusGeometry(0.029, 0.062, 0.05, 40), blockMat);
  bearingRing.rotation.z = Math.PI / 2;
  bearingRing.position.y = 0.30;
  bevelGroup.add(inputBearing);

  const crank = new THREE.Group();
  crank.name = 'crank';
  crank.position.set(-3.70, 0.30, 0);
  root.add(crank);

  const crankHub = addMesh(
    crank,
    new THREE.CylinderGeometry(0.052, 0.052, 0.045, 28),
    brass.steel.clone(),
  );
  crankHub.rotation.z = Math.PI / 2;

  const crankArmGeo = stadiumBarGeometry(0.24, 0.048, 0.022);
  crankArmGeo.rotateZ(Math.PI / 2);
  const crankArmMat = brass.polished.clone();
  crankArmMat.color.setHex(0xdcb46c);
  const crankArm = addMesh(crank, crankArmGeo, crankArmMat);

  const knobWood = new THREE.MeshPhysicalMaterial({
    color: 0x9a6038, roughness: 0.26, metalness: 0.0,
    clearcoat: 0.8, clearcoatRoughness: 0.22, envMapIntensity: 0.6,
  });
  const knobGeo = latheGeometryFromProfile([
    [0.0, -0.036], [0.034, -0.036], [0.040, -0.024], [0.040, 0.014],
    [0.030, 0.030], [0.016, 0.040], [0.0, 0.047],
  ], 36);
  knobGeo.rotateZ(Math.PI / 2);
  const knob = addMesh(crank, knobGeo, knobWood);
  knob.position.set(-0.058, 0.24, 0);
  knob.name = 'crank-knob';

  const knobPin = addMesh(
    crank,
    new THREE.CylinderGeometry(0.011, 0.011, 0.075, 16),
    brass.steel.clone(),
  );
  knobPin.rotation.z = Math.PI / 2;
  knobPin.position.set(-0.025, 0.24, 0);
  const knobFerrule = addMesh(
    crank,
    new THREE.CylinderGeometry(0.023, 0.027, 0.018, 24),
    brass.polished.clone(),
  );
  knobFerrule.rotation.z = Math.PI / 2;
  knobFerrule.position.set(-0.018, 0.24, 0);

  const crankPickables = [knob, crankArm];

  // -----------------------------------------------------------------------
  // Glass dome
  // -----------------------------------------------------------------------
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.035,
    transmission: 1.0,
    thickness: 0.03,
    ior: 1.5,
    reflectivity: 0.56,
    clearcoat: 0.8,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.95,
    side: THREE.FrontSide,
    transparent: false,
  });
  cut(domeMat);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.20, 128, 64, 0, TAU, 0, Math.PI / 2),
    domeMat,
  );
  dome.name = 'dome';
  dome.position.y = 0;
  dome.renderOrder = 5;
  dome.castShadow = false;
  dome.receiveShadow = false;
  root.add(dome);

  // A Fresnel-only rim, so the glass silhouette and its edge reflections
  // stay visible even against the dark studio background.
  const domeRimMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xd9e6f0) },
      uStrength: { value: 0.85 },
    },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        #include <clipping_planes_fragment>
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - clamp(abs(dot(normalize(vWorldNormal), viewDir)), 0.0, 1.0), 30.0);
        gl_FragColor = vec4(uColor, fres * uStrength);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.FrontSide,
    clipping: true,
    clippingPlanes: [sectionPlane],
  });
  const domeRim = new THREE.Mesh(
    new THREE.SphereGeometry(4.20, 128, 64, 0, TAU, 0, Math.PI / 2),
    domeRimMat,
  );
  domeRim.name = 'dome-rim';
  domeRim.renderOrder = 7;
  domeRim.castShadow = false;
  domeRim.receiveShadow = false;
  root.add(domeRim);

  const seamMat = cut(brass.trim.clone());
  const seam = addMesh(root, new THREE.TorusGeometry(4.20, 0.018, 12, 220), seamMat, { cast: false });
  seam.rotation.x = -Math.PI / 2;
  seam.position.y = 0.004;

  // -----------------------------------------------------------------------
  // Sun
  // -----------------------------------------------------------------------
  const sunTextures = createSunTextures();
  const sunMat = new THREE.MeshPhysicalMaterial({
    color: 0xd2a24e,
    metalness: 0.92,
    roughness: 0.32,
    emissive: 0xffc878,
    emissiveMap: sunTextures.surface,
    emissiveIntensity: 0.45,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.2,
  });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN.radius, 96, 72), sunMat);
  sun.position.set(...SUN.center);
  sun.name = 'sun';
  sun.castShadow = true;
  root.add(sun);

  const haloMat = new THREE.SpriteMaterial({
    map: sunTextures.glow,
    color: 0xffc36b,
    transparent: true,
    opacity: 0.20,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(1.55, 1.55, 1);
  halo.position.copy(sun.position);
  halo.renderOrder = 4;
  root.add(halo);

  const outerHaloMat = new THREE.SpriteMaterial({
    map: sunTextures.glow,
    color: 0xffb968,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const outerHalo = new THREE.Sprite(outerHaloMat);
  outerHalo.scale.set(3.2, 3.2, 1);
  outerHalo.position.copy(sun.position);
  outerHalo.renderOrder = 3;
  root.add(outerHalo);

  const sunLight = new THREE.PointLight(0xffd9a8, 4.2, 14, 2);
  sunLight.position.copy(sun.position);
  root.add(sunLight);

  // -----------------------------------------------------------------------
  // Planet mechanisms
  // -----------------------------------------------------------------------
  const mechanisms = [];
  const planetMeshes = [];
  const ringTexture = createRingTexture();

  const planetTint = {
    Mercury: 0xffffff,
    Venus: 0xfff7e6,
    Earth: 0xffffff,
    Mars: 0xffffff,
    Jupiter: 0xfff5e8,
    Saturn: 0xfff3d8,
  };

  PLANETS.forEach((p, index) => {
    const group = new THREE.Group();
    group.name = `mechanism-${p.name}`;
    root.add(group);

    const gearMat = cut(brass.gear.clone());
    gearMat.color.offsetHSL(0, (index - 2.5) * 0.004, (index % 3 - 1) * 0.012);
    const armMat = brass.polished.clone();
    armMat.color.offsetHSL(0, (index - 2) * 0.006, (index % 2 ? 0.018 : -0.01));
    const tubeMat = brass.aged.clone();
    tubeMat.color.offsetHSL(0, (2 - index) * 0.004, (index % 2 ? 0.012 : -0.014));
    const hubMat = brass.hub.clone();
    const riserMat = brass.steel.clone();
    const washerMat = cut(brass.darkSteel.clone());
    const setScrewMat = brass.steel.clone();

    const planetMat = createPlanetMaterial(p.name, planetTint[p.name], 0x1234 + index * 97);
    const orbitMat = createOrbitMaterial();
    orbitMat.opacity = 0.30;

    // Drive gear.
    const driveGear = buildGear({
      teeth: p.driveTeeth,
      boreRadius: GEAR.driveShaftRadius + 0.006,
      material: gearMat,
      name: `drive-${p.name}`,
    });
    driveGear.position.set(GEAR.driveShaftX, p.gearY, 0);
    group.add(driveGear);

    // Tube gear.
    const tubeGear = buildGear({
      teeth: p.tubeTeeth,
      boreRadius: p.tubeOuter + 0.005,
      material: gearMat,
      name: `tube-gear-${p.name}`,
    });
    tubeGear.position.set(0, p.gearY, 0);
    group.add(tubeGear);

    // Spacer washer on the drive shaft, between the gear layers.
    const washer = addMesh(
      group,
      latheRingGeometry(GEAR.driveShaftRadius + 0.003, 0.102, 0.012, 48),
      washerMat,
    );
    washer.position.set(GEAR.driveShaftX, p.gearY + 0.043, 0);

    // Nested tube.
    const tubeHeight = p.armY - p.gearY;
    const tube = addMesh(
      group,
      tubeGeometry(p.tubeInner, p.tubeOuter, tubeHeight, 64),
      tubeMat,
    );
    tube.position.y = (p.gearY + p.armY) / 2;

    // Arm assembly: hub, arm, riser boss, riser, planet.
    const armGroup = new THREE.Group();
    armGroup.name = `arm-${p.name}`;
    group.add(armGroup);

    const hubOuter = p.tubeOuter + 0.02;
    const hub = addMesh(
      armGroup,
      latheRingGeometry(p.tubeOuter, hubOuter, 0.025, 48),
      hubMat,
    );
    hub.position.y = p.armY;

    // Set screw on the hub.
    const setScrew = addMesh(
      armGroup,
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.016, 10),
      setScrewMat,
    );
    setScrew.rotation.z = Math.PI / 2;
    setScrew.position.set(hubOuter + 0.003, p.armY + 0.002, 0);

    const armStart = hubOuter;
    const armLength = p.orbitRadius + 0.006 - armStart;
    const arm = addMesh(
      armGroup,
      stadiumBarGeometry(armLength, 0.05, 0.025),
      armMat,
    );
    arm.position.set(armStart, p.armY, 0);

    // A small round boss carrying the riser.
    const boss = addMesh(
      armGroup,
      new THREE.CylinderGeometry(0.032, 0.032, 0.027, 32),
      armMat,
    );
    boss.position.set(p.orbitRadius, p.armY + 0.002, 0);

    const riserBottom = p.armY + 0.014;
    const riserHeight = ORBITAL_PLANE_Y - riserBottom;
    const riser = addMesh(
      armGroup,
      new THREE.CylinderGeometry(0.012, 0.012, riserHeight, 20),
      riserMat,
    );
    riser.position.set(p.orbitRadius, riserBottom + riserHeight / 2, 0);

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(p.planetRadius, 64, 48),
      planetMat,
    );
    planet.position.set(p.orbitRadius, ORBITAL_PLANE_Y, 0);
    planet.name = `planet-${p.name}`;
    planet.castShadow = true;
    planet.receiveShadow = true;
    planet.userData.planet = p.name;
    armGroup.add(planet);
    planetMeshes.push(planet);

    let saturnRing = null;
    if (p.name === 'Saturn') {
      const ringMat = new THREE.MeshPhysicalMaterial({
        map: ringTexture,
        color: 0xffffff,
        metalness: 0.95,
        roughness: 0.33,
        side: THREE.DoubleSide,
        envMapIntensity: 1.15,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      });
      saturnRing = new THREE.Mesh(radialRingGeometry(0.21, 0.30, 256), ringMat);
      saturnRing.position.set(p.orbitRadius, ORBITAL_PLANE_Y, 0);
      saturnRing.rotation.z = 20 * Math.PI / 180;
      saturnRing.name = 'saturn-ring';
      saturnRing.castShadow = false;
      saturnRing.receiveShadow = false;
      armGroup.add(saturnRing);
    }

    // Orbit ribbon in the orbital plane.
    const orbitGeo = new THREE.RingGeometry(p.orbitRadius - 0.006, p.orbitRadius + 0.006, 360, 1);
    orbitGeo.rotateX(-Math.PI / 2);
    const orbit = new THREE.Mesh(orbitGeo, orbitMat);
    orbit.position.y = ORBITAL_PLANE_Y;
    orbit.name = `orbit-${p.name}`;
    orbit.renderOrder = 2;
    group.add(orbit);

    const materials = [
      gearMat, armMat, tubeMat, hubMat, riserMat, washerMat,
      setScrewMat, planetMat, orbitMat,
    ];
    if (saturnRing) materials.push(saturnRing.material);

    mechanisms.push({
      planet: p,
      group,
      driveGear,
      tubeGear,
      tube,
      armGroup,
      planetMesh: planet,
      saturnRing,
      materials,
      orbit,
    });
  });

  // Save material states for tracing.
  for (const m of mechanisms) {
    for (const mat of m.materials) {
      mat.userData.traceBase = {
        transparent: mat.transparent,
        opacity: mat.opacity,
        depthWrite: mat.depthWrite,
        side: mat.side,
        emissive: mat.emissive ? mat.emissive.getHex() : null,
        emissiveIntensity: mat.emissiveIntensity ?? 1,
      };
    }
  }

  let traced = null;
  const tracedEmissive = 0x5a3a0c;

  function applyTrace() {
    for (const m of mechanisms) {
      const isCurrent = traced === m.planet.name;
      for (const mat of m.materials) {
        const base = mat.userData.traceBase;
        if (isCurrent) {
          mat.transparent = base.transparent;
          mat.opacity = base.opacity;
          mat.depthWrite = base.depthWrite;
          mat.side = base.side;
          if (mat.emissive) {
            const highlight = mat === m.materials[0] || mat === m.materials[1] || mat === m.materials[2];
            mat.emissive.setHex(highlight ? tracedEmissive : base.emissive);
            mat.emissiveIntensity = highlight ? 0.9 : base.emissiveIntensity;
          }
        } else if (traced) {
          mat.transparent = true;
          mat.opacity = base.opacity * 0.2;
          mat.depthWrite = false;
          mat.side = THREE.DoubleSide;
          if (mat.emissive) {
            mat.emissive.setHex(base.emissive);
            mat.emissiveIntensity = base.emissiveIntensity;
          }
        } else {
          mat.transparent = base.transparent;
          mat.opacity = base.opacity;
          mat.depthWrite = base.depthWrite;
          mat.side = base.side;
          if (mat.emissive) {
            mat.emissive.setHex(base.emissive);
            mat.emissiveIntensity = base.emissiveIntensity;
          }
        }
        mat.needsUpdate = true;
      }
    }
  }

  const tmpVec = new THREE.Vector3();

  function update(driveAngle, elapsed) {
    for (const m of mechanisms) {
      const tubeA = tubeAngle(driveAngle, m.planet);
      const armA = armAngle(driveAngle, m.planet);
      m.driveGear.rotation.y = -driveAngle;
      m.tubeGear.rotation.y = -tubeA;
      m.tube.rotation.y = -tubeA;
      m.armGroup.rotation.y = -armA;
    }
    crank.rotation.x = driveAngle;
    driveShaft.rotation.y = -driveAngle;
    inputSpin.rotation.x = driveAngle;
    bevelVerticalSpin.rotation.y = -driveAngle;
    bevelHorizontal.rotation.y = -driveAngle;

    // Cosmetic sun surface shimmer (real time, no mechanical angle).
    sunTextures.surface.offset.x = (elapsed * 0.004) % 1;
    sunTextures.surface.offset.y = (elapsed * 0.0017) % 1;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 0.85);
    sunMat.emissiveIntensity = 0.38 + pulse * 0.14;
    haloMat.opacity = 0.15 + pulse * 0.05;
    outerHaloMat.opacity = 0.10 + pulse * 0.045;
  }

  function setSection(t) {
    const clamped = Math.min(1, Math.max(0, t));
    sectionPlane.constant = 4.6 * (1 - clamped);
  }

  function setTrace(name) {
    traced = name || null;
    applyTrace();
  }

  function getTraceAnchor(name, out = tmpVec) {
    const m = mechanisms.find((mm) => mm.planet.name === name);
    if (!m) return null;
    m.planetMesh.getWorldPosition(out);
    out.y += m.planet.planetRadius * 1.4 + 0.07;
    return out;
  }

  function getTraceInfo(name) {
    const p = PLANETS.find((pp) => pp.name === name);
    if (!p) return null;
    return {
      name: p.name,
      driveTeeth: p.driveTeeth,
      tubeTeeth: p.tubeTeeth,
      ratio: p.driveTeeth / p.tubeTeeth,
      periodDays: p.periodDays,
    };
  }

  return {
    root,
    sun,
    crank,
    crankPickables,
    planetMeshes,
    mechanisms,
    cutMaterials,
    sectionPlane,
    update,
    setSection,
    setTrace,
    getTraceAnchor,
    getTraceInfo,
    get traceName() { return traced; },
  };
}
