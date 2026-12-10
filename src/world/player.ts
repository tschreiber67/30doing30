import * as THREE from 'three';
import type { Appearance } from '../core/types';
import type { Input } from '../game/input';
import { type Collider, clearFraction, resolveCollisions } from './city';
import { type CharacterRig, animateCharacter, createCharacter, setPose } from './character';

/**
 * Third-person founder controller: WASD relative to the camera, drag to
 * orbit, wheel to zoom, Shift to sprint. Also handles the seated state at
 * the laptop, which is where every session begins.
 */
export class PlayerController {
  readonly rig: CharacterRig;
  readonly position = new THREE.Vector3();
  heading = 0;
  speed = 0;
  seated = false;

  private yaw = Math.PI;
  private pitch = 0.32;
  private distance = 6.5;
  private readonly camPos = new THREE.Vector3();
  private readonly camTarget = new THREE.Vector3();
  private readonly radius = 0.4;
  private snapCamera = true;

  constructor(appearance: Appearance) {
    this.rig = createCharacter(appearance);
  }

  get object(): THREE.Group {
    return this.rig.root;
  }

  sitAt(position: THREE.Vector3, facing: number): void {
    this.seated = true;
    this.position.copy(position);
    this.heading = facing;
    this.speed = 0;
    setPose(this.rig, 'sit');
    this.syncObject();
  }

  standUp(at: THREE.Vector3, facing: number): void {
    this.seated = false;
    this.position.copy(at);
    this.heading = facing;
    this.yaw = facing + Math.PI;
    setPose(this.rig, 'stand');
    this.syncObject();
    this.snapCamera = true;
  }

  update(
    dt: number,
    input: Input,
    camera: THREE.PerspectiveCamera,
    colliders: readonly Collider[],
    bounds: Collider,
  ): void {
    animateCharacter(this.rig, this.speed, dt);
    if (this.seated) {
      this.syncObject();
      return;
    }

    // Camera orbit and zoom.
    this.yaw -= input.mouseDX * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch + input.mouseDY * 0.004, 0.05, 1.2);
    // Keyboard orbit for trackpad users: Q / Z rotate the camera.
    if (input.isDown('KeyQ')) this.yaw += dt * 2.2;
    if (input.isDown('KeyZ')) this.yaw -= dt * 2.2;
    this.distance = THREE.MathUtils.clamp(this.distance + input.wheel * 0.8, 3, 22);

    // Movement relative to where the camera looks.
    const axes = input.moveAxes();
    const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const maxSpeed = sprint ? 9 : 4.2;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const move = forward.multiplyScalar(axes.y).add(right.multiplyScalar(axes.x));
    const targetSpeed = move.lengthSq() > 0 ? maxSpeed : 0;
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 10, dt);
    if (move.lengthSq() > 0) {
      move.normalize();
      const desired = Math.atan2(move.x, move.z);
      this.heading = dampAngle(this.heading, desired, 12, dt);
      this.position.addScaledVector(move, this.speed * dt);
    }
    resolveCollisions(this.position, this.radius, colliders, bounds);
    this.syncObject();

    // Follow camera.
    const head = new THREE.Vector3(this.position.x, this.position.y + 1.6, this.position.z);
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    ).multiplyScalar(this.distance);
    const desiredCam = head.clone().add(offset);
    desiredCam.y = Math.max(0.6, desiredCam.y);
    // Keep the camera on the player's side of any wall.
    const clear = clearFraction(head, desiredCam, colliders);
    const clipped = clear < 1;
    if (clipped) desiredCam.lerpVectors(head, desiredCam, Math.max(0.08, clear - 0.04));
    if (this.snapCamera || clipped) {
      this.camPos.copy(desiredCam);
      this.camTarget.copy(head);
      this.snapCamera = false;
    } else {
      this.camPos.lerp(desiredCam, 1 - Math.exp(-dt * 8));
      this.camTarget.lerp(head, 1 - Math.exp(-dt * 14));
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camTarget);
  }

  private syncObject(): void {
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.heading;
  }
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let delta = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return current + delta * (1 - Math.exp(-lambda * dt));
}
