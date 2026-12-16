# Sources and licences

## Three.js

- **Files:** `vendor/three/three.module.js` and the addons under
  `vendor/three/addons/` (`postprocessing/EffectComposer.js`,
  `RenderPass.js`, `ShaderPass.js`, `MaskPass.js`, `Pass.js`, `SSAOPass.js`,
  `OutputPass.js`; `shaders/CopyShader.js`, `OutputShader.js`,
  `SSAOShader.js`; `math/SimplexNoise.js`).
- **Version:** three.js r160 (`three@0.160.0`).
- **Source:** <https://unpkg.com/three@0.160.0/build/three.module.js> and
  <https://unpkg.com/three@0.160.0/examples/jsm/>.
- **Licence:** MIT. The copyright and SPDX header is retained in
  `three.module.js`; see <https://github.com/mrdoob/three.js/blob/r160/LICENSE>.

## Everything else

No downloaded textures, HDR environment maps, fonts, models or audio are used.
All imagery is generated at runtime by canvas code in `src/materials.js` and
`src/environment.js`:

- dark walnut lacquer and end-grain textures,
- brushed and turned brass roughness maps,
- six painted/enamelled planet surfaces,
- Saturn's engraved ring texture,
- the sun's shimmering surface and glow sprites,
- the maker's cartouche,
- the equirectangular studio environment that is converted to a PMREM.

Typography uses only system serif faces (Georgia / Times New Roman /
Palatino); no font files are shipped or fetched.
