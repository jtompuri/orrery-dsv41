import * as THREE from 'three';

/**
 * A procedural equirectangular studio environment, converted to a prefiltered
 * radiance map.  Large soft highlights give the brass believable reflections
 * and keep the glass dome readable; nothing is downloaded.
 */
export function createStudioEnvironment(renderer) {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Dark seamless surround, a little warmer towards the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#4a4438');
  sky.addColorStop(0.34, '#2a251e');
  sky.addColorStop(0.55, '#1c1813');
  sky.addColorStop(0.72, '#17110c');
  sky.addColorStop(1, '#21170f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  function softbox(u, v, rx, ry, color, strength) {
    const x = u * W;
    const y = v * H;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${color},${strength})`);
    g.addColorStop(0.35, `rgba(${color},${strength * 0.62})`);
    g.addColorStop(0.72, `rgba(${color},${strength * 0.14})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Broad warm overhead key.
  softbox(0.35, 0.16, 520, 190, '255,244,224', 0.95);
  // Long, narrow strip for a crisp line of reflection.
  softbox(0.52, 0.27, 700, 42, '255,250,238', 1.0);
  // Cool fill at the left.
  softbox(0.07, 0.42, 300, 380, '188,204,222', 0.38);
  // Warm rim light behind.
  softbox(0.87, 0.4, 260, 330, '255,214,160', 0.45);
  // Small bright accents.
  softbox(0.72, 0.55, 110, 90, '255,245,225', 0.35);
  softbox(0.18, 0.62, 150, 80, '210,225,245', 0.22);

  // A dim floor bounce under the instrument.
  softbox(0.5, 0.72, 720, 260, '150,118,78', 0.28);

  // A warm band near the horizon, reflected in the base.
  const band = ctx.createLinearGradient(0, H * 0.58, 0, H * 0.78);
  band.addColorStop(0, 'rgba(150,112,64,0)');
  band.addColorStop(0.45, 'rgba(220,186,132,0.42)');
  band.addColorStop(1, 'rgba(70,48,26,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, H * 0.58, W, H * 0.2);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(equirect);
  const texture = target.texture;
  texture.name = 'fairweather-studio';

  equirect.dispose();
  pmrem.dispose();

  return texture;
}
