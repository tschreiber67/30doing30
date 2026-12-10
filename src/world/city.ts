import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { QualityProfile } from './renderer';
import { makeLabelSprite } from './labels';

/**
 * Dream Valley, generated from a seed. A lookalike of a certain bay-side
 * tech region, built entirely from boxes so it renders on a CPU:
 *
 *   west: hills and the freeway (The 404)
 *   Sand Hill Row (VC offices among trees)   | Downtown Dream City (towers)
 *   Dream Valley University (campus)         | Main Street (Accelerant, coffee, courthouse)
 *   park                                     | The Garage District (where founders live)
 *   east: the bay, the Golden Hour Bridge, and the East Shore
 *
 * Units are meters. +X is east, +Z is south.
 */

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Top of the obstacle; the camera may pass over anything lower. */
  maxY?: number;
}

export type LandmarkId =
  | 'home'
  | 'accelerant'
  | 'coffee'
  | 'courthouse'
  | 'unicornTower'
  | 'sandHill'
  | 'campus'
  | 'bridge';

export interface Landmark {
  id: LandmarkId;
  name: string;
  subtitle: string;
  /** Ground-level point the player walks up to. */
  entrance: THREE.Vector3;
  /** Point the camera looks at during the flyover. */
  focus: THREE.Vector3;
  /** Height of the landmark's top, for labels. */
  height: number;
}

export interface City {
  group: THREE.Group;
  colliders: Collider[];
  landmarks: Record<LandmarkId, Landmark>;
  /** Interior anchor points inside the player's garage. */
  garage: { origin: THREE.Vector3; facing: number };
  bounds: Collider;
  update(dt: number): void;
}

export const GRID_X = [-240, -160, -80, 0, 80, 160] as const;
export const GRID_Z = [-240, -160, -80, 0, 80, 160, 240] as const;
export const ROAD_WIDTH = 10;
export const SHORE_X = 188;
export const FAR_SHORE_X = 430;
export const HOME_LOT = new THREE.Vector3(-40, 0, 120);

type DistrictKind = 'downtown' | 'sandHill' | 'main' | 'campus' | 'suburb' | 'park';

function districtFor(cx: number, cz: number): DistrictKind {
  // cx/cz are block-center coordinates.
  if (cx > 0 && cz < -80) return 'downtown';
  if (cx < -80 && cz < 0) return 'sandHill';
  if (cx < -80 && cz < 160) return 'campus';
  if (cx < -80) return 'park';
  if (cz < 80) return 'main';
  return 'suburb';
}

const PALETTE = {
  grass: 0x6f9e52,
  sand: 0xd9c89a,
  water: 0x3b7fb4,
  road: 0x3a3d44,
  roadLine: 0xe8d36a,
  sidewalk: 0xb9b4a8,
  tower: [0x8fa7c4, 0x6f89a8, 0xa9bdd3, 0x5d708a, 0xc3ced9, 0x7b93ad],
  shop: [0xe3b58a, 0xd98f6b, 0xc7cfa2, 0xe8dcc2, 0x9fb7a5, 0xd6a5a5, 0xb8a3c9],
  office: [0xcfe0e8, 0xa8c4cf, 0xe6eef0, 0x9db8b0],
  brick: [0xa4553b, 0x9a4b34, 0xb2654a],
  house: [0xf0e4cf, 0xd8e3e8, 0xe9d2c0, 0xc9d8c2, 0xf2d7a0, 0xd5c8e0, 0xe6c3b0],
  roof: [0x7a4a3a, 0x5b5f66, 0x8a5c3c, 0x4d5a6a],
  trunk: 0x6b4a2f,
  leaves: [0x3f7a3a, 0x4f8c3f, 0x2f6a35, 0x5d9445],
};

