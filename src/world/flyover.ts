import * as THREE from 'three';
import type { City } from './city';
import type { Garage } from './garage';

/**
 * The opening flyover: a scripted camera flight over Dream Valley that
 * introduces each district and ends by gliding into the player's garage,
 * over the shoulder of their founder, seated at the laptop.
 */
export interface FlyoverCaption {
  title: string;
  subtitle: string;
}

interface Shot {
  camera: THREE.Vector3;
  target: THREE.Vector3;
  caption?: FlyoverCaption;
}

export interface Flyover {
  readonly duration: number;
  elapsed: number;
  done: boolean;
  /** Advance and pose the camera. Returns a new caption when one starts. */
  update(dt: number, camera: THREE.PerspectiveCamera): FlyoverCaption | null;
  skip(camera: THREE.PerspectiveCamera): void;
}

export function buildShots(city: City, garage: Garage, founderName: string): Shot[] {
  const L = city.landmarks;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const g = garage.doorway;
  return [
    {
      camera: v(560, 140, 120),
      target: L.bridge.focus,
      caption: { title: 'DREAM VALLEY', subtitle: 'Thirty founders arrived this month. Not all of them will leave.' },
    },
    { camera: v(380, 70, -120), target: v(200, 25, -200), caption: { title: L.bridge.name, subtitle: L.bridge.subtitle } },
    {
      camera: v(210, 120, -110),
      target: L.unicornTower.focus,
      caption: { title: L.unicornTower.name, subtitle: L.unicornTower.subtitle },
    },
    { camera: v(30, 80, -230), target: L.sandHill.focus, caption: { title: L.sandHill.name, subtitle: L.sandHill.subtitle } },
    { camera: v(-110, 55, 10), target: L.campus.focus, caption: { title: L.campus.name, subtitle: L.campus.subtitle } },
    {
      camera: v(-5, 32, -2),
      target: L.accelerant.focus,
      caption: { title: `${L.accelerant.name} & ${L.coffee.name}`, subtitle: 'Demo days, oat lattes, and whispered term sheets.' },
    },
    {
      camera: v(88, 26, -2),
      target: L.courthouse.focus,
      caption: { title: L.courthouse.name, subtitle: 'Statistically, a few of this class will end up here.' },
    },
    {
      camera: v(10, 28, 175),
      target: v(g.x, 2, g.z - 6),
      caption: { title: 'The Garage District', subtitle: `${founderName}. Your story starts here.` },
    },
    { camera: v(g.x + 0.5, 2.6, g.z + 9), target: v(g.x, 1.4, g.z - 6) },
    { camera: garage.seatCamera.position.clone(), target: garage.seatCamera.target.clone() },
  ];
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function createFlyover(city: City, garage: Garage, founderName: string, duration = 44): Flyover {
  const shots = buildShots(city, garage, founderName);
  const camCurve = new THREE.CatmullRomCurve3(
    shots.map((s) => s.camera),
    false,
    'centripetal',
  );
  const targetCurve = new THREE.CatmullRomCurve3(
    shots.map((s) => s.target),
    false,
    'centripetal',
  );
  const segments = shots.length - 1;
  let lastCaption = -1;
  const tmp = new THREE.Vector3();

  const pose = (camera: THREE.PerspectiveCamera, u: number) => {
    camCurve.getPoint(u, camera.position);
    targetCurve.getPoint(u, tmp);
    camera.lookAt(tmp);
  };

  return {
    duration,
    elapsed: 0,
    done: false,
    update(dt, camera) {
      if (this.done) return null;
      this.elapsed = Math.min(duration, this.elapsed + dt);
      // Per-segment easing so the camera lingers at each landmark.
      const raw = (this.elapsed / duration) * segments;
      const seg = Math.min(segments - 1, Math.floor(raw));
      const local = smooth(raw - seg);
      pose(camera, (seg + local) / segments);
      if (this.elapsed >= duration) this.done = true;
      // Caption the shot the camera is nearest to, so text matches the view.
      const nearest = Math.min(shots.length - 1, Math.round(raw));
      if (nearest !== lastCaption) {
        lastCaption = nearest;
        // A shot without a caption clears the previous one.
        return shots[nearest].caption ?? { title: '', subtitle: '' };
      }
      return null;
    },
    skip(camera) {
      this.elapsed = duration;
      this.done = true;
      pose(camera, 1);
    },
  };
}
