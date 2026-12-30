import * as THREE from '../vendor/three.module.js';

// A small colour buffer for the reflected surfer. Reflect just the articulated
// rig about the local wave tangent so the coastline never needs a second pass.
export function reflectionPass(renderer,root,uniforms) {
  const target=new THREE.WebGLRenderTarget(416,256);
  const mirror=new THREE.Scene(),group=new THREE.Group();
  group.matrixAutoUpdate=false;
  mirror.add(group,new THREE.HemisphereLight(0xfffeeb,0xbbe5ff,2.35));
  const twin=root.clone(true);group.add(twin);
  uniforms.reflection={value:target.texture};
  uniforms.bufferSize={value:new THREE.Vector2()};
  uniforms.hasRider={value:1};
  return (camera,p)=>{
    uniforms.hasRider.value=Number(root.visible);
    renderer.getDrawingBufferSize(uniforms.bufferSize.value);
    if(!root.visible)return;
    const ny=Math.cos(p.roll),nz=Math.sin(p.roll),offset=p.y*ny+p.z*nz;
    group.matrix.set(1,0,0,0, 0,1-2*ny*ny,-2*ny*nz,2*ny*offset, 0,-2*ny*nz,1-2*nz*nz,2*nz*offset, 0,0,0,1);
    group.matrixWorldNeedsUpdate=true;
    twin.copy(root,false);
    root.children.forEach((part,i)=>{
      twin.children[i].position.copy(part.position);
      twin.children[i].quaternion.copy(part.quaternion);
    });
    renderer.setRenderTarget(target);
    renderer.setClearAlpha(0);
    renderer.render(mirror,camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(1);
  };
}
