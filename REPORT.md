# Build report — The Fairweather Orrery

This report follows SPEC.md section by section. All screenshots and browser
checks were made with headless Chromium 159 using SwiftShader software WebGL 2
(the environment's `shot` command was not installed, so `tools/shot` in this
project was used instead; it drives the same kind of headless Chromium and
reports console errors). The mechanism tests are separate and need no browser.

## 1. Deliverable

- Static project: `index.html`, `styles.css`, `src/`, and a vendored Three.js
  r160. No bundler, no install step, no external network requests.
- `README.md` gives the serving command:
  `python3 -m http.server 5173 --bind 127.0.0.1` (also `npm start`).
- Three.js is vendored under `vendor/three/` (MIT); its addons for SSAO and
  tone mapping are included. `SOURCES.md` lists them and states that every
  texture and environment is procedural.
- WebGL 2 is used by Three.js. Verified: `canvas.getContext('webgl2')` is
  non-null in the headless checks. No WebGPU path is used, so no fallback is
  needed.
- Resize handler recreates renderer/composer sizes and camera aspect; DPR is
  capped at 2 (`DPR_CAP`). A full-effects load with SSAO, the glass dome, the
  trace state and controls produced **no console errors and no console
  warnings** in the checks.

## 2. Motion

- `driveAngle` is the only animated mechanical value. It is changed only by
  playback integration, the rate/reverse controls, and dragging the crank
  knob. Every tube, arm, planet position and readout value is computed from it
  each frame in `src/mechanism.js`.
- `tubeAngle = -(driveTeeth / tubeTeeth) * driveAngle + meshOffset`,
  `meshOffset = PI - PI / tubeTeeth`, exactly as specified.
- At speed 1x the rate is `2 * PI / 88`; tests check Mercury's 8 s and Saturn's
  968 s tube periods from that rate.
- Tests cover arbitrary drive angles, both positive and negative, and each
  layer. A live browser check at `driveAngle = 2.34` compared the actual
  `driveGear.rotation.y`, `tubeGear.rotation.y`, `armGroup.rotation.y` and
  planet world positions against independently computed formulas: all errors
  were at floating-point noise (< 2e-15), and orbit radii were exactly
  0.75 / 1.10 / 1.50 / 1.90 / 2.50 / 3.15.
- The planets have no clock/speed state. `periodDays` exists only as immutable
  data for the label. The cosmetic sun shimmer and halo pulse use real time,
  which SPEC 8 explicitly allows; they are not mechanical angles.

## 3. Gear table

- Module 0.02, gear thickness 0.07, 144 teeth per pair, pitch radii and
  centre distances 1.44. Layers are at Y = 0.45 + 0.14 k.
- Tooth profile is built from the specified polar points
  `(rRoot, ±halfRoot) (rPitch, ±halfPitch) (rTip, ±halfTip)` and the root
  circle; root arcs are sampled with eight points per gap. No bevel/chamfer is
  added, so the mid-thickness outline is exactly the specified one.
- Tooth j is centred at `2*PI*j/N` in the gear shape's frame and tooth 0 is on
  +X. Gear groups use `rotation.y = -angle`, so tooth 0 of a drive gear points
  at the drive angle and tooth 0 of a tube gear at the tube angle. Tests verify
  the drive-tooth/tube-gap alignment at meshing positions for all six pairs and
  the mesh offset.
- Large gears use a solid rim and hub with 4–6 rounded spoke bars (6 for 110+
  teeth, 5 for 70+, 4 for the other large wheels), reading as open cut-out
  spokes. Small gears are solid toothed discs with the required bore.
- Gears are at the table positions; drive gears on the drive shaft at
  (-1.44, gearY), tube gears on the central axis.

## 4. Fixed structure

Built to the listed numbers:

- Base: wood out to 4.25, brass trim 4.25–4.35, Y −0.35 to 0. The wood top is
  1 mm below the trim top and the trim overlaps the wood by 1 mm radially so no
  visible surfaces are coplanar.
