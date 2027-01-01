import * as THREE from '../vendor/three.module.js';
import { cloneRiderRoot } from './riderMesh.js';

// A small colour buffer for the reflected surfer. Reflect just the articulated
// skinned rig about the local wave tangent so the coastline never needs a second pass.
export function reflectionPass(renderer, root, uniforms) {
  const target = new THREE.WebGLRenderTarget(416, 256);
  const mirror = new THREE.Scene();
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  mirror.add(group, new THREE.HemisphereLight(0xfffeeb, 0xbbe5ff, 2.35));

  const twin = cloneRiderRoot(root);
  group.add(twin);

  // Pair every source node (meshes & bones) with its twin once for zero-GC sync.
  const pairs = [];
  function collectPairs(src, dst) {
    pairs.push([src, dst]);
    const n = Math.min(src.children.length, dst.children.length);
    for (let i = 0; i < n; i++) collectPairs(src.children[i], dst.children[i]);
  }
  collectPairs(root, twin);

  uniforms.reflection = { value: target.texture };
  uniforms.bufferSize = { value: new THREE.Vector2() };
  uniforms.hasRider = { value: 1 };

  return (camera, p) => {
    uniforms.hasRider.value = Number(root.visible);
    renderer.getDrawingBufferSize(uniforms.bufferSize.value);
    if (!root.visible) return;
    const ny = Math.cos(p.roll);
    const nz = Math.sin(p.roll);
    const offset = (p.y - (p.airHeight || 0)) * ny + p.z * nz;
    group.matrix.set(
      1, 0, 0, 0,
      0, 1 - 2 * ny * ny, -2 * ny * nz, 2 * ny * offset,
      0, -2 * ny * nz, 1 - 2 * nz * nz, 2 * nz * offset,
      0, 0, 0, 1,
    );
    group.matrixWorldNeedsUpdate = true;

    for (let i = 0; i < pairs.length; i++) {
      const [src, dst] = pairs[i];
      if (src.isMesh && dst.geometry !== src.geometry) dst.geometry = src.geometry;
      dst.position.copy(src.position);
      dst.quaternion.copy(src.quaternion);
      dst.scale.copy(src.scale);
    }
    twin.updateMatrixWorld(true);

    renderer.setRenderTarget(target);
    renderer.setClearAlpha(0);
    renderer.render(mirror, camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(1);
  };
}