class BoxBatch {
  readonly matrices: THREE.Matrix4[] = [];
  readonly colors: THREE.Color[] = [];
  add(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rotY = 0): void {
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
      new THREE.Vector3(sx, sy, sz),
    );
    this.matrices.push(m);
    this.colors.push(new THREE.Color(color));
  }
  build(geometry: THREE.BufferGeometry, material: THREE.Material, shadows: boolean): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, this.matrices.length));
    this.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    this.colors.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.count = this.matrices.length;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }
}

export function createCity(seed: string, quality: QualityProfile): City {
  const rng = new Rng(`city:${seed}`);
  const group = new THREE.Group();
  group.name = 'city';
  const colliders: Collider[] = [];
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0); // origin at the base
  const lambert = new THREE.MeshLambertMaterial({ color: 0xffffff });

  const buildings = new BoxBatch();
  const flat = new BoxBatch(); // roads, sidewalks, lawns
  const roofs = new BoxBatch();
  const trunks = new BoxBatch();
  const leaves = new BoxBatch();

  const solid = (x: number, z: number, w: number, d: number, h: number, color: number) => {
    buildings.add(x, 0, z, w, h, d, color);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h });
  };
  const tree = (x: number, z: number, scale = 1) => {
    trunks.add(x, 0, z, 0.5 * scale, 2.2 * scale, 0.5 * scale, PALETTE.trunk);
    leaves.add(x, 2 * scale, z, 2.6 * scale, 4 * scale, 2.6 * scale, rng.pick(PALETTE.leaves), Math.PI / 4);
  };

  // ---------------------------------------------------------------- ground
  const land = new THREE.Mesh(
    new THREE.PlaneGeometry(SHORE_X + 360, 760),
    new THREE.MeshLambertMaterial({ color: PALETTE.grass }),
  );
  land.rotation.x = -Math.PI / 2;
  land.position.set((SHORE_X - 360) / 2, 0, 0);
  land.receiveShadow = quality.shadows;
  group.add(land);

  const beach = new THREE.Mesh(new THREE.PlaneGeometry(10, 760), new THREE.MeshLambertMaterial({ color: PALETTE.sand }));
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(SHORE_X - 3, 0.01, 0);
  group.add(beach);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(FAR_SHORE_X - SHORE_X + 400, 1400),
    new THREE.MeshLambertMaterial({ color: PALETTE.water }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set((SHORE_X + FAR_SHORE_X) / 2 + 200, -0.3, 0);
  group.add(water);

  const eastShore = new THREE.Mesh(new THREE.PlaneGeometry(160, 760), new THREE.MeshLambertMaterial({ color: 0x7ea35c }));
  eastShore.rotation.x = -Math.PI / 2;
  eastShore.position.set(FAR_SHORE_X + 80, 0.02, 0);
  group.add(eastShore);

  // ---------------------------------------------------------------- roads
  const zMin = GRID_Z[0] - 40;
  const zMax = GRID_Z[GRID_Z.length - 1] + 40;
  const xMin = GRID_X[0] - 40;
  const xMax = SHORE_X - 8;
  for (const x of GRID_X) {
    flat.add(x, 0.02, (zMin + zMax) / 2, ROAD_WIDTH, 0.02, zMax - zMin, PALETTE.road);
    for (let z = zMin; z < zMax; z += 8) flat.add(x, 0.05, z, 0.3, 0.01, 3, PALETTE.roadLine);
  }
  for (const z of GRID_Z) {
    const width = z === 0 ? ROAD_WIDTH + 4 : ROAD_WIDTH;
    flat.add((xMin + xMax) / 2, 0.025, z, xMax - xMin, 0.02, width, PALETTE.road);
    for (let x = xMin; x < xMax; x += 8) flat.add(x, 0.055, z, 3, 0.01, 0.3, PALETTE.roadLine);
  }
  // The 404: a wide freeway on the west edge.
  flat.add(-290, 0.03, 0, 22, 0.02, 760, 0x2f3238);
  for (let z = -380; z < 380; z += 10) {
    flat.add(-294, 0.06, z, 0.35, 0.01, 4, 0xf2f2f2);
    flat.add(-286, 0.06, z, 0.35, 0.01, 4, 0xf2f2f2);
  }
  flat.add(-265, 0.025, 0, 40, 0.02, ROAD_WIDTH, PALETTE.road); // on-ramp to Main Street

  // ---------------------------------------------------------------- blocks
  for (let ix = 0; ix < GRID_X.length - 1; ix++) {
    for (let iz = 0; iz < GRID_Z.length - 1; iz++) {
      const x0 = GRID_X[ix] + ROAD_WIDTH / 2 + 2;
      const x1 = GRID_X[ix + 1] - ROAD_WIDTH / 2 - 2;
      const z0 = GRID_Z[iz] + ROAD_WIDTH / 2 + 2;
      const z1 = GRID_Z[iz + 1] - ROAD_WIDTH / 2 - 2;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const w = x1 - x0;
      const d = z1 - z0;
      flat.add(cx, 0.03, cz, w + 4, 0.06, d + 4, PALETTE.sidewalk);
      const kind = districtFor(cx, cz);
      const reserved = reservedBlock(cx, cz);
      if (reserved) {
        flat.add(cx, 0.07, cz, w, 0.04, d, PALETTE.grass);
        continue;
      }
      switch (kind) {
        case 'downtown':
          fillGrid(2, 2, (lx, lz, lw, ld) => {
            const h = rng.range(28, 95);
            solid(lx, lz, lw * rng.range(0.7, 0.92), ld * rng.range(0.7, 0.92), h, rng.pick(PALETTE.tower));
          });
          break;
        case 'main':
          flat.add(cx, 0.07, cz, w, 0.04, d, 0xcfc8b8);
          fillGrid(3, 3, (lx, lz, lw, ld, gx, gz) => {
            if (gx === 1 && gz === 1) {
              tree(lx, lz, 1.2);
              return;
            }
            solid(lx, lz, lw * 0.85, ld * 0.85, rng.range(6, 18), rng.pick(PALETTE.shop));
          });
          break;
        case 'sandHill':
          flat.add(cx, 0.07, cz, w, 0.04, d, 0x7fae5e);
          solid(cx - w * 0.2, cz - d * 0.15, w * 0.45, d * 0.35, rng.range(8, 14), rng.pick(PALETTE.office));
          solid(cx + w * 0.22, cz + d * 0.2, w * 0.38, d * 0.3, rng.range(6, 11), rng.pick(PALETTE.office));
          for (let t = 0; t < 14 * quality.treeDensity; t++) {
            tree(rng.range(x0 + 2, x1 - 2), rng.range(z0 + 2, z1 - 2), rng.range(0.9, 1.6));
          }
          break;
        case 'campus': {
          flat.add(cx, 0.07, cz, w, 0.04, d, 0x7fb062);
          const brick = rng.pick(PALETTE.brick);
          solid(cx, z0 + 6, w * 0.8, 10, 12, brick);
          solid(x0 + 6, cz + 4, 10, d * 0.55, 10, brick);
          solid(x1 - 6, cz + 4, 10, d * 0.55, 10, rng.pick(PALETTE.brick));
          for (let t = 0; t < 6 * quality.treeDensity; t++) tree(rng.range(cx - 15, cx + 15), rng.range(cz, z1 - 4), 1.1);
          break;
        }
        case 'suburb':
          flat.add(cx, 0.07, cz, w, 0.04, d, 0x79a95a);
          fillGrid(3, 3, (lx, lz, lw, ld, gx, gz) => {
            if (Math.abs(lx - HOME_LOT.x) < 12 && Math.abs(lz - HOME_LOT.z) < 12) return; // the player's lot
            if (gx === 1 && gz === 1) {
              tree(lx, lz, 1.3);
              return;
            }
            const hw = lw * 0.55;
            const hd = ld * 0.5;
            solid(lx, lz, hw, hd, 4.5, rng.pick(PALETTE.house));
            roofs.add(lx, 4.5, lz, hw * 0.78, 2.6, hd * 0.78, rng.pick(PALETTE.roof), Math.PI / 4);
            if (rng.chance(0.6 * quality.treeDensity)) tree(lx + hw * 0.6, lz + hd * 0.7, 0.9);
          });
          break;
        case 'park':
          flat.add(cx, 0.07, cz, w, 0.04, d, 0x6aa84f);
          for (let t = 0; t < 22 * quality.treeDensity; t++) tree(rng.range(x0, x1), rng.range(z0, z1), rng.range(0.8, 1.5));
          break;
      }

      function fillGrid(
        nx: number,
        nz: number,
        fn: (lx: number, lz: number, lw: number, ld: number, gx: number, gz: number) => void,
      ) {
        const lw = w / nx;
        const ld = d / nz;
        for (let gx = 0; gx < nx; gx++) {
          for (let gz = 0; gz < nz; gz++) fn(x0 + lw * (gx + 0.5), z0 + ld * (gz + 0.5), lw, ld, gx, gz);
        }
      }
    }
  }

  // Hills to the west hide the edge of the world.
  const hillMat = new THREE.MeshLambertMaterial({ color: 0x5f8a45, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const r = rng.range(40, 90);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, rng.range(30, 70), 7), hillMat);
    hill.position.set(rng.range(-420, -340), 0, -380 + i * 45 + rng.range(-10, 10));
    group.add(hill);
  }
  for (let i = 0; i < 10; i++) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rng.range(40, 70), rng.range(20, 45), 6), hillMat);
    hill.position.set(rng.range(FAR_SHORE_X + 40, FAR_SHORE_X + 150), 0, -360 + i * 80);
    group.add(hill);
  }
  // Trees along the waterfront and freeway.
  for (let z = -330; z < 330; z += 18 / quality.treeDensity) {
    tree(SHORE_X - 14, z + rng.range(-4, 4), rng.range(0.8, 1.2));
    tree(-270, z + rng.range(-4, 4), rng.range(0.9, 1.4));
  }

  // ---------------------------------------------------------------- landmarks
  const landmarks = buildLandmarks(group, solid, flat, roofs, tree, quality);

  // ---------------------------------------------------------------- batches
  const leafGeo = new THREE.ConeGeometry(0.5, 1, 6);
  leafGeo.translate(0, 0.5, 0);
  const roofGeo = new THREE.ConeGeometry(0.72, 1, 4);
  roofGeo.translate(0, 0.5, 0);
  group.add(buildings.build(boxGeo, lambert, quality.shadows));
  const flatMesh = flat.build(boxGeo, lambert, false);
  flatMesh.receiveShadow = quality.shadows;
  group.add(flatMesh);
  group.add(roofs.build(roofGeo, lambert, quality.shadows));
  group.add(trunks.build(boxGeo, lambert, false));
  group.add(leaves.build(leafGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), quality.shadows));

  // ---------------------------------------------------------------- traffic
  const traffic = createTraffic(rng, quality.carCount);
  group.add(traffic.mesh);

  // Bay edge is a wall; so are the hills.
  const bounds: Collider = { minX: -300, maxX: SHORE_X - 6, minZ: -330, maxZ: 330 };

  return {
    group,
    colliders,
    landmarks,
    garage: { origin: HOME_LOT.clone(), facing: 0 },
    bounds,
    update: (dt) => traffic.update(dt),
  };
}

