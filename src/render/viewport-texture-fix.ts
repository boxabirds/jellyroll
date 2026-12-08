/**
 * A fix for three.js (r185 to r187 at least): the textures a ViewportTextureNode copies the picture into, one per render
 * target, are clones that share one image, so one width and height. With two targets of the same size on screen (the scene,
 * and the giant letters drawn over it), a resize rebuilds the first target's texture and leaves the second at its old size,
 * which WebGPU then refuses to copy into (seen on an Intel Mac: "Texture copy range ... touches outside of"). The game stops.
 * Here each target's texture gets an image of its own, so each sees its own size change and is rebuilt.
 * See tests/viewport-texture.test.ts.
 */
import { Source, ViewportTextureNode, type Texture } from 'three/webgpu';

type Reference = object | null;
type Node = { referenceNode?: { _cacheTextures: WeakMap<object, Texture> } | null; _cacheTextures: WeakMap<object, Texture> };

let fixed = false;

export function fixViewportTextures() {
  if (fixed) return;
  fixed = true;
  const prototype = ViewportTextureNode.prototype as unknown as { getTextureForReference: (this: Node, reference?: Reference) => Texture };
  const original = prototype.getTextureForReference;
  prototype.getTextureForReference = function (reference = null) {
    const cache = this.referenceNode ? this.referenceNode._cacheTextures : this._cacheTextures;
    const fresh = reference !== null && !cache.has(reference);
    const texture = original.call(this, reference);
    // A new clone: give it its own image, at the size it was cloned with.
    if (fresh) texture.source = new Source({ width: texture.image.width, height: texture.image.height });
    return texture;
  };
}
