import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { clearFraction, resolveCollisions, type Collider } from '../../src/world/city';
import { dampAngle } from '../../src/world/player';

// The 3D layer is mostly verified in the browser (tests/e2e). The pure
// pieces, collision and angle math, are tested here without WebGL.

const bounds: Collider = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const box: Collider = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };

describe('collision', () => {
  it('leaves a point outside every box alone', () => {
    const p = new THREE.Vector3(-5, 0, -5);
    resolveCollisions(p, 0.5, [box], bounds);
    expect(p.x).toBe(-5);
    expect(p.z).toBe(-5);
  });

  it('pushes a circle overlapping an edge back out', () => {
    const p = new THREE.Vector3(-0.2, 0, 5);
    resolveCollisions(p, 0.5, [box], bounds);
    expect(p.x).toBeCloseTo(-0.5);
    expect(p.z).toBe(5);
  });

  it('ejects a point that ended up inside along the shallowest axis', () => {
    const p = new THREE.Vector3(9.5, 0, 5);
    resolveCollisions(p, 0.5, [box], bounds);
    expect(p.x).toBeCloseTo(10.5);
  });

  it('clamps to the world bounds', () => {
    const p = new THREE.Vector3(500, 0, -500);
    resolveCollisions(p, 0.5, [], bounds);
    expect(p.x).toBe(100);
    expect(p.z).toBe(-100);
  });
});

describe('camera clearance', () => {
  const wall: Collider = { minX: 4, maxX: 5, minZ: -10, maxZ: 10, maxY: 3 };

  it('is fully clear when nothing is in the way', () => {
    expect(clearFraction(new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(-6, 3, 0), [wall])).toBe(1);
  });

  it('stops at the near face of a wall', () => {
    const t = clearFraction(new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(10, 2, 0), [wall], 0);
    expect(t).toBeCloseTo(0.4);
  });

  it('ignores obstacles the camera passes over', () => {
    expect(clearFraction(new THREE.Vector3(0, 4, 0), new THREE.Vector3(10, 6, 0), [wall])).toBe(1);
  });
});

describe('dampAngle', () => {
  it('takes the short way around the circle', () => {
    const next = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.016);
    expect(next).toBeGreaterThan(Math.PI - 0.1);
  });

  it('converges on the target', () => {
    let a = 0;
    for (let i = 0; i < 200; i++) a = dampAngle(a, 1.2, 10, 0.016);
    expect(a).toBeCloseTo(1.2, 3);
  });
});