/** Blocks occupied by hand-built landmarks. */
function reservedBlock(cx: number, cz: number): boolean {
  const spots: [number, number][] = [
    [40, -40], // The Accelerant
    [-40, -40], // Burn Rate Coffee
    [120, 40], // Courthouse
    [120, -200], // Unicorn Tower
    [-160, 80], // Campus quad
  ];
  return spots.some(([x, z]) => Math.abs(cx - x) < 20 && Math.abs(cz - z) < 20);
}

function buildLandmarks(
  group: THREE.Group,
  solid: (x: number, z: number, w: number, d: number, h: number, color: number) => void,
  flat: BoxBatch,
  roofs: BoxBatch,
  tree: (x: number, z: number, scale?: number) => void,
  quality: QualityProfile,
): Record<LandmarkId, Landmark> {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const sign = (text: string, x: number, y: number, z: number, h = 4, color?: string) => {
    const s = makeLabelSprite(text, h, color ? { color } : {});
    s.position.set(x, y, z);
    group.add(s);
  };

  // The Accelerant: wide, orange, three stories, a demo-day banner.
  solid(40, -48, 50, 30, 14, 0xe9894a);
  solid(40, -48, 52, 1, 15, 0x2a2a2a);
  sign('THE ACCELERANT\nDemo Day every quarter', 40, 22, -40, 6, '#ffb36b');

  // Burn Rate Coffee: a small cafe with a patio.
  solid(-40, -50, 26, 18, 6, 0x6b4a3a);
  roofs.add(-40, 6, -50, 20, 2, 14, 0xd65a4a, Math.PI / 4);
  for (let i = 0; i < 4; i++) flat.add(-50 + i * 7, 0.4, -34, 2, 0.8, 2, 0x8b6b4a);
  sign('BURN RATE COFFEE\n$14 oat lattes', -40, 13, -40, 4, '#ffd9a8');

  // Courthouse: columns and steps. Foreshadowing is free.
  solid(120, 48, 44, 26, 13, 0xe6e1d3);
  roofs.add(120, 13, 48, 36, 5, 22, 0xd6d0c0, Math.PI / 4);
  for (let i = 0; i < 8; i++) solid(102 + i * 5.2, 31, 1.6, 1.6, 11, 0xf2efe6);
  for (let s = 0; s < 4; s++) flat.add(120, s * 0.35, 26 - s * 1.2, 44, 0.35, 3, 0xd9d4c6);
  sign('DREAM VALLEY COURTHOUSE\nwhere some stories end', 120, 26, 40, 5, '#f4f0e0');

  // Unicorn Tower: the tallest thing in town, with a spire.
  solid(120, -200, 34, 34, 140, 0x9c7bd6);
  solid(120, -200, 24, 24, 160, 0xb79cf0);
  solid(120, -200, 2, 2, 185, 0xf0e6ff);
  sign('UNICORN TOWER', 120, 192, -200, 10, '#e7d9ff');

  // Sand Hill Row signage and the oldest firm's HQ.
  sign('SAND HILL ROW', -160, 22, -160, 6, '#d6f5d0');
  sign('Redwood & Pine Ventures', -183, 17, -183, 3.5);

  // Campus: quad lawn and a clock tower.
  flat.add(-160, 0.08, 85, 50, 0.04, 50, 0x86bd68);
  solid(-160, 62, 8, 8, 32, 0xa4553b);
  roofs.add(-160, 32, 62, 7, 6, 7, 0x4d5a6a, Math.PI / 4);
  solid(-185, 95, 10, 30, 11, 0x9a4b34);
  solid(-135, 95, 10, 30, 11, 0xb2654a);
  for (let i = 0; i < 6 * quality.treeDensity; i++) tree(-175 + i * 6, 110, 1.1);
  sign('DREAM VALLEY UNIVERSITY\nest. drop-outs welcome', -160, 42, 62, 5, '#ffe2c9');

  // Golden Hour Bridge across the bay.
  const bridgeZ = -200;
  const bridgeMat = new THREE.MeshLambertMaterial({ color: 0xd2532f });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(FAR_SHORE_X - SHORE_X + 40, 1.5, 14), bridgeMat);
  deck.position.set((SHORE_X + FAR_SHORE_X) / 2, 12, bridgeZ);
  group.add(deck);
  const towers: number[] = [SHORE_X + 70, FAR_SHORE_X - 70];
  for (const tx of towers) {
    for (const dz of [-6, 6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 70, 3), bridgeMat);
      leg.position.set(tx, 35, bridgeZ + dz);
      group.add(leg);
    }
    for (const y of [30, 50, 68]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 14), bridgeMat);
      bar.position.set(tx, y, bridgeZ);
      group.add(bar);
    }
  }
  const cablePoints: THREE.Vector3[] = [];
  for (const dz of [-6, 6]) {
    const pts: THREE.Vector3[] = [];
    const span = [SHORE_X - 10, towers[0], (towers[0] + towers[1]) / 2, towers[1], FAR_SHORE_X + 10];
    const heights = [13, 70, 16, 70, 13];
    const curve = new THREE.CatmullRomCurve3(span.map((x, i) => v(x, heights[i], bridgeZ + dz)));
    pts.push(...curve.getPoints(48));
    for (let i = 0; i < pts.length - 1; i++) cablePoints.push(pts[i], pts[i + 1]);
  }
  const cables = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(cablePoints),
    new THREE.LineBasicMaterial({ color: 0xa83c22 }),
  );
  group.add(cables);
  sign('GOLDEN HOUR BRIDGE', (SHORE_X + FAR_SHORE_X) / 2, 80, bridgeZ, 7, '#ffd0b5');

  // The player's garage is built in garage.ts; reserve its footprint here.
  return {
    home: {
      id: 'home',
      name: 'Your Garage',
      subtitle: 'Where every legend supposedly starts',
      entrance: v(HOME_LOT.x, 0, HOME_LOT.z + 7),
      focus: v(HOME_LOT.x, 3, HOME_LOT.z),
      height: 6,
    },
    accelerant: {
      id: 'accelerant',
      name: 'The Accelerant',
      subtitle: 'Three months, one demo day, and a hoodie',
      entrance: v(40, 0, -30),
      focus: v(40, 8, -48),
      height: 15,
    },
    coffee: {
      id: 'coffee',
      name: 'Burn Rate Coffee',
      subtitle: 'Where pre-seed rounds are whispered',
      entrance: v(-40, 0, -36),
      focus: v(-40, 4, -50),
      height: 8,
    },
    courthouse: {
      id: 'courthouse',
      name: 'Dream Valley Courthouse',
      subtitle: 'Where some of the class ends up',
      entrance: v(120, 0, 22),
      focus: v(120, 8, 48),
      height: 18,
    },
    unicornTower: {
      id: 'unicornTower',
      name: 'Unicorn Tower',
      subtitle: 'Billion-dollar views, billion-dollar rent',
      entrance: v(120, 0, -180),
      focus: v(120, 90, -200),
      height: 185,
    },
    sandHill: {
      id: 'sandHill',
      name: 'Sand Hill Row',
      subtitle: 'Where money goes looking for founders',
      entrance: v(-160, 0, -125),
      focus: v(-170, 8, -170),
      height: 14,
    },
    campus: {
      id: 'campus',
      name: 'Dream Valley University',
      subtitle: 'Most famous for the people who left',
      entrance: v(-160, 0, 112),
      focus: v(-160, 16, 62),
      height: 38,
    },
    bridge: {
      id: 'bridge',
      name: 'Golden Hour Bridge',
      subtitle: 'The gateway to Dream Valley',
      entrance: v(SHORE_X - 8, 0, -200),
      focus: v((SHORE_X + FAR_SHORE_X) / 2, 30, -200),
      height: 70,
    },
  };
}

