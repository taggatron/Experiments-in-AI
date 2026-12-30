import {
  AnimationClip, QuaternionKeyframeTrack, Scene, VectorKeyframeTrack,
} from '../vendor/three.module.js';
import { GLTFExporter } from '../vendor/GLTFExporter.js';

// Capture a complete pumping and balancing cycle. Positions use metres, time uses seconds.
const duration = 6;
const sampleRate = 30;
const steps = duration * sampleRate;

function pose(rider, t) {
  const p = t * 2 * Math.PI / duration;
  // Two uneven pumps feeding a longer, lower line through the barrel.
  const pulse=(phase,width)=>Math.exp(width*(Math.cos(p-phase)-1));
  const compression=.21+.48*pulse(.37,5.3)+.63*pulse(2.92,2.6)+.23*pulse(3.75,6)+.36*pulse(5.31,9);
  const turn=.62*Math.sin(2*p+.29)-.19*Math.sin(3*p-.91)+.16*Math.sin(p);
  const bank=.36-.104*Math.cos(2*p+.06)+.22*pulse(3.16,2.7);
  rider.update(t,compression,turn,bank);
}

function sampleTransforms(rider) {
  const times = Float32Array.from({ length: steps + 1 }, (_, i) => i / sampleRate);
  const channels = [];
  pose(rider, 0);
  rider.root.traverseVisible(node => {
    for (const key of ['position', 'quaternion', 'scale']) {
      const size = key === 'quaternion' ? 4 : 3;
      channels.push({ node, key, size, values: new Float32Array(times.length * size) });
    }
  });

  for (let frame = 0; frame <= steps; frame++) {
    // Use exactly the initial pose at the last key to avoid a seam on loop.
    pose(rider, frame === steps ? 0 : frame / sampleRate);
    for (const { node, key, size, values } of channels) {
      const k = frame * size;
      node[key].toArray(values, k);
      if (size === 4 && frame > 0) {
        // q and -q describe the same rotation. Keep adjacent keys in one hemisphere.
        let dot = 0;
        for (let j = k; j < k + 4; j++) dot += values[j] * values[j - 4];
        if (dot < 0) for (let j = k; j < k + 4; j++) values[j] *= -1;
      }
    }
  }

  const tracks = [];
  for (const { node, key, size, values } of channels) {
    if (!values.every(Number.isFinite)) throw new Error('Non-finite rider animation values');
    if (!values.some((v, i) => Math.abs(v - values[i % size]) > 1e-6)) continue;
    const Track = size === 4 ? QuaternionKeyframeTrack : VectorKeyframeTrack;
    // Bind by UUID so the model's human-readable part names stay intact.
    tracks.push(new Track(`${node.uuid}.${key}`, times, values));
  }
  if (!tracks.length) throw new Error('No animated transforms found on the surfer');
  return new AnimationClip('Surf', duration, tracks);
}

/** Return a standalone animated surfer and board GLB as an ArrayBuffer. */
export async function exportRider() {
  const { createRider } = await import('../src/rider.js');
  const rider = createRider();
  const scene = new Scene();
  scene.name = 'Surfer';
  scene.add(rider.root);
  const clip = sampleTransforms(rider);
  return new GLTFExporter().parseAsync(scene, { binary: true, animations: [clip] });
}

/** Export a prepared, static scene. Bake shader displacement and colour before calling. */
export async function exportScene(scene) {
  return new GLTFExporter().parseAsync(scene, { binary: true });
}
