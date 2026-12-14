/** The one 3D view the film is drawn in: the scene, the lights, the camera, and the name tags laid over it. */
import * as THREE from 'three/webgpu';
import type { Shot, Tag } from './chapter.ts';

const HORIZONTAL_FOV = 56;
const MIN_VERTICAL_FOV = 34;
const MAX_VERTICAL_FOV = 70;
const DEG = Math.PI / 180;
const BACKGROUND = 0x0e1420;
/** A tall screen has less room across, so the camera backs off a little, and looks a little low so the picture sits above the card. */
const TALL_SCREEN_FIT = 1.1;
const TALL_SCREEN_LOOK_DROP_SHARE = 0.06;

export class View {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 3000);
  private readonly tags = new Map<string, HTMLElement>();
  private readonly point = new THREE.Vector3();

  private readonly tagLayer: HTMLElement;

  constructor(tagLayer: HTMLElement) {
    this.tagLayer = tagLayer;
    this.scene.background = new THREE.Color(BACKGROUND);
    this.scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x2a3a2a, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
    sun.position.set(-40, 80, 30);
    this.scene.add(sun);
  }

  private width = 1;
  private height = 1;
  /** Pixels the picture is moved right, to sit beside the cards rather than under them. */
  private shift = 0;

  get tall(): boolean { return this.camera.aspect < 1; }

  /** Pixels the picture is moved up, to sit above the caption. */
  private lift = 0;

  /** Move the picture right by `pixels` and up by `up` (0, 0 to centre it again). */
  setShift(pixels: number, up = 0) {
    if (pixels === this.shift && up === this.lift) return;
    this.shift = pixels; this.lift = up;
    this.applyShift();
  }

  private applyShift() {
    if (this.shift === 0 && this.lift === 0) this.camera.clearViewOffset();
    else this.camera.setViewOffset(this.width, this.height, -this.shift, this.lift, this.width, this.height);
  }

  resize(width: number, height: number) {
    this.width = width; this.height = height;
    this.camera.aspect = width / height;
    // A tall screen would crop the sides: the view widens until the same width fits across.
    const vertical = 2 * Math.atan(Math.tan((HORIZONTAL_FOV * DEG) / 2) / Math.max(this.camera.aspect, 0.01)) / DEG;
    this.camera.fov = Math.min(MAX_VERTICAL_FOV, Math.max(MIN_VERTICAL_FOV, vertical));
    this.camera.updateProjectionMatrix();
    this.applyShift();
  }

  aim(shot: Shot) {
    const azimuth = shot.azimuth * DEG, elevation = shot.elevation * DEG;
    const distance = shot.distance * (this.tall ? shot.tallFit ?? TALL_SCREEN_FIT : 1);
    const [tx, ty0, tz] = shot.target;
    const ty = ty0 - (this.tall ? distance * TALL_SCREEN_LOOK_DROP_SHARE : 0);
    this.camera.position.set(tx + Math.sin(azimuth) * Math.cos(elevation) * distance, ty + Math.sin(elevation) * distance, tz + Math.cos(azimuth) * Math.cos(elevation) * distance);
    this.camera.lookAt(tx, ty, tz);
    this.camera.updateMatrixWorld(true);
  }

  /** Show these tags (and hide any others), each beside its point on screen. */
  showTags(tags: readonly Tag[]) {
    const width = this.tagLayer.clientWidth, height = this.tagLayer.clientHeight;
    const seen = new Set<string>();
    for (const tag of tags) {
      seen.add(tag.key);
      let element = this.tags.get(tag.key);
      if (!element) { element = document.createElement('div'); element.className = 'layer-label'; this.tagLayer.append(element); this.tags.set(tag.key, element); }
      if (element.innerHTML !== tag.html) element.innerHTML = tag.html;
      this.point.copy(tag.at).project(this.camera);
      const visible = this.point.z < 1 && (tag.opacity ?? 1) > 0.02 && !(tag.wideOnly && this.tall);
      const x = (this.point.x * 0.5 + 0.5) * width, y = (-this.point.y * 0.5 + 0.5) * height;
      // Past the middle of a narrow screen a tag goes to the left of its point, so it is not cut off at the edge.
      const flip = (tag.flip ?? true) && x > width * 0.5 && width < height;
      element.style.opacity = visible ? String(tag.opacity ?? 1) : '0';
      element.style.transform = `translate(${x}px, ${y}px)${flip ? ' translateX(-100%) translateX(-20px)' : ''}`;
      element.dataset.focus = String(Boolean(tag.focus));
    }
    for (const [key, element] of this.tags) if (!seen.has(key)) element.style.opacity = '0';
  }
}

export function standard(color: number, options: { flatShading?: boolean; wireframe?: boolean; vertexColors?: boolean; opacity?: number; side?: THREE.Side; roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number } = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, transparent: true, ...options, opacity: options.opacity ?? 1 });
}

/** Remember each material's own opacity, so fading can multiply it. */
export function fadeable(object: THREE.Object3D): THREE.Material[] {
  const materials: THREE.Material[] = [];
  object.traverse(child => { const m = (child as THREE.Mesh).material; if (m) for (const one of Array.isArray(m) ? m : [m]) { one.transparent = true; (one as THREE.Material & { baseOpacity?: number }).baseOpacity ??= one.opacity; materials.push(one); } });
  return materials;
}

export function setFade(materials: readonly THREE.Material[], fade: number) {
  for (const m of materials) m.opacity = ((m as THREE.Material & { baseOpacity?: number }).baseOpacity ?? 1) * fade;
}
