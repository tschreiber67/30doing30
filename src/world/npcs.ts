import * as THREE from 'three';
import type { CompanyState, FounderProfile } from '../core/types';
import { Rng } from '../core/rng';
import { type City, GRID_X, GRID_Z, type LandmarkId } from './city';
import { type CharacterRig, animateCharacter, createCharacter } from './character';
import { makeLabelSprite } from './labels';
import { dampAngle } from './player';

/**
 * The other 29 founders, walking Dream Valley. Where they go depends on
 * how their company is doing in the simulation: funded founders haunt
 * Sand Hill Row and Unicorn Tower, the broke ones nurse lattes at Burn
 * Rate Coffee, and the indicted ones wait on the courthouse steps.
 */
interface Npc {
  founder: FounderProfile;
  rig: CharacterRig;
  label: THREE.Sprite;
  position: THREE.Vector3;
  heading: number;
  path: THREE.Vector3[];
  idle: number;
  speed: number;
  rng: Rng;
}

const SIDEWALK = 6;

export class NpcManager {
  readonly group = new THREE.Group();
  private npcs: Npc[] = [];

  constructor(
    founders: readonly FounderProfile[],
    private readonly city: City,
    seed: string,
  ) {
    this.group.name = 'npcs';
    const rng = new Rng(`npcs:${seed}`);
    const spots = Object.values(city.landmarks).filter((l) => l.id !== 'bridge');
    for (const founder of founders) {
      const rig = createCharacter(founder.appearance);
      const label = makeLabelSprite(`${founder.name}\n${founder.startupName}`, 0.9, { fontSize: 34 });
      label.position.y = 2.5;
      rig.root.add(label);
      const start = rng.pick(spots).entrance.clone();
      start.x += rng.range(-4, 4);
      start.z += rng.range(-4, 4);
      const npc: Npc = {
        founder,
        rig,
        label,
        position: start,
        heading: rng.range(0, Math.PI * 2),
        path: [],
        idle: rng.range(0, 6),
        speed: rng.range(1.6, 2.6),
        rng: rng.fork(founder.id),
      };
      this.npcs.push(npc);
      this.group.add(rig.root);
    }
  }

  /** Choose where a founder wants to be, based on their company's fate. */
  private destinationFor(company: CompanyState | undefined, rng: Rng): LandmarkId {
    if (!company) return 'coffee';
    switch (company.stage) {
      case 'indicted':
        return 'courthouse';
      case 'dead':
        return rng.pick(['coffee', 'coffee', 'campus'] as const);
      case 'idea':
      case 'preSeed':
        return rng.pick(['coffee', 'accelerant', 'campus', 'home', 'sandHill'] as const);
      case 'seed':
      case 'seriesA':
        return rng.pick(['sandHill', 'accelerant', 'coffee', 'unicornTower'] as const);
      default:
        return rng.pick(['unicornTower', 'sandHill', 'courthouse'] as const);
    }
  }

  private planPath(npc: Npc, to: THREE.Vector3): THREE.Vector3[] {
    // Walk the sidewalks: to the nearest north-south street, along it, then along an east-west street.
    const from = npc.position;
    const nearest = (values: readonly number[], v: number) => values.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    const sx = nearest(GRID_X, from.x) + SIDEWALK * Math.sign(from.x - nearest(GRID_X, from.x) || 1);
    const tz = nearest(GRID_Z, to.z) + SIDEWALK * Math.sign(to.z - nearest(GRID_Z, to.z) || 1);
    return [
      new THREE.Vector3(sx, 0, from.z),
      new THREE.Vector3(sx, 0, tz),
      new THREE.Vector3(to.x, 0, tz),
      to.clone(),
    ];
  }

  update(dt: number, companies: ReadonlyMap<string, CompanyState>, playerPos: THREE.Vector3): void {
    for (const npc of this.npcs) {
      const company = companies.get(npc.founder.id);
      let moving = false;
      if (npc.path.length === 0) {
        npc.idle -= dt;
        if (npc.idle <= 0) {
          const dest = this.city.landmarks[this.destinationFor(company, npc.rng)].entrance.clone();
          dest.x += npc.rng.range(-5, 5);
          dest.z += npc.rng.range(-3, 3);
          npc.path = this.planPath(npc, dest);
          npc.idle = npc.rng.range(8, 25);
        }
      } else {
        const target = npc.path[0];
        const dx = target.x - npc.position.x;
        const dz = target.z - npc.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.4) {
          npc.path.shift();
        } else {
          const step = Math.min(dist, npc.speed * dt);
          npc.position.x += (dx / dist) * step;
          npc.position.z += (dz / dist) * step;
          npc.heading = dampAngle(npc.heading, Math.atan2(dx, dz), 8, dt);
          moving = true;
        }
      }
      // Distance culling: far-away founders are hidden, labels only up close.
      const d2 = npc.position.distanceToSquared(playerPos);
      npc.rig.root.visible = d2 < 220 * 220;
      npc.label.visible = d2 < 30 * 30;
      if (!npc.rig.root.visible) continue;
      animateCharacter(npc.rig, moving ? npc.speed : 0, dt);
      npc.rig.root.position.copy(npc.position);
      npc.rig.root.rotation.y = npc.heading;
    }
  }

  /** The founder closest to a point within a radius, for "press E to chat". */
  nearest(point: THREE.Vector3, radius: number): FounderProfile | null {
    let best: Npc | null = null;
    let bestD = radius * radius;
    for (const npc of this.npcs) {
      const d = npc.position.distanceToSquared(point);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best?.founder ?? null;
  }

  /** Stop a founder in place and face someone (used while chatting). */
  faceToward(founderId: string, point: THREE.Vector3): void {
    const npc = this.npcs.find((n) => n.founder.id === founderId);
    if (!npc) return;
    npc.path = [];
    npc.idle = 6;
    npc.heading = Math.atan2(point.x - npc.position.x, point.z - npc.position.z);
  }

  get count(): number {
    return this.npcs.length;
  }
}
