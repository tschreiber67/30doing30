import * as THREE from 'three';
import type { Collider } from './city';
import { makeTextCanvas, makeTextPanel } from './labels';

/**
 * The garage: the most important room in startup mythology. The player
 * starts here, seated at the laptop where the pitch deck gets written.
 */
export interface Garage {
  group: THREE.Group;
  colliders: Collider[];
  /** Where the player's character sits, and which way it faces (radians). */
  seat: { position: THREE.Vector3; facing: number };
  /** Over-the-shoulder camera while seated. */
  seatCamera: { position: THREE.Vector3; target: THREE.Vector3 };
  laptop: THREE.Vector3;
  /** Point just outside the open garage door. */
  doorway: THREE.Vector3;
  setScreen(lines: string[]): void;
  update(dt: number, elapsed: number): void;
  /** True when a point is inside the garage footprint. */
  contains(p: THREE.Vector3): boolean;
  /** Hide the ceiling and roof so the third-person camera can see inside. */
  setCutaway(on: boolean): void;
}

const W = 8; // interior width (x)
const D = 9; // interior depth (z)
const H = 3.6;

/**
 * @param pointLights Warm bulbs and screen glow. Off on the low tier: every
 * point light adds per-pixel lighting work to every material in the scene.
 */
export function createGarage(lot: THREE.Vector3, pointLights = true): Garage {
  const group = new THREE.Group();
  group.name = 'garage';
  const colliders: Collider[] = [];
  const gx = lot.x + 3;
  const gz = lot.z;
  const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });

  const add = (mesh: THREE.Mesh, collide = false) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (collide) {
      const b = new THREE.Box3().setFromObject(mesh);
      colliders.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, maxY: b.max.y });
    }
    return mesh;
  };
  const block = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, collide = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color));
    m.position.set(x, y + h / 2, z);
    return add(m, collide);
  };

  // The house next door (the garage is attached to it).
  block(10, 5, 11, 0xe9dcc6, lot.x - 6, 0, gz, true);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3, 4), lam(0x6b4436));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, 0.95);
  roof.position.set(lot.x - 6, 6.5, gz);
  add(roof);
  block(1.4, 2.2, 0.1, 0x6b4a3a, lot.x - 6, 0, gz + 5.56); // front door

  // Driveway and lawn. Heights stack above the city's block lawns (top at y=0.11).
  block(22, 0.12, 26, 0x6fa451, lot.x - 2, 0, gz + 2);
  block(W, 0.14, 12, 0x9d9a92, gx, 0, gz + D / 2 + 6);

  // Garage shell: floor, back wall, side walls, ceiling. Front is open.
  block(W, 0.16, D, 0x8c8a85, gx, 0, gz);
  block(W + 0.4, H, 0.2, 0xd8d0c0, gx, 0, gz - D / 2, true);
  block(0.2, H, D, 0xd8d0c0, gx - W / 2, 0, gz, true);
  block(0.2, H, D, 0xd8d0c0, gx + W / 2, 0, gz, true);
  const ceiling = block(W + 0.4, 0.2, D + 0.2, 0xcfc6b5, gx, H, gz);
  const garageRoof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 1.8, 4), lam(0x6b4436));
  garageRoof.rotation.y = Math.PI / 4;
  garageRoof.scale.set(1, 1, 1.15);
  garageRoof.position.set(gx, H + 1.1, gz);
  add(garageRoof);
  // Hidden while the player walks around inside, so the camera can see them.
  const cutaway: THREE.Object3D[] = [ceiling, garageRoof];
  // Rolled-up door.
  block(W - 0.2, 0.5, 0.3, 0xbfb8aa, gx, H - 0.6, gz + D / 2 - 0.2);

  // Desk against the back wall.
  const deskZ = gz - D / 2 + 0.9;
  block(2.4, 0.06, 1.0, 0x8a6a48, gx, 0.74, deskZ, true);
  for (const [dx, dz] of [
    [-1.1, -0.42],
    [1.1, -0.42],
    [-1.1, 0.42],
    [1.1, 0.42],
  ]) {
    block(0.06, 0.74, 0.06, 0x3a3a3a, gx + dx, 0, deskZ + dz);
  }

  // Laptop with a live screen.
  const laptopPos = new THREE.Vector3(gx, 0.8, deskZ + 0.05);
  block(0.62, 0.03, 0.42, 0x9aa0a8, laptopPos.x, 0.8, laptopPos.z + 0.05);
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 320;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.position.set(laptopPos.x, 1.02, laptopPos.z - 0.16);
  screen.rotation.x = -0.18;
  group.add(screen);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.02), lam(0x9aa0a8));
  lid.position.set(laptopPos.x, 1.02, laptopPos.z - 0.175);
  lid.rotation.x = -0.18;
  group.add(lid);
  const screenGlow = new THREE.PointLight(0x9fc4ff, 0.9, 3.5, 2);
  screenGlow.position.set(laptopPos.x, 1.1, laptopPos.z + 0.2);
  if (pointLights) group.add(screenGlow);

  // Coffee mug and a tower of instant ramen.
  block(0.1, 0.12, 0.1, 0xf0f0f0, gx + 0.7, 0.77, deskZ + 0.1);
  for (let i = 0; i < 5; i++) block(0.16, 0.12, 0.16, i % 2 ? 0xd94a3a : 0xf2c14e, gx - 0.9, 0.77 + i * 0.12, deskZ - 0.15);

  // Chair.
  const chairZ = deskZ + 1.0;
  block(0.55, 0.08, 0.55, 0x2c2f36, gx, 0.48, chairZ);
  block(0.55, 0.7, 0.08, 0x2c2f36, gx, 0.56, chairZ + 0.27);
  block(0.08, 0.48, 0.08, 0x555555, gx, 0, chairZ);

  // Whiteboard on the left wall: the business plan.
  const board = makeTextPanel(['TAM = ∞', '1. Deck', '2. ???', '3. Unicorn', '', "Don't fake the numbers."], 2.4, {
    background: '#f7f7f2',
    color: '#1d3b8a',
    fontSize: 44,
  });
  board.position.set(gx - W / 2 + 0.13, 1.8, gz - 1.2);
  board.rotation.y = Math.PI / 2;
  group.add(board);

  // Poster on the right wall.
  const poster = makeTextPanel(['MOVE FAST', 'AND', 'FILE PAPERWORK'], 1.3, {
    background: '#1c1c28',
    color: '#ffcf5a',
    fontSize: 40,
  });
  poster.position.set(gx + W / 2 - 0.13, 2.0, gz - 1.6);
  poster.rotation.y = -Math.PI / 2;
  group.add(poster);

  // Mattress, a bike, and a server rack that is actually a mini fridge.
  block(1.4, 0.25, 2.2, 0xe8e2d6, gx + 2.8, 0, gz + 0.4, true);
  block(1.3, 0.12, 0.5, 0xffffff, gx + 2.8, 0.25, gz - 0.5);
  block(0.6, 1.2, 0.6, 0x30343c, gx - 3.4, 0, gz + 2.2, true);
  block(0.62, 0.05, 0.05, 0x5cff8a, gx - 3.4, 1.0, gz + 2.5);
  block(0.06, 0.8, 1.6, 0x2a7fd4, gx + 1.6, 0, gz + 3.0);

  // String lights along the ceiling.
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  for (let i = 0; i < 12; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), bulbMat);
    const t = i / 11;
    bulb.position.set(gx - W / 2 + 0.4 + t * (W - 0.8), H - 0.25 - Math.sin(t * Math.PI) * 0.25, gz - 1);
    group.add(bulb);
  }
  const warm = new THREE.PointLight(0xffd59a, 1.4, 12, 1.5);
  warm.position.set(gx, H - 0.6, gz);
  if (pointLights) group.add(warm);

  const garage: Garage = {
    group,
    colliders,
    seat: { position: new THREE.Vector3(gx, 0, chairZ - 0.05), facing: Math.PI },
    seatCamera: {
      position: new THREE.Vector3(gx + 1.35, 2.05, chairZ + 0.75),
      target: new THREE.Vector3(gx - 0.1, 0.9, laptopPos.z - 0.05),
    },
    laptop: laptopPos,
    doorway: new THREE.Vector3(gx, 0, gz + D / 2 + 2),
    setScreen(lines: string[]) {
      const ctx = screenCanvas.getContext('2d')!;
      const grad = ctx.createLinearGradient(0, 0, 0, screenCanvas.height);
      grad.addColorStop(0, '#1d2b5a');
      grad.addColorStop(1, '#0d1430');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, screenCanvas.width, screenCanvas.height);
      const text = makeTextCanvas(lines, { color: '#e8f0ff', fontSize: 34, padding: 10 });
      const scale = Math.min(1, (screenCanvas.width - 40) / text.width, (screenCanvas.height - 40) / text.height);
      const w = text.width * scale;
      const h = text.height * scale;
      ctx.drawImage(text, (screenCanvas.width - w) / 2, (screenCanvas.height - h) / 2, w, h);
      screenTex.needsUpdate = true;
    },
    update(_dt: number, elapsed: number) {
      screenGlow.intensity = 0.8 + Math.sin(elapsed * 3) * 0.08;
    },
    contains(p: THREE.Vector3) {
      return Math.abs(p.x - gx) < W / 2 && Math.abs(p.z - gz) < D / 2 + 0.5;
    },
    setCutaway(on: boolean) {
      for (const o of cutaway) o.visible = !on;
    },
  };
  garage.setScreen(['PITCH DECK v1', 'press E']);
  return garage;
}
