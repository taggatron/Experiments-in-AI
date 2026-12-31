import {
  AnimationClip, QuaternionKeyframeTrack, Scene, VectorKeyframeTrack,
} from '../vendor/three.module.js';
import { GLTFExporter } from '../vendor/GLTFExporter.js';

const sampleRate = 30;

// Capture a complete 6-second pumping and barrel-trimming cycle.
function surfPose(rider, t, duration = 6) {
  const p = t * 2 * Math.PI / duration;
  const pulse = (phase, width) => Math.exp(width * (Math.cos(p - phase) - 1));
  const compression = 0.21 + 0.48 * pulse(0.37, 5.3) + 0.63 * pulse(2.92, 2.6) + 0.23 * pulse(3.75, 6) + 0.36 * pulse(5.31, 9);
  const turn = 0.62 * Math.sin(2 * p + 0.29) - 0.19 * Math.sin(3 * p - 0.91) + 0.16 * Math.sin(p);
  const bank = 0.36 - 0.104 * Math.cos(2 * p + 0.06) + 0.22 * pulse(3.16, 2.7);
  rider.update(t, compression, turn, bank);
}

// Capture a 2.4-second looping freestyle paddling cycle.
function paddlePose(rider, t, duration = 2.4) {
  const stroke = (t / duration) * Math.PI * 4;
  rider.takeoff(t, stroke, 0, 1);
}

// Capture a 3.0-second paddle -> rail plant -> press -> pop-up -> surf stance clip.
function takeoffPose(rider, t, duration = 3.0) {
  const u = Math.min(1, Math.max(0, t / duration));
  const progress = u < 0.35 ? 0 : Math.min(1, (u - 0.35) / 0.55);
  const effort = Math.max(0, 1 - progress * 2.5);
  rider.takeoff(t, t * 5.2, progress, effort);
}

function sampleClip(rider, name, duration, poseFn, loop = true) {
  const steps = Math.round(duration * sampleRate);
  const times = Float32Array.from({ length: steps + 1 }, (_, i) => i / sampleRate);
  const channels = [];
  poseFn(rider, 0, duration);
  rider.root.traverseVisible(node => {
    for (const key of ['position', 'quaternion', 'scale']) {
      const size = key === 'quaternion' ? 4 : 3;
      channels.push({ node, key, size, values: new Float32Array(times.length * size) });
    }
  });

  for (let frame = 0; frame <= steps; frame++) {
    const sampleT = loop && frame === steps ? 0 : frame / sampleRate;
    poseFn(rider, sampleT, duration);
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
    if (!values.every(Number.isFinite)) throw new Error(`Non-finite rider animation values in ${name}`);
    if (!values.some((v, i) => Math.abs(v - values[i % size]) > 1e-6)) continue;
    const Track = size === 4 ? QuaternionKeyframeTrack : VectorKeyframeTrack;
    // Bind by UUID so the model's human-readable bone & part names stay intact.
    tracks.push(new Track(`${node.uuid}.${key}`, times, values));
  }
  if (!tracks.length) throw new Error(`No animated transforms found on the surfer for ${name}`);
  return new AnimationClip(name, duration, tracks);
}

/** Return a standalone animated skinned surfer and board GLB as an ArrayBuffer. */
export async function exportRider() {
  const { createRider } = await import('../src/rider.js');
  const rider = createRider();
  const scene = new Scene();
  scene.name = 'Surfer';
  scene.add(rider.root);
  const surfClip = sampleClip(rider, 'Surf', 6, surfPose, true);
  const paddleClip = sampleClip(rider, 'Paddle', 2.4, paddlePose, true);
  const takeoffClip = sampleClip(rider, 'Takeoff', 3.0, takeoffPose, false);
  // Leave the rest/default exported pose in a clean surf stance.
  surfPose(rider, 0, 6);
  return new GLTFExporter().parseAsync(scene, {
    binary: true,
    animations: [surfClip, paddleClip, takeoffClip],
  });
}

/** Export a prepared, static scene. Bake shader displacement and colour before calling. */
export async function exportScene(scene) {
  return new GLTFExporter().parseAsync(scene, { binary: true });
}