- Bottom plate 0.375–0.405, top plate 1.25–1.29, each an open frame: rim
  2.80–3.00, centre bearing 0.24–0.42, drive bearing 0.09–0.17 at (−1.44, 0),
  six 0.10-wide spokes from 0.40 to 2.82, and the two drive-bar segments
  (−0.40…−1.29 and −1.59…−2.82). Bars are inset slightly in Y where they meet
  the rim/bearings to avoid coplanar flicker.
- Six pillars radius 0.04 at distance 2.92 and 30°/90°/…/330°, Y 0–1.25.
- Fixed central post radius 0.03, Y 0–1.77.
- Drive shaft radius 0.07, Y 0.30–1.27, at (−1.44, 0), with a keyway.
- Glass dome: upper hemisphere radius 4.20 centred at Y 0, plus a brass seam
  torus at its foot.
- The sun sits on the post at (0, 2.15, 0), radius 0.38, and does not orbit.

Extra hardware that changes no specified dimension: pillar finials and base
collars, nuts/screws at the pillars and bearings, drive-shaft spacer washers,
arm-hub set screws, and a mounted maker's cartouche on the top-plate rim.

## 5. Nested tubes, arms, planets

- Tube geometries use the exact inner/outer radii and run from each gear’s
  centre Y to that planet’s arm Y; they are nested with clearance. The orbital
  plane is Y = 2.15.
- Hubs are 0.025-high ring collars of radius tubeOuter + 0.02 at the arm Y.
  Arms are 0.025 × 0.05 flat brass bars from the hub to the orbit radius, with a
  small round riser boss. Risers are radius 0.012 and reach Y = 2.15. Planets
  are centred at the orbit radius and Y = 2.15 with the listed radii.
- Arm offset is added only to the arm group
  (`tubeAngle + armOffsetDeg`), never to the gear phase. A test checks this and
  the arm’s derivative.
- Saturn’s ring is a flat textured brass ring, inner 0.21, outer 0.30, tilted
  20°. Orbit ribbons are thin, semi-transparent brass rings at Y = 2.15.
- All six orbit radii and planet world positions were checked live against the
  table.

## 6. Hand crank

- Horizontal input shaft at Y 0.30 from the drive shaft to x = −3.70, a pair of
  visual 1:1 bevel gears (radius 0.06) at the bottom of the drive shaft, a
  0.24-long crank arm, a wooden turned knob, and a small input bearing block.
- Crank group `rotation.x = driveAngle`, so the crank angle equals the drive
  angle. Input shaft and bevel gears are likewise driven by the drive angle.
- Pointer dragging on the knob/arm intersects the plane x = −3.70, converts
  the pointer angle into a drive-angle delta, and does not touch any other
  mechanical value. Auto-play is suspended while held (`currentRate` is set to
  0 and the target rate is 0 while `crankDrag`).
- Verified with real CDP mouse events: after a crank drag the drive angle
  changed and `crank.rotation.x` equalled it exactly; the screenshot check also
  confirmed there were no console errors.

## 7. Interface

- Play/pause (`#orrery-play`), reverse (`#orrery-reverse`) and the logarithmic
  speed slider (`#orrery-speed`, 0.25×–32×, default 2×) are wired and tested.
  Play/pause uses a short velocity envelope on the drive rate only, so motion
  eases in and out.
- The section slider (`#orrery-section`) drives one local clipping plane from
  x = −4.6 (open) to x = 0 (half cut through the central axis). Live checks
  showed the plane constant goes 4.6 → 0. Material clipping-plane counts were
  checked: dome and gears are clipped; tubes, arms, planets, crank, drive shaft
  are not. Plates, pillars, finials, screws, nuts, washers, cartouche, seam
  ring, dome rim and the input bearing are clipped with the frame.
- Readout (`#orrery-readout`) shows signed turns and Earth years; live checks
  at driveAngle 2.34 gave turns 0.372423 and years 1.002676, matching the
  formulas, and at driveAngle −6.5 it showed −1.035 turns and −2.785 Earth
  years.
