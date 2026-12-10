import * as THREE from 'three';

/**
 * Text drawn into canvas textures: landmark signs, the whiteboard in the
 * garage, the laptop glow. No font files are shipped; the browser's
 * default sans-serif is used.
 */

export interface LabelOptions {
  color?: string;
  background?: string;
  fontSize?: number;
  padding?: number;
  bold?: boolean;
}

export function makeTextCanvas(lines: string[], opts: LabelOptions = {}): HTMLCanvasElement {
  const fontSize = opts.fontSize ?? 48;
  const padding = opts.padding ?? 18;
  const font = `${opts.bold === false ? '' : 'bold '}${fontSize}px system-ui, sans-serif`;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const width = Math.ceil(Math.max(...lines.map((l) => measure.measureText(l).width)) + padding * 2);
  const height = Math.ceil(lines.length * fontSize * 1.25 + padding * 2);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (opts.background) {
    ctx.fillStyle = opts.background;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, fontSize * 0.3);
    ctx.fill();
  }
  ctx.font = font;
  ctx.fillStyle = opts.color ?? '#ffffff';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, width / 2, padding + i * fontSize * 1.25));
  return canvas;
}

/** A camera-facing sign floating above a landmark. */
export function makeLabelSprite(text: string, worldHeight: number, opts: LabelOptions = {}): THREE.Sprite {
  const canvas = makeTextCanvas(text.split('\n'), { background: 'rgba(15,18,30,0.72)', ...opts });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set((worldHeight * canvas.width) / canvas.height, worldHeight, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** A flat textured panel (whiteboard, billboard, screen). */
export function makeTextPanel(
  lines: string[],
  width: number,
  opts: LabelOptions & { emissive?: boolean } = {},
): THREE.Mesh {
  const canvas = makeTextCanvas(lines, opts);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const height = (width * canvas.height) / canvas.width;
  const material = opts.emissive
    ? new THREE.MeshBasicMaterial({ map: texture })
    : new THREE.MeshLambertMaterial({ map: texture });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
}
