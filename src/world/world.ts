import * as THREE from 'three';
import type { CompanyState, FounderProfile, GraphicsSetting } from '../core/types';
import type { Input } from '../game/input';
import { type City, type Landmark, createCity } from './city';
import { type Flyover, type FlyoverCaption, createFlyover } from './flyover';
import { type Garage, createGarage } from './garage';
import { NpcManager } from './npcs';
import { PlayerController } from './player';
import { FpsMeter, type GpuInfo, type QualityProfile, createRenderer, detectGpu, resolveQuality } from './renderer';

/**
 * The 3D side of the game: scene, camera, lighting and the day/night
 * cycle, plus the modes the world can be in (flyover, seated at the
 * laptop, exploring on foot). It never touches the DOM UI directly; it
 * reports what the player could interact with and the game layer decides.
 */
export type WorldMode = 'flyover' | 'seated' | 'explore';

export type Interaction =
  | { kind: 'laptop'; label: string }
  | { kind: 'sit'; label: string }
  | { kind: 'landmark'; label: string; landmark: Landmark }
  | { kind: 'npc'; label: string; founder: FounderProfile };

const SKY_KEYS: [number, THREE.Color][] = [
  [0.0, new THREE.Color(0x0b1026)],
  [0.22, new THREE.Color(0x1d2550)],
  [0.28, new THREE.Color(0xf2a65a)],
  [0.36, new THREE.Color(0x9ccbee)],
  [0.62, new THREE.Color(0x8ec5ee)],
  [0.72, new THREE.Color(0xf5a25d)],
  [0.78, new THREE.Color(0x6a3d6e)],
  [0.84, new THREE.Color(0x141a3a)],
  [1.0, new THREE.Color(0x0b1026)],
];

export function skyColorAt(t: number, out = new THREE.Color()): THREE.Color {
  const x = ((t % 1) + 1) % 1;
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const [t0, c0] = SKY_KEYS[i];
    const [t1, c1] = SKY_KEYS[i + 1];
    if (x >= t0 && x <= t1) return out.copy(c0).lerp(c1, (x - t0) / (t1 - t0));
  }
  return out.copy(SKY_KEYS[0][1]);
}

export class World {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly quality: QualityProfile;
  readonly gpu: GpuInfo;
  readonly city: City;
  readonly garage: Garage;
  readonly player: PlayerController;
  readonly npcs: NpcManager;
  readonly fps = new FpsMeter();
  mode: WorldMode = 'seated';
  /** 0..1 fraction of the day; 0.5 is noon. One day lasts DAY_SECONDS. */
  timeOfDay = 0.68;
  static readonly DAY_SECONDS = 480;

  private flyover: Flyover | null = null;
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly skyColor = new THREE.Color();
  private elapsed = 0;
  private readonly allColliders;

  constructor(
    private readonly container: HTMLElement,
    seed: string,
    graphics: GraphicsSetting,
    founder: FounderProfile,
    others: readonly FounderProfile[],
  ) {
    this.gpu = detectGpu();
    this.quality = resolveQuality(graphics, this.gpu);
    this.renderer = createRenderer(container, this.quality);
    this.camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, this.quality.drawDistance);
    this.scene.fog = new THREE.Fog(0x8ec5ee, this.quality.drawDistance * 0.35, this.quality.drawDistance * 0.95);

    this.hemi = new THREE.HemisphereLight(0xdfefff, 0x5a6b45, 1.1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.6);
    if (this.quality.shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      const s = this.sun.shadow.camera;
      s.left = -60;
      s.right = 60;
      s.top = 60;
      s.bottom = -60;
      s.far = 400;
    }
    this.scene.add(this.sun, this.sun.target);

    this.city = createCity(seed, this.quality);
    this.scene.add(this.city.group);
    this.garage = createGarage(this.city.garage.origin, this.quality.tier !== 'low');
    this.scene.add(this.garage.group);
    this.allColliders = [...this.city.colliders, ...this.garage.colliders];

    this.player = new PlayerController(founder.appearance);
    this.scene.add(this.player.object);
    this.player.sitAt(this.garage.seat.position, this.garage.seat.facing);

    this.npcs = new NpcManager(others, this.city, seed);
    this.scene.add(this.npcs.group);

