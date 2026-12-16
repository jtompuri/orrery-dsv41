import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createStudioEnvironment } from './environment.js';
import { buildOrrery } from './orrery.js';
import {
  DEFAULT_SPEED, DRIVE_RATE_AT_1X, TAU,
  readout, speedFromSlider,
} from './mechanism.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('orrery-canvas');
const playBtn = document.getElementById('orrery-play');
const reverseBtn = document.getElementById('orrery-reverse');
const speedInput = document.getElementById('orrery-speed');
const speedValue = document.getElementById('orrery-speed-value');
const sectionInput = document.getElementById('orrery-section');
const sectionValue = document.getElementById('orrery-section-value');
const readoutEl = document.getElementById('orrery-readout');
const labelEl = document.getElementById('orrery-label');
const motionStateEl = document.getElementById('orrery-motion-state');
const fatalEl = document.getElementById('orrery-fatal');

function showFatal(message) {
  fatalEl.textContent = message;
  fatalEl.hidden = false;
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
} catch (error) {
  showFatal('This orrery needs a browser with WebGL 2 enabled.');
  renderer = null;
}

if (renderer) {
  main();

  function main() {
    const DPR_CAP = 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07080a);
    scene.environment = createStudioEnvironment(renderer);

    const camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.08,
      90,
    );

    const target = new THREE.Vector3(0, 1.00, 0);
    const view = {
      azimuth: -0.95,
      polar: 1.33,
      distance: 13.6,
    };
    const viewTarget = { ...view };
    if (params.has('cam')) {
      const parts = params.get('cam').split(',').map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        [view.azimuth, view.polar, view.distance] = parts;
        Object.assign(viewTarget, view);
      }
    }

    function applyCamera() {
      const sinP = Math.sin(view.polar);
      camera.position.set(
        target.x + view.distance * sinP * Math.sin(view.azimuth),
        target.y + view.distance * Math.cos(view.polar),
        target.z + view.distance * sinP * Math.cos(view.azimuth),
      );
      camera.lookAt(target);
    }
    applyCamera();

    // Key / fill / rim lights.  The image is anchored by the generated
    // environment map, these add shape and soft contact shadows.
    const key = new THREE.DirectionalLight(0xfff0d8, 2.1);
    key.position.set(-4.8, 9.0, 6.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -6.5;
    key.shadow.camera.right = 6.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -6.5;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 26;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3.5;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xb8c4d0, 0.4);
    fill.position.set(6.8, 4.8, -4.6);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffd9a6, 0.95);
    rim.position.set(-2.0, 5.2, -8.8);
    scene.add(rim);

    // A soft front fill from the viewing side, no shadows, so the gear train
    // stays legible under the top plate.
    const front = new THREE.DirectionalLight(0xffe9ce, 1.5);
    front.position.set(-6.0, 4.2, 8.0);
    scene.add(front);

    // Small display lights inside the case make the gear train readable
    // through the open top plate, as a museum vitrine would.
    const caseWarm = new THREE.PointLight(0xffe0b0, 7.0, 4.6, 2);
    caseWarm.position.set(-0.9, 1.25, 2.3);
    scene.add(caseWarm);
    const caseCool = new THREE.PointLight(0xfff1dc, 4.0, 3.6, 2);
    caseCool.position.set(1.7, 1.9, -1.4);
    scene.add(caseCool);

    const ambient = new THREE.HemisphereLight(0xcfd8e6, 0x2a1a0e, 0.38);
    scene.add(ambient);

    // A warm museum spot from above the open top plate.  It has no shadow,
    // so it can reach the gear train between the plates.
    const displaySpot = new THREE.SpotLight(0xffdfb2, 38, 15, 0.62, 0.85, 2);
    displaySpot.position.set(0.6, 8.6, 3.2);
    displaySpot.target.position.set(0, 0.9, 0);
    scene.add(displaySpot);
    scene.add(displaySpot.target);

    const orrery = buildOrrery(scene);
    if (params.has('envscale')) {
      const k = Number(params.get('envscale'));
      if (Number.isFinite(k) && k > 0) {
        const seen = new Set();
        scene.traverse((o) => {
          const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
          for (const m of mats) {
            if (seen.has(m)) continue;
            seen.add(m);
            if (typeof m.envMapIntensity === 'number') m.envMapIntensity *= k;
          }
        });
      }
    }
    if (params.get('plateshadow') === '0') {
      const top = orrery.root.getObjectByName('plates');
      if (top) top.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    if (params.get('glass') === '0') {
      for (const name of ['dome', 'dome-rim']) {
        const object = orrery.root.getObjectByName(name);
        if (object) object.visible = false;
      }
    }
    if (params.get('debug') === '1') {
      const info = [];
      orrery.root.traverse((o) => {
        if (o.name && /dome|glass/i.test(o.name)) info.push(`${o.name}:${o.visible}`);
      });
      const d = document.createElement('div');
      d.id = 'orrery-debug';
      d.style.cssText = 'position:fixed;top:0;right:0;color:#fff;background:#000;font:12px monospace;padding:6px;z-index:99';
      d.textContent = info.join(' | ') || 'no dome objects';
      document.body.appendChild(d);
    }

    let needsRender = true;
    let lastRenderAt = -1;
    let renderCount = 0;

    // State -----------------------------------------------------------------
    const state = {
      driveAngle: Number.isFinite(Number(params.get('drive'))) && params.has('drive')
        ? Number(params.get('drive')) : 0,
      playing: params.get('paused') === '1' ? false : true,
      dir: params.get('reverse') === '1' ? -1 : 1,
      speed: DEFAULT_SPEED,
      currentRate: 0,
      crankDrag: false,
      section: 0,
      trace: null,
    };

    if (params.has('speed')) {
      const s = Number(params.get('speed'));
      if (Number.isFinite(s)) state.speed = Math.min(32, Math.max(0.25, s));
    }

    speedInput.value = String(Math.round(
      Math.log(state.speed / 0.25) / Math.log(32 / 0.25) * 1000,
    ));
    state.section = params.has('section')
      ? Math.min(1, Math.max(0, Number(params.get('section')) || 0)) : 0;
    sectionInput.value = String(state.section);
    orrery.setSection(state.section);

    function formatSpeed(v) {
      return v < 9.95 ? `${v.toFixed(2)}×` : `${v.toFixed(1)}×`;
    }

    function updatePlayUI() {
      playBtn.dataset.playing = state.playing ? 'true' : 'false';
      playBtn.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
      playBtn.setAttribute('title', state.playing ? 'Pause' : 'Play');
      reverseBtn.setAttribute('aria-pressed', state.dir < 0 ? 'true' : 'false');
      motionStateEl.textContent = state.playing
        ? (state.dir < 0 ? 'Reversed' : 'Running')
        : 'Paused';
    }
    updatePlayUI();
    speedValue.textContent = formatSpeed(state.speed);
    sectionValue.textContent = state.section <= 0.001 ? 'Open' : `${Math.round(state.section * 100)}%`;

    playBtn.addEventListener('click', () => {
      state.playing = !state.playing;
      updatePlayUI();
      needsRender = true;
    });

    reverseBtn.addEventListener('click', () => {
      state.dir *= -1;
      updatePlayUI();
      needsRender = true;
    });

    speedInput.addEventListener('input', () => {
      const t = Number(speedInput.value) / 1000;
      state.speed = speedFromSlider(t);
      speedValue.textContent = formatSpeed(state.speed);
      needsRender = true;
    });

    sectionInput.addEventListener('input', () => {
      state.section = Number(sectionInput.value);
      orrery.setSection(state.section);
      sectionValue.textContent = state.section <= 0.001
        ? 'Open' : `${Math.round(state.section * 100)}%`;
      needsRender = true;
    });

    // Tracing ---------------------------------------------------------------
    function setTrace(name) {
      state.trace = name;
      orrery.setTrace(name);
      if (!name) {
        labelEl.hidden = true;
      } else {
        const info = orrery.getTraceInfo(name);
        if (!info) {
          labelEl.hidden = true;
        } else {
          const ratio = info.driveTeeth / info.tubeTeeth;
          const period = info.periodDays.toLocaleString('en-GB', {
            minimumFractionDigits: 3,
            maximumFractionDigits: 3,
          });
          labelEl.innerHTML = [
            `<div class="label-name">${info.name}</div>`,
            `<div class="label-row"><span>Gear pair</span><b>${info.driveTeeth} : ${info.tubeTeeth}</b></div>`,
            `<div class="label-row"><span>Ratio d : t</span><b>${ratio.toFixed(3)} : 1</b></div>`,
            `<div class="label-row"><span>Real period</span><b>${period} days</b></div>`,
          ].join('');
          labelEl.hidden = false;
        }
      }
      needsRender = true;
    }

    if (params.has('trace')) {
      const t = params.get('trace');
      if (orrery.getTraceInfo(t)) setTrace(t);
    }

    // Composer --------------------------------------------------------------
    const composer = new EffectComposer(renderer);
    composer.renderTarget1.samples = 4;
    composer.renderTarget2.samples = 4;
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);

    const renderPass = new RenderPass(scene, camera);
    const ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight, 16);
    ssaoPass.kernelRadius = 0.055;
    ssaoPass.minDistance = 0.0015;
    ssaoPass.maxDistance = 0.09;
    ssaoPass.output = SSAOPass.OUTPUT.Default;

    const outputPass = new OutputPass();

    if (params.get('ssao') === '0') ssaoPass.enabled = false;
    if (params.has('exposure')) {
      const e = Number(params.get('exposure'));
      if (Number.isFinite(e)) renderer.toneMappingExposure = e;
    }

    composer.addPass(renderPass);
    composer.addPass(ssaoPass);
    composer.addPass(outputPass);

    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      needsRender = true;
    }
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 120));

    // Camera interaction ----------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const tmpVec = new THREE.Vector3();
    const tmpVec2 = new THREE.Vector3();
    const crankPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 3.70);

    function setNdc(event) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointerNdc, camera);
    }

    const drag = {
      active: false,
      id: null,
      lastX: 0,
      lastY: 0,
      moved: 0,
      startX: 0,
      startY: 0,
      crank: false,
      prevCrankAngle: 0,
      pressedPlanet: null,
    };

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      setNdc(event);
      const knobHit = raycaster.intersectObjects(orrery.crankPickables, false).length > 0;
      const planetHits = knobHit ? [] : raycaster.intersectObjects(orrery.planetMeshes, false);
      drag.pressedPlanet = planetHits.length > 0 ? planetHits[0].object.userData.planet : null;
      drag.active = true;
      drag.id = event.pointerId;
      drag.crank = knobHit;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.startX = event.clientX;
      drag.startY = event.clientY;
      drag.moved = 0;
      canvas.setPointerCapture(event.pointerId);
      if (knobHit) {
        drag.crank = true;
        state.crankDrag = true;
        state.currentRate = 0;
        const hit = raycaster.ray.intersectPlane(crankPlane, tmpVec);
        if (hit) {
          drag.prevCrankAngle = Math.atan2(tmpVec.z - 0, tmpVec.y - 0.30);
        } else {
          drag.prevCrankAngle = state.driveAngle;
        }
        motionStateEl.textContent = 'Cranking';
        canvas.style.cursor = 'grabbing';
      } else {
        drag.crank = false;
        canvas.style.cursor = 'grabbing';
      }
      needsRender = true;
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!drag.active) {
        setNdc(event);
        const overPlanet = raycaster.intersectObjects(orrery.planetMeshes, false).length > 0;
        canvas.style.cursor = overPlanet ? 'pointer' : 'grab';
        return;
      }
      if (event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.lastX;
      const dy = event.clientY - drag.lastY;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);

      if (drag.crank) {
        setNdc(event);
        const hit = raycaster.ray.intersectPlane(crankPlane, tmpVec);
        if (hit) {
          const a = Math.atan2(tmpVec.z, tmpVec.y - 0.30);
          let d = a - drag.prevCrankAngle;
          if (d > Math.PI) d -= TAU;
          if (d < -Math.PI) d += TAU;
          state.driveAngle += d;
          drag.prevCrankAngle = a;
          needsRender = true;
        }
      } else {
        // Grab-the-model orbit: the camera moves opposite to the finger.
        viewTarget.azimuth -= dx * 0.0055;
        viewTarget.polar -= dy * 0.0045;
        viewTarget.polar = Math.min(1.46, Math.max(0.16, viewTarget.polar));
        needsRender = true;
      }
      needsRender = true;
    });

    function finishPointer(event) {
      if (!drag.active || event.pointerId !== drag.id) return;
      const wasClick = !drag.crank && drag.moved < 5;
      drag.active = false;
      state.crankDrag = false;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
      canvas.style.cursor = 'grab';
      if (drag.crank) updatePlayUI();
      if (wasClick) {
        setTrace(drag.pressedPlanet || null);
      }
      needsRender = true;
    }
    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      let delta = event.deltaY;
      if (event.deltaMode === 1) delta *= 16;
      else if (event.deltaMode === 2) delta *= 100;
      const factor = event.ctrlKey ? 0.0105 : 0.00095;
      viewTarget.distance *= Math.exp(delta * factor);
      viewTarget.distance = Math.min(30, Math.max(6.2, viewTarget.distance));
      needsRender = true;
    }, { passive: false });

    // Simulation / render loop ---------------------------------------------
    const clock = { last: performance.now() };
    const IDLE_RENDER_INTERVAL = 250; // 4 fps while paused and idle

    function step(dt) {
      let active = false;

      const rateTarget = (state.playing && !state.crankDrag)
        ? state.dir * state.speed * DRIVE_RATE_AT_1X
        : 0;
      const ease = 1 - Math.exp(-dt / 0.22);
      state.currentRate += (rateTarget - state.currentRate) * ease;
      if (Math.abs(state.currentRate) < 1e-5 && rateTarget === 0) state.currentRate = 0;

      if (state.currentRate !== 0) {
        state.driveAngle += state.currentRate * dt;
        active = true;
      }

      const k = 1 - Math.exp(-dt * 11);
      for (const keyName of ['azimuth', 'polar', 'distance']) {
        const diff = viewTarget[keyName] - view[keyName];
        if (Math.abs(diff) > 1e-5) {
          view[keyName] += diff * k;
          active = true;
        } else {
          view[keyName] = viewTarget[keyName];
        }
      }
      if (active) applyCamera();

      if (drag.active || state.crankDrag) active = true;
      return active;
    }

    function updateReadout() {
      const r = readout(state.driveAngle);
      const turns = r.turns.toFixed(3);
      const years = r.earthYears.toFixed(3);
      readoutEl.textContent = `${turns} drive turns · ${years} Earth years`;
      readoutEl.dataset.turns = r.turns.toFixed(6);
      readoutEl.dataset.earthYears = r.earthYears.toFixed(6);
    }

    function updateLabelPosition() {
      if (!state.trace || labelEl.hidden) return;
      const anchor = orrery.getTraceAnchor(state.trace, tmpVec2);
      if (!anchor) return;
      const p = anchor.clone().project(camera);
      if (p.z > 1 || p.z < -1) {
        labelEl.style.visibility = 'hidden';
        return;
      }
      labelEl.style.visibility = 'visible';
      const w = window.innerWidth;
      const h = window.innerHeight;
      let x = (p.x * 0.5 + 0.5) * w;
      let y = (-p.y * 0.5 + 0.5) * h;
      const half = labelEl.offsetWidth / 2 + 14;
      x = Math.max(half, Math.min(w - half, x));
      y = Math.max(labelEl.offsetHeight + 18, y);
      labelEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
    }

    function render(now) {
      orrery.update(state.driveAngle, now / 1000);
      updateReadout();
      updateLabelPosition();
      composer.render();
      renderCount++;
      lastRenderAt = now;
    }

    function animate(now) {
      const dt = Math.min(0.05, Math.max(0, (now - clock.last) / 1000));
      clock.last = now;
      const active = step(dt);
      const idleDue = now - lastRenderAt >= IDLE_RENDER_INTERVAL;
      if (active || needsRender || idleDue) {
        needsRender = false;
        render(now);
      }
      requestAnimationFrame(animate);
    }

    // Initial frame.
    orrery.update(state.driveAngle, 0);
    composer.render();
    lastRenderAt = performance.now();
    requestAnimationFrame(animate);

    // Idle fallback: some browsers throttle or pause requestAnimationFrame.
    // This still gives the cosmetic sun shimmer its few frames per second
    // while nothing else changes, and never runs at full rate.
    if (params.get('idle') !== '0') {
      setInterval(() => {
        if (document.hidden || state.playing || drag.active || state.crankDrag) return;
        const now = performance.now();
        if (now - lastRenderAt >= 240) {
          needsRender = false;
          render(now);
        }
      }, 250);
    }

    // Debug/verification hooks (query parameters); harmless in normal use.
    function projectWorld(v) {
      const p = v.clone().project(camera);
      return {
        x: (p.x * 0.5 + 0.5) * window.innerWidth,
        y: (-p.y * 0.5 + 0.5) * window.innerHeight,
        z: p.z,
      };
    }

    window.__orrery = {
      state,
      orrery,
      camera,
      view,
      viewTarget,
      get renderCount() { return renderCount; },
      planetScreen(name) {
        const m = orrery.mechanisms.find((mm) => mm.planet.name === name);
        if (!m) return null;
        const v = new THREE.Vector3();
        m.planetMesh.getWorldPosition(v);
        return projectWorld(v);
      },
      knobScreen() {
        const v = new THREE.Vector3();
        orrery.crankPickables[0].getWorldPosition(v);
        return projectWorld(v);
      },
      crankScreenAt(angle) {
        return projectWorld(new THREE.Vector3(
          -3.70 - 0.058,
          0.30 + 0.24 * Math.cos(angle),
          0.24 * Math.sin(angle),
        ));
      },
      setSection(t) {
        state.section = t;
        sectionInput.value = String(t);
        orrery.setSection(t);
        needsRender = true;
      },
      setTrace,
      setView(v) {
        Object.assign(viewTarget, v);
        needsRender = true;
      },
    };
  }
}
