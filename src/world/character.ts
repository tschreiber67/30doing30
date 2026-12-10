import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Appearance } from '../core/types';

/**
 * Low-poly founders built from boxes. Every one of the 30 is generated
 * from their Appearance data (skin, hair, outfit, accessory), so no model
 * files are needed. Includes a simple procedural walk and a sitting pose.
 */
export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  /** Walk phase in radians. */
  phase: number;
  pose: 'stand' | 'sit';
}

const materialCache = new Map<string, THREE.MeshLambertMaterial>();
function mat(color: string): THREE.MeshLambertMaterial {
  let m = materialCache.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    materialCache.set(color, m);
  }
  return m;
}

function box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

const bakedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/**
 * Merge a group's direct child boxes into one mesh with per-vertex colors.
 * A founder drops from ~20 draw calls to 6 (body, head, four limbs), which
 * matters a lot when the GPU is a CPU.
 */
function bake(group: THREE.Group): void {
  const meshes = group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
  if (meshes.length === 0) return;
  const geometries = meshes.map((m) => {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    const c = (m.material as THREE.MeshLambertMaterial).color;
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(geometries);
  for (const m of meshes) {
    group.remove(m);
    m.geometry.dispose();
  }
  for (const g of geometries) g.dispose();
  const mesh = new THREE.Mesh(merged, bakedMaterial);
  mesh.castShadow = true;
  group.add(mesh);
}

/** A limb whose pivot is at the top, so rotating it swings from the joint. */
function limb(w: number, h: number, d: number, color: string, endColor?: string): THREE.Group {
  const g = new THREE.Group();
  g.add(box(w, h, d, color, 0, -h / 2, 0));
  if (endColor) g.add(box(w * 1.02, h * 0.18, d * 1.1, endColor, 0, -h + h * 0.09, 0.02));
  return g;
}

export function createCharacter(look: Appearance): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(look.height);

  const shirt = look.accessory === 'hoodie' ? shade(look.shirt, -0.1) : look.shirt;

  // Legs, pivot at the hips (y = 0.95).
  const leftLeg = limb(0.22, 0.92, 0.26, look.pants, '#262626');
  const rightLeg = limb(0.22, 0.92, 0.26, look.pants, '#262626');
  leftLeg.position.set(-0.13, 0.95, 0);
  rightLeg.position.set(0.13, 0.95, 0);
  body.add(leftLeg, rightLeg);

  // Torso.
  const torso = box(0.56, 0.68, 0.32, shirt, 0, 1.3, 0);
  body.add(torso);
  if (look.accessory === 'vest') {
    body.add(box(0.6, 0.56, 0.36, '#1f2a36', 0, 1.33, 0));
  }
  if (look.accessory === 'hoodie') {
    body.add(box(0.4, 0.22, 0.14, shade(shirt, -0.15), 0, 1.6, -0.2));
  }
  if (look.accessory === 'turtleneck') {
    body.add(box(0.24, 0.12, 0.24, shirt, 0, 1.69, 0));
  }

  // Arms, pivot at the shoulders.
  const leftArm = limb(0.16, 0.66, 0.2, shirt, look.skin);
  const rightArm = limb(0.16, 0.66, 0.2, shirt, look.skin);
  leftArm.position.set(-0.37, 1.6, 0);
  rightArm.position.set(0.37, 1.6, 0);
  body.add(leftArm, rightArm);

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  head.add(box(0.36, 0.38, 0.36, look.skin, 0, 0.19, 0));
  // Eyes face +Z (forward).
  head.add(box(0.06, 0.05, 0.02, '#1b1b1b', -0.08, 0.22, 0.185));
  head.add(box(0.06, 0.05, 0.02, '#1b1b1b', 0.08, 0.22, 0.185));
  addHair(head, look);
  addHeadAccessory(head, look);
  body.add(head);

  for (const g of [body, head, leftArm, rightArm, leftLeg, rightLeg]) bake(g);
  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, phase: 0, pose: 'stand' };
}