    this.applySeatCamera();
    this.updateSky(0);
    window.addEventListener('resize', this.onResize);
  }

  startFlyover(founderName: string): void {
    this.flyover = createFlyover(this.city, this.garage, founderName);
    this.mode = 'flyover';
    this.setViewDistance(true);
  }

  skipFlyover(): void {
    if (!this.flyover) return;
    this.flyover.skip(this.camera);
    this.endFlyover();
    this.applySeatCamera();
  }

  private endFlyover(): void {
    this.flyover = null;
    this.mode = 'seated';
    this.setViewDistance(false);
  }

  /** The flyover starts far out over the bay, so it needs a longer view than walking does. */
  private setViewDistance(wide: boolean): void {
    const far = wide ? Math.max(1300, this.quality.drawDistance) : this.quality.drawDistance;
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
    const fog = this.scene.fog as THREE.Fog;
    fog.near = wide ? 450 : far * 0.35;
    fog.far = wide ? 1250 : far * 0.95;
  }

  get flyoverProgress(): number {
    return this.flyover ? this.flyover.elapsed / this.flyover.duration : 1;
  }

  sit(): void {
    this.player.sitAt(this.garage.seat.position, this.garage.seat.facing);
    this.mode = 'seated';
    this.applySeatCamera();
  }

  stand(): void {
    const at = this.garage.seat.position.clone().add(new THREE.Vector3(0, 0, 1.2));
    this.player.standUp(at, 0);
    this.mode = 'explore';
  }

  private applySeatCamera(): void {
    this.camera.position.copy(this.garage.seatCamera.position);
    this.camera.lookAt(this.garage.seatCamera.target);
  }

  /**
   * Advance one frame. Returns caption changes during the flyover and the
   * interaction available to the player (if any).
   */
  update(
    dt: number,
    input: Input,
    companies: ReadonlyMap<string, CompanyState>,
  ): { caption: FlyoverCaption | null; flyoverDone: boolean; interaction: Interaction | null } {
    const t0 = performance.now();
    const result = this.step(dt, input, companies);
    this.timings.update = performance.now() - t0;
    return result;
  }

  private step(
    dt: number,
    input: Input,
    companies: ReadonlyMap<string, CompanyState>,
  ): { caption: FlyoverCaption | null; flyoverDone: boolean; interaction: Interaction | null } {
    this.elapsed += dt;
    this.fps.tick();
    this.timeOfDay = (this.timeOfDay + dt / World.DAY_SECONDS) % 1;
    this.updateSky(dt);
    this.city.update(dt);
    this.garage.update(dt, this.elapsed);
    this.npcs.update(dt, companies, this.mode === 'flyover' ? this.camera.position : this.player.position);

    let caption: FlyoverCaption | null = null;
    let flyoverDone = false;
    if (this.mode === 'flyover' && this.flyover) {
      caption = this.flyover.update(dt, this.camera);
      this.player.update(dt, input, this.camera, this.allColliders, this.city.bounds);
      if (this.flyover.done) {
        this.endFlyover();
        flyoverDone = true;
      }
    } else {
      this.player.update(dt, input, this.camera, this.allColliders, this.city.bounds);
    }
    this.garage.setCutaway(this.mode === 'explore' && this.garage.contains(this.player.position));
    return { caption, flyoverDone, interaction: this.findInteraction() };
  }

  private findInteraction(): Interaction | null {
    if (this.mode === 'flyover') return null;
    if (this.mode === 'seated') return { kind: 'laptop', label: 'Open laptop' };
    const p = this.player.position;
    if (p.distanceTo(this.garage.seat.position) < 1.6) return { kind: 'sit', label: 'Sit at the laptop' };
    const founder = this.npcs.nearest(p, 2.6);
    if (founder) return { kind: 'npc', label: `Chat with ${founder.name}`, founder };
    for (const lm of Object.values(this.city.landmarks)) {
      if (lm.id === 'home') continue;
      if (p.distanceTo(lm.entrance) < 7) return { kind: 'landmark', label: `Visit ${lm.name}`, landmark: lm };
    }
    return null;
  }

  private updateSky(_dt: number): void {
    skyColorAt(this.timeOfDay, this.skyColor);
    this.scene.background = this.skyColor;
    (this.scene.fog as THREE.Fog).color.copy(this.skyColor);
    // Sun travels east to west; below the horizon at night.
    const angle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const elevation = Math.sin(angle);
    const daylight = THREE.MathUtils.clamp(elevation * 2 + 0.3, 0.12, 1);
    const focus = this.mode === 'flyover' ? new THREE.Vector3(0, 0, 0) : this.player.position;
    this.sun.position.set(focus.x + Math.cos(angle) * 150, Math.max(10, elevation * 200), focus.z + 60);
    this.sun.target.position.copy(focus);
    this.sun.intensity = 1.7 * daylight;
    this.sun.color.setHSL(0.1, 0.6, 0.55 + daylight * 0.35);
    this.hemi.intensity = 0.35 + daylight * 0.85;
  }

  /** Milliseconds spent in the last update() and render() calls, for profiling. */
  readonly timings = { update: 0, render: 0 };

  render(): void {
    const t0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.timings.render = performance.now() - t0;
  }

  clockLabel(): string {
    const minutes = Math.floor(this.timeOfDay * 24 * 60);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }

  private onResize = () => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