interface Car {
  axis: 'x' | 'z';
  line: number;
  lane: number;
  pos: number;
  speed: number;
  min: number;
  max: number;
}

function createTraffic(rng: Rng, count: number) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, count));
  mesh.count = count;
  const carColors = [0xd94a4a, 0xf2f2f2, 0x2e2e33, 0x3d6fd9, 0xe8c547, 0x7a7f88, 0x2f9e6a];
  const cars: Car[] = [];
  for (let i = 0; i < count; i++) {
    const axis = rng.chance(0.5) ? 'x' : 'z';
    const dir = rng.chance(0.5) ? 1 : -1;
    const line = axis === 'z' ? rng.pick(GRID_X) : rng.pick(GRID_Z);
    const min = axis === 'z' ? GRID_Z[0] - 40 : GRID_X[0] - 40;
    const max = axis === 'z' ? GRID_Z[GRID_Z.length - 1] + 40 : SHORE_X - 10;
    cars.push({ axis, line, lane: dir * 2.4, pos: rng.range(min, max), speed: dir * rng.range(8, 16), min, max });
    mesh.setColorAt(i, new THREE.Color(rng.pick(carColors)));
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1.9, 1.4, 4.2);
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const update = (dt: number) => {
    cars.forEach((car, i) => {
      car.pos += car.speed * dt;
      if (car.pos > car.max) car.pos = car.min;
      if (car.pos < car.min) car.pos = car.max;
      if (car.axis === 'z') {
        p.set(car.line + car.lane, 0.1, car.pos);
        q.setFromAxisAngle(up, car.speed > 0 ? 0 : Math.PI);
      } else {
        p.set(car.pos, 0.1, car.line + car.lane);
        q.setFromAxisAngle(up, car.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return { mesh, update };
}

/**
 * Fraction (0..1) of the segment from -> to that is clear of colliders,
 * used to pull the follow camera in front of walls. Slab test in XZ;
 * obstacles lower than both endpoints are ignored.
 */
export function clearFraction(from: THREE.Vector3, to: THREE.Vector3, colliders: readonly Collider[], padding = 0.25): number {
  let best = 1;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  for (const c of colliders) {
    if (c.maxY !== undefined && from.y >= c.maxY && to.y >= c.maxY) continue;
    const minX = c.minX - padding;
    const maxX = c.maxX + padding;
    const minZ = c.minZ - padding;
    const maxZ = c.maxZ + padding;
    if (from.x > minX && from.x < maxX && from.z > minZ && from.z < maxZ) continue; // starting inside: ignore
    let t0 = 0;
    let t1 = 1;
    for (const [p, d, lo, hi] of [
      [from.x, dx, minX, maxX],
      [from.z, dz, minZ, maxZ],
    ] as const) {
      if (Math.abs(d) < 1e-9) {
        if (p < lo || p > hi) {
          t0 = 2;
          break;
        }
        continue;
      }
      let a = (lo - p) / d;
      let b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 < best) best = t0;
  }
  return best;
}

/** Push a circle at (x, z) with radius r out of every collider. */
export function resolveCollisions(pos: THREE.Vector3, radius: number, colliders: readonly Collider[], bounds: Collider): void {
  for (const c of colliders) {
    const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    const dist2 = dx * dx + dz * dz;
    if (dist2 < radius * radius) {
      if (dist2 > 1e-8) {
        const dist = Math.sqrt(dist2);
        pos.x = nx + (dx / dist) * radius;
        pos.z = nz + (dz / dist) * radius;
      } else {
        // Center is inside the box: push out along the shallowest axis.
        const left = pos.x - c.minX;
        const right = c.maxX - pos.x;
        const top = pos.z - c.minZ;
        const bottom = c.maxZ - pos.z;
        const min = Math.min(left, right, top, bottom);
        if (min === left) pos.x = c.minX - radius;
        else if (min === right) pos.x = c.maxX + radius;
        else if (min === top) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  }
  pos.x = Math.max(bounds.minX, Math.min(bounds.maxX, pos.x));
  pos.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, pos.z));
}
