import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { createRider, cloneRiderRoot, deckHeight, paddleWrist } from '../src/rider.js';
import { BONES, BONE_SPECS, armFrame } from '../src/riderMesh.js';

// Evaluate actual GPU linear-blend-skinned vertex position on CPU using skeleton boneMatrices.
function evalSkinnedVertex(mesh, vertIdx, out = new THREE.Vector3()) {
  const pos = mesh.geometry.attributes.position;
  const si = mesh.geometry.attributes.skinIndex;
  const sw = mesh.geometry.attributes.skinWeight;
  const vBind = new THREE.Vector3(pos.getX(vertIdx), pos.getY(vertIdx), pos.getZ(vertIdx));
  vBind.applyMatrix4(mesh.bindMatrix);

  const mats = mesh.skeleton.boneMatrices;
  const m = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  out.set(0, 0, 0);
  for (let k = 0; k < 4; k++) {
    const w = sw.getComponent(vertIdx, k);
    if (w <= 0) continue;
    const bi = si.getComponent(vertIdx, k);
    m.fromArray(mats, bi * 16);
    tmp.copy(vBind).applyMatrix4(m);
    out.addScaledVector(tmp, w);
  }
  out.applyMatrix4(mesh.bindMatrixInverse);
  return out;
}

function boardSurfaceY(x, z) {
  const sat = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const sm = (a, b, v) => {
    const u = sat((v - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  const pad = sm(-0.89, -0.84, x) * (1 - sm(-0.54, -0.51, x)) * (1 - sm(0.11, 0.15, Math.abs(z)));
  return deckHeight(x, z) + 0.0085 * pad;
}

test('skinned surfer mesh integrity: finite attributes, valid indices, normalized skin weights', () => {
  const rider = createRider();
  assert.equal(rider.bones.length, BONE_SPECS.length);
  let skinnedCount = 0;
  let totalTris = 0;

  rider.root.traverse(node => {
    if (!node.isMesh) return;
    const geo = node.geometry;
    const pos = geo.attributes.position;
    assert.ok(pos && pos.count > 0, `${node.name} must have vertices`);
    for (const [attrName, attr] of Object.entries(geo.attributes)) {
      for (let i = 0; i < attr.array.length; i++) {
        assert.ok(Number.isFinite(attr.array[i]), `${node.name}.${attrName}[${i}] must be finite`);
      }
    }
    assert.ok(geo.index, `${node.name} must be indexed`);
    totalTris += geo.index.count / 3;
    for (let i = 0; i < geo.index.array.length; i++) {
      assert.ok(geo.index.array[i] < pos.count, `${node.name} index out of range`);
    }

    if (node.isSkinnedMesh) {
      skinnedCount++;
      assert.equal(node.skeleton, rider.skeleton, `${node.name} must share main skeleton`);
      const si = geo.attributes.skinIndex;
      const sw = geo.attributes.skinWeight;
      assert.ok(si && sw, `${node.name} must have skinIndex and skinWeight`);
      for (let v = 0; v < pos.count; v++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          const bi = si.getComponent(v, k);
          const w = sw.getComponent(v, k);
          assert.ok(bi >= 0 && bi < BONE_SPECS.length, `${node.name} bone index ${bi} out of bounds`);
          assert.ok(w >= 0 && w <= 1.0001, `${node.name} skin weight ${w} out of [0,1]`);
          sum += w;
        }
        assert.ok(Math.abs(sum - 1) < 1e-3, `${node.name} vertex ${v} skin weight sum ${sum} !== 1`);
      }
    }
  });

  assert.ok(skinnedCount >= 5, `expected >= 5 skinned meshes, got ${skinnedCount}`);
  assert.ok(totalTris > 4000 && totalTris < 30000, `expected balanced triangle budget, got ${totalTris}`);

  // Verify outward-facing winding (positive signed volume) on primary body & garment meshes
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cr = new THREE.Vector3();
  for (const name of ['Surfer_Skin', 'Rash_Guard', 'Boardshorts', 'Hair']) {
    const mesh = rider.root.getObjectByName(name);
    assert.ok(mesh && mesh.isSkinnedMesh, `missing ${name}`);
    const idx = mesh.geometry.index.array;
    const pos = mesh.geometry.attributes.position;
    let vol = 0;
    for (let i = 0; i < idx.length; i += 3) {
      a.fromBufferAttribute(pos, idx[i]);
      b.fromBufferAttribute(pos, idx[i + 1]);
      c.fromBufferAttribute(pos, idx[i + 2]);
      cr.crossVectors(b, c);
      vol += a.dot(cr) / 6;
    }
    assert.ok(vol > 0.002, `${name} signed volume must be positive outward, got ${vol}`);
  }
});

test('bone lengths remain strictly rigid across all surf, crouch, carve, paddle, and pop-up poses', () => {
  const rider = createRider();
  const bindLengths = BONE_SPECS.map((s, i) => {
    if (s.parent < 0 || i === BONES.Hips || i === BONES.Leash_End) return null;
    return new THREE.Vector3(...s.pos).distanceTo(new THREE.Vector3(...BONE_SPECS[s.parent].pos));
  });

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const checkRigidity = label => {
    rider.root.updateMatrixWorld(true);
    for (let i = 2; i < BONES.Leash_End; i++) {
      const parent = BONE_SPECS[i].parent;
      rider.bones[i].getWorldPosition(pA);
      rider.bones[parent].getWorldPosition(pB);
      const d = pA.distanceTo(pB);
      assert.ok(
        Math.abs(d - bindLengths[i]) < 1e-4,
        `${label}: bone ${BONE_SPECS[i].name} stretched (${d.toFixed(5)} vs ${bindLengths[i].toFixed(5)})`,
      );
    }
  };

  const afL = armFrame(1);
  const afR = armFrame(-1);
  const checkPureElbowAndWrist = label => {
    for (const [elIdx, wrIdx, axisU] of [
      [BONES.L_Elbow, BONES.L_Wrist, afL.U],
      [BONES.R_Elbow, BONES.R_Wrist, afR.U],
    ]) {
      const qEl = rider.bones[elIdx].quaternion;
      const v = new THREE.Vector3(qEl.x, qEl.y, qEl.z);
      const s = v.length();
      if (s > 1e-3) {
        v.divideScalar(s);
        const offDeg = Math.acos(Math.min(1, Math.abs(v.dot(axisU)))) * 180 / Math.PI;
        assert.ok(
          offDeg < 2.5,
          `${label}: ${BONE_SPECS[elIdx].name} twisted ${offDeg.toFixed(2)} deg off pure 1-DOF hinge axis`,
        );
      }
      const qWr = rider.bones[wrIdx].quaternion;
      const wrDeg = 2 * Math.acos(Math.min(1, Math.abs(qWr.w))) * 180 / Math.PI;
      assert.ok(
        wrDeg < 72,
        `${label}: ${BONE_SPECS[wrIdx].name} hyper-bent to ${wrDeg.toFixed(1)} deg`,
      );
    }
  };

  // Surf stances (extension, mid trim, deep barrel crouch, bottom turn, high line, wipeout)
  for (const [t, c, turn, bank, wipe] of [
    [0, 0.2, 0, 0.2, 0],
    [1.4, 0.5, 0.6, 0.45, 0],
    [2.8, 0.92, -0.75, 0.62, 0],
    [4.1, 0.85, 0.4, 0.72, 0],
    [5.5, 0.45, -0.5, 0.35, 0.8],
  ]) {
    rider.update(t, c, turn, bank, wipe);
    checkRigidity(`surf(${t},${c},${turn})`);
    checkPureElbowAndWrist(`surf(${t},${c},${turn})`);
    // Assert zero knee candy-wrapper twist (both knees must stay pure X-axis hinges!)
    for (const kIdx of [BONES.L_Knee, BONES.R_Knee]) {
      const q = rider.bones[kIdx].quaternion;
      assert.ok(
        Math.abs(q.y) < 0.03 && Math.abs(q.z) < 0.03 && Math.abs(q.w) > 0.35,
        `surf(${t},${c}): ${BONE_SPECS[kIdx].name} twisted off X-hinge: ${q.toArray().map(v => v.toFixed(3))}`,
      );
    }
  }

  // Paddle & pop-up progression
  for (const [stk, prog, eff] of [
    [0, 0, 1],
    [1.6, 0, 1],
    [3.1, 0.15, 0.8],
    [3.5, 0.38, 0.3],
    [3.8, 0.62, 0],
    [4.0, 0.85, 0],
    [4.2, 1.0, 0],
  ]) {
    rider.takeoff(stk * 0.4, stk, prog, eff);
    checkRigidity(`takeoff(${stk},${prog})`);
    if (prog < 0.60) checkPureElbowAndWrist(`takeoff(${stk},${prog})`);
  }
});

test('paddle and pop-up poses clear the surfboard deck without limb or shorts penetration', () => {
  const rider = createRider();
  const meshes = ['Surfer_Skin', 'Boardshorts', 'Rash_Guard'].map(n => rider.root.getObjectByName(n));
  const outline = [
    [-0.975, 0.001], [-0.970, 0.096], [-0.953, 0.123], [-0.91, 0.139], [-0.82, 0.161],
    [-0.70, 0.187], [-0.57, 0.209], [-0.40, 0.231], [-0.23, 0.242], [-0.10, 0.245],
    [0.06, 0.243], [0.20, 0.235], [0.34, 0.219], [0.48, 0.194], [0.60, 0.165],
    [0.71, 0.128], [0.81, 0.087], [0.90, 0.043], [0.95, 0.016], [0.975, 0.001],
  ];
  const boardHalfW = x => {
    if (x < -0.975 || x > 0.975) return 0;
    let i = 1;
    while (i < outline.length - 1 && x > outline[i][0]) i++;
    const [a, b] = outline[i - 1];
    const [c, d] = outline[i];
    return b + (d - b) * (x - a) / (c - a);
  };

  const tmp = new THREE.Vector3();
  // Dense continuous pop-up sweep (prog = 0.00..0.96 step 0.04) across multiple paddle stroke phases
  // ensures no mid-press wrist/finger or knee deck penetration slips between sparse sample points!
  for (let pStep = 0; pStep <= 24; pStep++) {
    const prog = pStep * 0.04;
    const eff = Math.max(0, 1 - prog * 2.5);
    const stk = 1.25 + pStep * 0.12;
    rider.takeoff(1.5, stk, prog, eff);
    rider.skeleton.update();
    for (const mesh of meshes) {
      const count = mesh.geometry.attributes.position.count;
      let worstPen = 0;
      for (let i = 0; i < count; i++) {
        evalSkinnedVertex(mesh, i, tmp);
        const hw = boardHalfW(tmp.x);
        if (hw > 0.02 && Math.abs(tmp.z) < hw - 0.015) {
          const dy = tmp.y - deckHeight(tmp.x, tmp.z);
          if (dy < worstPen) worstPen = dy;
        }
      }
      assert.ok(
        worstPen > -0.010,
        `${mesh.name} penetrated deck by ${(worstPen * 1000).toFixed(1)}mm at takeoff(prog=${prog.toFixed(2)})`,
      );
    }
  }
});

test('planted skinned foot & toe vertices stay grounded on deck with bounded contact & zero drift', () => {
  const rider = createRider();
  const skin = rider.root.getObjectByName('Surfer_Skin');
  assert.ok(skin && skin.isSkinnedMesh);

  // Identify sole/forefoot vertices on Lead (L_Ankle/L_Toe) and Rear (R_Ankle/R_Toe) feet in bind pose
  const pos = skin.geometry.attributes.position;
  const si = skin.geometry.attributes.skinIndex;
  const sw = skin.geometry.attributes.skinWeight;
  const leadSole = [];
  const rearBall = [];
  for (let v = 0; v < pos.count; v++) {
    const y = pos.getY(v);
    if (y > 0.004) continue;
    let wL = 0;
    let wRToe = 0;
    for (let k = 0; k < 4; k++) {
      const bi = si.getComponent(v, k);
      const w = sw.getComponent(v, k);
      if (bi === BONES.L_Ankle || bi === BONES.L_Toe) wL += w;
      if (bi === BONES.R_Toe) wRToe += w;
    }
    if (wL > 0.9) leadSole.push(v);
    if (wRToe > 0.6) rearBall.push(v);
  }
  assert.ok(leadSole.length >= 10, `expected lead sole vertices, got ${leadSole.length}`);
  assert.ok(rearBall.length >= 8, `expected rear forefoot/toe vertices, got ${rearBall.length}`);

  const tmp = new THREE.Vector3();
  const leadAnchor0 = new THREE.Vector3();
  const rearAnchor0 = new THREE.Vector3();

  const poses = [
    [0.0, 0.25, 0.0, 0.25],
    [1.2, 0.50, 0.45, 0.40],
    [2.5, 0.88, -0.55, 0.60],
    [3.5, 0.42, 0.35, 0.36],
    [4.8, 0.92, 0.15, 0.68],
  ];

  for (let idx = 0; idx < poses.length; idx++) {
    const [t, c, turn, bank] = poses[idx];
    rider.update(t, c, turn, bank);
    rider.skeleton.update();

    let minLeadPen = Infinity;
    let leadMinGap = Infinity;
    for (const v of leadSole) {
      evalSkinnedVertex(skin, v, tmp);
      const delta = tmp.y - boardSurfaceY(tmp.x, tmp.z);
      if (delta < minLeadPen) minLeadPen = delta;
      if (Math.abs(delta) < leadMinGap) leadMinGap = Math.abs(delta);
    }
    assert.ok(minLeadPen > -0.008, `Lead foot penetrated deck by ${(minLeadPen * 1000).toFixed(1)}mm at pose ${idx}`);
    assert.ok(leadMinGap < 0.010, `Lead foot floated ${(leadMinGap * 1000).toFixed(1)}mm off deck at pose ${idx}`);

    let minRearPen = Infinity;
    let rearMinGap = Infinity;
    for (const v of rearBall) {
      evalSkinnedVertex(skin, v, tmp);
      const delta = tmp.y - boardSurfaceY(tmp.x, tmp.z);
      if (delta < minRearPen) minRearPen = delta;
      if (Math.abs(delta) < rearMinGap) rearMinGap = Math.abs(delta);
    }
    assert.ok(minRearPen > -0.010, `Rear forefoot penetrated deck by ${(minRearPen * 1000).toFixed(1)}mm at pose ${idx}`);
    assert.ok(rearMinGap < 0.012, `Rear forefoot floated ${(rearMinGap * 1000).toFixed(1)}mm off deck at pose ${idx}`);

    // Verify planted forefoot stays solidly anchored (low drift) across the cycle
    evalSkinnedVertex(skin, leadSole[0], tmp);
    if (idx === 0) leadAnchor0.copy(tmp);
    else assert.ok(tmp.distanceTo(leadAnchor0) < 0.025, `Lead foot drifted ${(tmp.distanceTo(leadAnchor0) * 1000).toFixed(1)}mm`);

    evalSkinnedVertex(skin, rearBall[0], tmp);
    if (idx === 0) rearAnchor0.copy(tmp);
    else assert.ok(tmp.distanceTo(rearAnchor0) < 0.025, `Rear forefoot drifted ${(tmp.distanceTo(rearAnchor0) * 1000).toFixed(1)}mm`);
  }
});

test('surf cycle loop continuity (t=0 matches t=6) and boundary input safety', () => {
  const rider = createRider();
  rider.update(0, 0.5, 0.2, 0.35);
  const q0 = rider.bones.map(b => b.quaternion.clone());
  const p0 = rider.bones[BONES.Hips].position.clone();

  rider.update(6, 0.5, 0.2, 0.35);
  const p6 = rider.bones[BONES.Hips].position;
  assert.ok(p0.distanceTo(p6) < 1e-4, `Hips loop seam ${p0.distanceTo(p6)}`);
  for (let i = 0; i < rider.bones.length; i++) {
    const dot = Math.abs(q0[i].dot(rider.bones[i].quaternion));
    assert.ok(dot > 0.9999, `Bone ${BONE_SPECS[i].name} loop seam dot=${dot}`);
  }

  // Boundary / NaN / extreme values never produce NaN bone transforms
  rider.update(NaN, NaN, Infinity, -Infinity, 5);
  for (const b of rider.bones) {
    assert.ok(
      Number.isFinite(b.position.x) && Number.isFinite(b.position.y) && Number.isFinite(b.position.z) &&
      Number.isFinite(b.quaternion.x) && Number.isFinite(b.quaternion.y) &&
      Number.isFinite(b.quaternion.z) && Number.isFinite(b.quaternion.w),
      `Bone ${b.name} became non-finite on NaN update`,
    );
  }
  rider.takeoff(NaN, -Infinity, 2, -5);
  for (const b of rider.bones) {
    assert.ok(Number.isFinite(b.position.x) && Number.isFinite(b.quaternion.w), `Bone ${b.name} non-finite on takeoff`);
  }

  // paddleWrist export remains valid & finite
  const pw = paddleWrist(1.2, 1, 0.8);
  assert.ok(Number.isFinite(pw.x) && Number.isFinite(pw.y) && Number.isFinite(pw.z));
});

test('cloneRiderRoot rebinds cloned SkinnedMeshes to cloned Bones cleanly', () => {
  const rider = createRider();
  rider.update(1.5, 0.7, -0.3, 0.5);
  const cloned = cloneRiderRoot(rider.root);
  const origBones = new Set(rider.bones);
  let checked = 0;

  cloned.traverse(node => {
    if (node.isSkinnedMesh) {
      checked++;
      for (const b of node.skeleton.bones) {
        assert.ok(!origBones.has(b), `${node.name} clone still references original bone ${b.name}`);
      }
    }
  });
  assert.ok(checked >= 5, `expected >= 5 rebound cloned skinned meshes, got ${checked}`);
});

test('deep tube crouch hinges low and wipeout dynamically unseats both feet off the deck', () => {
  const rider = createRider();
  const vHipsTrim = new THREE.Vector3();
  const vHipsTube = new THREE.Vector3();
  const vChestTube = new THREE.Vector3();

  // Compare normal mid-trim stance vs deep barrel crouch
  rider.update(1.38, 0.35, 0.10, 0.28, 0);
  rider.bones[BONES.Hips].getWorldPosition(vHipsTrim);

  rider.update(2.8, 0.92, 0.10, 0.62, 0);
  rider.bones[BONES.Hips].getWorldPosition(vHipsTube);
  rider.bones[BONES.Chest].getWorldPosition(vChestTube);
  assert.ok(
    vHipsTrim.y - vHipsTube.y > 0.15,
    `Deep tube crouch must drop hips >15cm below trim (got ${((vHipsTrim.y - vHipsTube.y) * 100).toFixed(1)}cm)`,
  );
  const torsoVec = vChestTube.clone().sub(vHipsTube);
  const torsoAngleDeg = Math.atan2(Math.hypot(torsoVec.x, torsoVec.z), torsoVec.y) * 180 / Math.PI;
  assert.ok(
    torsoAngleDeg >= 43 && torsoAngleDeg <= 55,
    `Deep tube crouch must hinge torso forward 43-55 deg (got ${torsoAngleDeg.toFixed(1)} deg)`,
  );
  const rearWristTube = rider.bones[BONES.R_Wrist].getWorldPosition(new THREE.Vector3());
  // Account for 0.62 rad wave face bank: world wave-ward reach = z * cos(bank) - y * sin(bank)
  const waveWallReachZ = rearWristTube.z * Math.cos(0.62) - rearWristTube.y * Math.sin(0.62);
  assert.ok(
    rearWristTube.x < -0.50 && waveWallReachZ < -0.35,
    `Deep tube crouch trailing hand must reach aft & wave-ward into banked barrel wall (got x=${rearWristTube.x.toFixed(3)}, wallZ=${waveWallReachZ.toFixed(3)})`,
  );

  // Verify wipeout genuinely unseats & lifts BOTH ankles off the deck
  rider.update(2.0, 0.60, 0.30, 0.50, 0.95);
  const leadA = rider.bones[BONES.L_Ankle].getWorldPosition(new THREE.Vector3());
  const rearA = rider.bones[BONES.R_Ankle].getWorldPosition(new THREE.Vector3());
  const leadLift = leadA.y - (boardSurfaceY(leadA.x, leadA.z) + 0.082);
  const rearLift = rearA.y - (boardSurfaceY(rearA.x, rearA.z) + 0.082);
  assert.ok(leadLift > 0.15, `Wipeout lead foot must lift >15cm off deck (got ${(leadLift * 100).toFixed(1)}cm)`);
  assert.ok(rearLift > 0.10, `Wipeout rear foot must lift >10cm off deck (got ${(rearLift * 100).toFixed(1)}cm)`);

  // Verify all procedural PBR albedo maps are bound cleanly
  assert.equal(rider.root.getObjectByName('Surfer_Skin')?.material?.map?.name, 'Skin_albedo');
  assert.equal(rider.root.getObjectByName('Eyes')?.material?.map?.name, 'Eye_albedo');
  assert.equal(rider.root.getObjectByName('Rash_Guard')?.material?.map?.name, 'Rash_guard_insignia');
  assert.equal(rider.root.getObjectByName('Boardshorts')?.material?.map?.name, 'Boardshorts_albedo');
  assert.equal(rider.root.getObjectByName('Hair')?.material?.map?.name, 'Hair_albedo');
});
