import * as THREE from 'three';
import type { GraphicsSetting } from '../core/types';

/**
 * Renderer setup with quality tiers. Dream Valley must run on machines
 * with no GPU, where Chrome renders WebGL in software (SwiftShader or
 * llvmpipe). "auto" detects that and drops to the low tier.
 */
export type QualityTier = 'low' | 'medium' | 'high';

export interface QualityProfile {
  tier: QualityTier;
  pixelRatio: number;
  shadows: boolean;
  antialias: boolean;
  drawDistance: number;
  treeDensity: number;
  carCount: number;
}

export const QUALITY: Record<QualityTier, QualityProfile> = {
  low: { tier: 'low', pixelRatio: 0.6, shadows: false, antialias: false, drawDistance: 420, treeDensity: 0.45, carCount: 10 },
  medium: { tier: 'medium', pixelRatio: 1, shadows: false, antialias: false, drawDistance: 650, treeDensity: 0.8, carCount: 24 },
  high: { tier: 'high', pixelRatio: Math.min(window.devicePixelRatio || 1, 2), shadows: true, antialias: true, drawDistance: 900, treeDensity: 1, carCount: 40 },
};

export interface GpuInfo {
  renderer: string;
  software: boolean;
}

export function detectGpu(): GpuInfo {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return { renderer: 'none', software: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    const software = /swiftshader|llvmpipe|software|basic render|mesa offscreen/i.test(renderer);
    return { renderer, software };
  } catch {
    return { renderer: 'unknown', software: true };
  }
}

export function resolveQuality(setting: GraphicsSetting, gpu: GpuInfo): QualityProfile {
  if (setting === 'auto') return QUALITY[gpu.software ? 'low' : 'medium'];
  return QUALITY[setting];
}

export function createRenderer(container: HTMLElement, quality: QualityProfile): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = 'world-canvas';
  container.appendChild(renderer.domElement);
  return renderer;
}

/**
 * Rolling frames-per-second counter, sampled every half second. Uses wall
 * clock time, not the game's clamped frame delta, so slow frames are
 * reported honestly.
 */
export class FpsMeter {
  fps = 0;
  /** Average frame time in milliseconds over the last sample. */
  frameMs = 0;
  private frames = 0;
  private start = performance.now();

  tick(): void {
    this.frames++;
    const now = performance.now();
    const elapsed = (now - this.start) / 1000;
    if (elapsed >= 0.5) {
      this.fps = this.frames / elapsed;
      this.frameMs = (elapsed * 1000) / this.frames;
      this.frames = 0;
      this.start = now;
    }
  }
}
