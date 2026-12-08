/**
 * A crash reported on an Intel Mac (Chrome 158, v0.2.1) after the window changed size:
 *   "Texture copy range (copySize 1764x1189) touches outside of [Texture 1832x1145]", while copying the picture into the
 *   texture the jellies look through.
 * three.js keeps one such texture per render target, but every one of them is a clone sharing a single image (its width and
 * height). When two targets of the same size are drawn (the scene and the letters over it), the first to see the new size
 * changes the shared image and is rebuilt; the second then finds the image already at the new size, is not rebuilt, and is
 * copied into at its old size: a validation error, and the game stops.
 * These run three's own code (ViewportTextureNode.updateBefore), with a stand-in renderer that keeps a GPU texture's size
 * the way three's does: made again only when the texture's version has changed.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { RenderTarget, Texture } from 'three/webgpu';
import { viewportMipTexture } from 'three/tsl';
import { fixViewportTextures } from '../src/render/viewport-texture-fix.ts';

const OLD = { width: 1832, height: 1145 }, NEW = { width: 1764, height: 1189 };

/** Draw each target in turn (as a frame does), sizing every one to `size`; return the copies that would be out of range. */
function drawFrame(node: ReturnType<typeof viewportMipTexture>, targets: RenderTarget[], size: { width: number; height: number }, gpu: Map<Texture, { version: number; width: number; height: number }>) {
  const bad: string[] = [];
  targets.forEach((target, n) => {
    target.setSize(size.width, size.height);
    const renderer = {
      getRenderTarget: () => target,
      getCanvasTarget: () => null,
      copyFramebufferToTexture: (texture: Texture) => {
        const made = gpu.get(texture);
        if (!made || made.version !== texture.version) gpu.set(texture, { version: texture.version, width: texture.image.width, height: texture.image.height });
        const real = gpu.get(texture)!;
        if (real.width !== size.width || real.height !== size.height) bad.push(`target ${n}: copy ${size.width}x${size.height} into ${real.width}x${real.height}`);
      },
    };
    (node as unknown as { updateBefore: (frame: unknown) => void }).updateBefore({ renderer });
  });
  return bad;
}

test('a window resize with two same-size targets on screen never copies into a texture of the old size', () => {
  fixViewportTextures();
  const node = viewportMipTexture();
  const targets = [new RenderTarget(OLD.width, OLD.height), new RenderTarget(OLD.width, OLD.height)];
  const gpu = new Map<Texture, { version: number; width: number; height: number }>();
  assert.deepEqual(drawFrame(node, targets, OLD, gpu), []);
  assert.deepEqual(drawFrame(node, targets, NEW, gpu), []);
  assert.deepEqual(drawFrame(node, targets, OLD, gpu), []);
});

test('each target keeps its own size: one drawn at another size does not change the others', () => {
  fixViewportTextures();
  const node = viewportMipTexture();
  const a = new RenderTarget(OLD.width, OLD.height), b = new RenderTarget(OLD.width, OLD.height);
  const ta = (node as unknown as { getTextureForReference: (r: RenderTarget) => Texture }).getTextureForReference(a);
  const tb = (node as unknown as { getTextureForReference: (r: RenderTarget) => Texture }).getTextureForReference(b);
  assert.notEqual(ta.image, tb.image);
});
