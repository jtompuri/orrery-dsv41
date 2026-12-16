# The Fairweather Orrery

A hand-cranked brass orrery for the browser. One drive shaft turns six gear
pairs; each pair drives a nested tube, a rigid arm and a planet. The drive
angle is the only animated mechanical value.

**Live demo:** <https://jtompuri.github.io/orrery-dsv41/>

Rendered with Three.js r160 (vendored) using WebGL 2. All textures, wood
grain, planet enamel, engraving and the studio environment are generated
procedurally at runtime. There is no build step and the page makes no external network
requests.

## Run it

```bash
python3 -m http.server 5173 --bind 127.0.0.1
```

Then open <http://127.0.0.1:5173/>. Any static file server works; `npm start`
runs the same Python server. There is nothing to install and no bundler.

## Controls

- **Play / pause** (`#orrery-play`) eases the drive in and out of motion.
- **Reverse** (`#orrery-reverse`) changes the direction of the drive.
- **Rate** (`#orrery-speed`) is logarithmic from 0.25× to 32×, default 2×.
- **Section** (`#orrery-section`) slides a vertical cutting plane from outside
  the model to the central axis: the dome, open plates, gears and their frame
  hardware are cut away, while the tubes, arms, planets, sun, crank, input
  shaft and drive shaft are never cut.
- **Elapsed** (`#orrery-readout`) shows signed drive-shaft turns and the
  equivalent Earth years: `turns = driveAngle / 2π`,
  `earthYears = turns · 105 / 39`.
- **Click a planet** to trace its arm, tube, tube gear and drive gear. Other
  mechanisms become semi-transparent but keep every face. The label
  (`#orrery-label`) follows the planet and shows its gear pair, ratio and real
  orbital period. Click empty space to clear.
- **Drag** to orbit, **wheel** to zoom (≈10 % per notch), or trackpad pinch.
  The crank knob can also be dragged directly to turn the drive; auto-play is
  suspended while it is held.

## Tests

The mechanism has automated tests that need no browser:

```bash
npm test
# or: node --test tests/mechanism.test.mjs
# or: bash tests/run-tests.sh   (finds a local Node if it is not on PATH)
```

Node.js 18 or newer is required only for the tests. No packages are installed.

## Layout

- `index.html`, `styles.css` — page and control panel.
- `src/mechanism.js` — the pure mechanism: constants, tooth profile, tube
  angles, arm angles, planet positions and readout functions.
- `src/geometry.js` — toothed gear outlines, rings, tubes, bars and screws.
- `src/materials.js` — procedural brass, steel, wood, planet, ring, sun,
  cartouche and orbit materials.
- `src/environment.js` — the generated studio environment map.
- `src/orrery.js` — assembly of the base, plates, frame, gears, nested tubes,
  arms, planets, crank, bevel pair, dome and sun; section/trace state.
- `src/main.js` — renderer, camera controls, UI wiring, picking and the
  idle-aware render loop.
- `vendor/three/` — Three.js r160 module build and the addons used for SSAO
  and tone mapping.
- `tests/` — pure mechanism tests.
- `tools/shot` — an optional local verification helper: it drives headless
  Chromium with software WebGL, captures a PNG, reports console errors and
  can click a planet, drag the crank or orbit the camera. Run
  `tools/shot --help`.

## Notes

- The glass dome is a transmissive, refracting `MeshPhysicalMaterial` with a
  Fresnel rim; the seam is a brass torus at the base.
- Anti-aliasing uses a 4× multisampled WebGL 2 render target, with SSAO and
  ACES tone mapping. The device pixel ratio is capped at 2.
- While paused and idle, the full scene is drawn at about 4 fps (for the
  cosmetic sun shimmer) instead of every frame.
- Debug query parameters used during verification: `?paused=1`, `?drive=`,
  `?speed=`, `?section=`, `?trace=Saturn`, `?cam=azimuth,polar,distance`,
  `?ssao=0`, `?glass=0`, `?idle=0` (for fast static screenshots).

## Sources and licences

See [SOURCES.md](SOURCES.md). Three.js is MIT-licensed; everything else in
the project is original procedural content.