- Click to trace: raycasting the planet meshes on a click (a click is
  distinguished from a camera drag by <5 px movement). The selected
  mechanism’s arm, tube and both of its gears get an emissive highlight; all
  other mechanisms become transparent (`opacity = 0.2 × base`, depth write
  off, double-sided) while retaining every face. The label (`#orrery-label`)
  shows name, drive:tube teeth, drive/tube ratio and the real period, and its
  position is re-projected from the planet every rendered frame. Clicking empty
  space clears it. All of this was exercised with real CDP mouse events for
  Saturn, Jupiter and an empty click, and produced no console errors.
- Camera: grab-style orbit (dragging right decreases the camera azimuth, so
  the model appears to turn right), polar clamped to keep the camera above the
  base, wheel zoom at ≈10 % per 100 px notch (`exp(0.00095·deltaY)`), trackpad
  ctrl-wheel at a comparable rate, smoothed camera damping and distance limits
  6.2–30. Default view framed to show the whole base and dome.
- Load: while paused and idle the page renders the cosmetic shimmer at about
  4 fps (250 ms interval fallback independent of `requestAnimationFrame`), not
  continuously at full rate; while moving it renders every animation frame.
  A live count showed only a few idle renders over 1.3 s.

## 8. Look

- Polished/brushed brass with varied tones and turning/brush roughness maps;
  steel shafts, screws and risers; dark lacquered wood with procedural long
  grain on top and end-grain arcs on the edge; brass trim.
- Generated equirectangular studio environment converted to a PMREM, so the
  metal has something to reflect. No downloaded HDR or textures.
- MeshPhysicalMaterial glass with transmission, IOR 1.5, thickness and
  clearcoat, plus a Fresnel rim shader; brass seam ring at the base.
- 4× multisampled WebGL 2 render target, SSAO, ACES tone mapping, PCF soft
  shadows and a soft grounding shadow. A 36° vertical FOV is about a 37 mm
  lens equivalent on full frame.
- Enamelled procedural planet textures (no photographs); a gilded, softly
  glowing, shimmering sun with additive halos; an engraved brass texture on
  Saturn’s ring; thin orbit ribbons. No asteroid belt or piston.
- All extra hardware listed in SPEC 8 is present: finials, nuts/screws,
  washers, set screws, rounded spoke ends, and the cartouche.

## 9. Verification

- `npm test` / `node --test tests/mechanism.test.mjs` / `bash tests/run-tests.sh`:
  **11 tests pass**. They cover the table, tooth profile, mesh offset, tube
  angle formula, 1x periods, tooth 0/mesh phases, arm offset isolation,
  “nothing moves when the drive angle does not change”, readout values
  (including negative/Earth-year cases), the logarithmic speed mapping and the
  real periods.
- Headless Chromium checks (`tools/shot`, software WebGL 2):
  - default view, close-up, section at 50 % and half cut, Saturn and Jupiter
    traces, planet click then empty-space clear, crank drag, camera drag,
    wheel zoom, play/pause/reverse, speed and section sliders, idle render
    count;
  - console errors and warnings: **none**;
  - WebGL 2 context and no fatal overlay.
- The supplied environment had no `shot` binary, so the equivalent local helper
  is documented in the README and used for the PNGs.

### Not done or not verified

- All rendering was verified under SwiftShader software WebGL 2, not on a
  physical GPU. Frame rate, SSAO/MSAA quality and glass behaviour on a desktop
  GPU were not measured directly.
- Trackpad pinch was implemented from the documented ctrl-wheel event but was
  not physically exercised (wheel events were); touch/two-finger pinch on a
  phone was not tested.
- The crank is turned directly by the pointer rather than with simulated
  inertia; its “weight” is visual (brass arm, turned wooden knob) and the play
  easing, not a physics model.
- The section is an open clipping cut (the cut edges show the interior of the
  brass shells) rather than stencil-capped solid cross-sections. This was a
  deliberate scope choice; it does not leave cut frame hardware behind.
- Visual taste (lighting balance, the large soft reflection on the base) was
  judged from the PNGs; a human museum-style lighting review was not available.