function addHair(head: THREE.Group, look: Appearance): void {
  const c = look.hair;
  switch (look.hairStyle) {
    case 'bald':
      return;
    case 'short':
      head.add(box(0.38, 0.1, 0.38, c, 0, 0.41, 0));
      head.add(box(0.38, 0.14, 0.06, c, 0, 0.33, -0.17));
      return;
    case 'curly':
      head.add(box(0.44, 0.16, 0.44, c, 0, 0.43, 0));
      head.add(box(0.44, 0.2, 0.1, c, 0, 0.3, -0.18));
      return;
    case 'long':
      head.add(box(0.4, 0.1, 0.4, c, 0, 0.41, 0));
      head.add(box(0.4, 0.5, 0.08, c, 0, 0.14, -0.2));
      head.add(box(0.06, 0.4, 0.3, c, -0.2, 0.18, -0.04));
      head.add(box(0.06, 0.4, 0.3, c, 0.2, 0.18, -0.04));
      return;
    case 'bun':
      head.add(box(0.38, 0.1, 0.38, c, 0, 0.41, 0));
      head.add(box(0.18, 0.16, 0.18, c, 0, 0.52, -0.08));
      return;
    case 'ponytail':
      head.add(box(0.38, 0.1, 0.38, c, 0, 0.41, 0));
      head.add(box(0.12, 0.36, 0.12, c, 0, 0.18, -0.24));
      return;
    case 'mohawk':
      head.add(box(0.1, 0.18, 0.4, c, 0, 0.47, 0));
      return;
  }
}

function addHeadAccessory(head: THREE.Group, look: Appearance): void {
  switch (look.accessory) {
    case 'glasses':
      head.add(box(0.12, 0.08, 0.02, '#111111', -0.08, 0.22, 0.195));
      head.add(box(0.12, 0.08, 0.02, '#111111', 0.08, 0.22, 0.195));
      head.add(box(0.06, 0.02, 0.02, '#111111', 0, 0.23, 0.195));
      return;
    case 'beanie':
      head.add(box(0.4, 0.18, 0.4, shade(look.shirt, 0.15), 0, 0.44, 0));
      return;
    case 'cap':
      head.add(box(0.39, 0.12, 0.39, shade(look.shirt, -0.2), 0, 0.44, 0));
      head.add(box(0.36, 0.03, 0.2, shade(look.shirt, -0.2), 0, 0.39, 0.26));
      return;
    case 'headphones':
      head.add(box(0.42, 0.05, 0.08, '#222222', 0, 0.45, 0));
      head.add(box(0.06, 0.14, 0.14, '#222222', -0.21, 0.24, 0));
      head.add(box(0.06, 0.14, 0.14, '#222222', 0.21, 0.24, 0));
      return;
    default:
      return;
  }
}

export function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amount)));
  return `#${c.getHexString()}`;
}

/** Advance the walk cycle. speed is in m/s; 0 returns to idle. */
export function animateCharacter(rig: CharacterRig, speed: number, dt: number): void {
  if (rig.pose === 'sit') {
    rig.leftLeg.rotation.x = -Math.PI / 2;
    rig.rightLeg.rotation.x = -Math.PI / 2;
    // Hands on the keyboard, with a little typing jitter.
    rig.phase += dt * 14;
    rig.leftArm.rotation.x = -1.1 + Math.sin(rig.phase) * 0.05;
    rig.rightArm.rotation.x = -1.1 + Math.sin(rig.phase + 1.7) * 0.05;
    rig.body.position.y = -0.45;
    rig.body.position.z = 0;
    return;
  }
  rig.body.position.y = 0;
  const moving = speed > 0.1;
  if (moving) {
    rig.phase += dt * (4 + speed * 1.2);
  } else {
    rig.phase *= 0.85;
  }
  const swing = moving ? Math.min(0.9, 0.35 + speed * 0.08) : 0;
  const s = Math.sin(rig.phase) * swing;
  rig.leftLeg.rotation.x = s;
  rig.rightLeg.rotation.x = -s;
  rig.leftArm.rotation.x = -s * 0.8;
  rig.rightArm.rotation.x = s * 0.8;
  rig.body.position.y = moving ? Math.abs(Math.cos(rig.phase)) * 0.05 : 0;
}

export function setPose(rig: CharacterRig, pose: CharacterRig['pose']): void {
  rig.pose = pose;
  if (pose === 'stand') {
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.body.position.y = 0;
  }
}
