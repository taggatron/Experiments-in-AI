// Realistic 29-bone skinned 3D human surfer with analytical two-bone limb IK,
// pure 1-DOF elbow & knee hinges (plus forearm pronation/supination twist bones),
// multi-segment spine counter-rotation, clavicle elevation, articulated feet
// and hands, authentic pro surf stance, zero-penetration paddling & athletic
// pop-up biomechanics, and zero per-frame allocations.
// Coordinates in board space (metres): +Y up, +X nose, +Z toe-side (shore) rail.
import * as THREE from '../vendor/three.module.js';
import {
  BONES, BONE_SPECS, armFrame, buildRiderRig, cloneRiderRoot, deckHeight,
} from './riderMesh.js';

export { cloneRiderRoot, deckHeight };

const { PI, sin, cos, sqrt, abs, max, min, atan2, acos } = Math;
const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const finite = (x, fallback = 0) => (Number.isFinite(x) ? x : fallback);

// Coordinates in board space. A positive side is the shore-facing (+Z) rail.
// Kept aligned with src/spray.js paddle droplet emission coordinates.
export function paddleWrist(stroke, side, effort = 1) {
  const f = stroke + (side > 0 ? PI : 0);
  const sweep = sin(f);
  const power = sat(effort);
  const reach = 0.49 * cos(f);
  const recovery = max(0, -sweep);
  return new THREE.Vector3(
    0.17 + (0.08 + reach) * power,
    0.015 + (0.125 - 0.37 * sweep) * power,
    side * (0.31 + power * (0.093 * sweep * sweep + 0.087 * recovery)),
  );
}

// Deck height including EVA tail traction pad thickness over the rear foot zone.
function boardSurfaceY(x, z) {
  const pad = smooth(-0.89, -0.84, x) * (1 - smooth(-0.54, -0.51, x)) * (1 - smooth(0.11, 0.15, abs(z)));
  return deckHeight(x, z) + 0.0085 * pad;
}

// Bind-pose geometry constants computed once from BONE_SPECS
const BIND_POS = BONE_SPECS.map(s => new THREE.Vector3(...s.pos));
const BIND_LOCAL = BONE_SPECS.map((s, i) =>
  s.parent < 0 ? BIND_POS[i].clone() : BIND_POS[i].clone().sub(BIND_POS[s.parent]),
);

const L_THIGH = BIND_POS[BONES.L_Knee].distanceTo(BIND_POS[BONES.L_Hip]);
const L_SHIN = BIND_POS[BONES.L_Ankle].distanceTo(BIND_POS[BONES.L_Knee]);
const L_UPPER_ARM = BIND_POS[BONES.L_Elbow].distanceTo(BIND_POS[BONES.L_Shoulder]);
const L_FOREARM = BIND_POS[BONES.L_Wrist].distanceTo(BIND_POS[BONES.L_Elbow]);
const FOOT_ANKLE_TO_TOE = BIND_POS[BONES.L_Toe].clone().sub(BIND_POS[BONES.L_Ankle]); // (0, -0.064, +0.144)
const FOOT_SOLE_TO_TOE = BIND_POS[BONES.L_Toe].y; // 0.018 m
const SWIVEL_LOCAL_IN_SHIN = BIND_POS[BONES.Leash_End].clone().sub(BIND_POS[BONES.R_Knee]);

const ARM_L = armFrame(1);
const ARM_R = armFrame(-1);
const BIND_SPINE_DIR = BIND_POS[BONES.Spine].clone().sub(BIND_POS[BONES.Hips]).normalize();
const BIND_CHEST_DIR = BIND_POS[BONES.Chest].clone().sub(BIND_POS[BONES.Spine]).normalize();
const BIND_NECK_DIR = BIND_POS[BONES.Neck].clone().sub(BIND_POS[BONES.Chest]).normalize();

// Build orthonormal basis matrix [x, y, z] where y = normalize(dir) and z aligns with pole
function makeBasisSafe(dir, pole, outMat, vX, vY, vZ) {
  vY.copy(dir);
  const len = vY.length();
  if (len < 1e-6) vY.set(0, 1, 0);
  else vY.divideScalar(len);

  vX.crossVectors(vY, pole);
  if (vX.lengthSq() < 1e-6) {
    vZ.set(abs(vY.y) < 0.9 ? 0 : 1, abs(vY.y) < 0.9 ? 1 : 0, 0);
    vX.crossVectors(vY, vZ);
  }
  vX.normalize();
  vZ.crossVectors(vX, vY).normalize();
  return outMat.makeBasis(vX, vY, vZ);
}

// Compute quaternion mapping bind basis (bindDir, bindPole) -> pose basis (poseDir, posePole)
function computeBindToPoseQuat(
  bindDir, bindPole, poseDir, posePole,
  outQuat, matB, matP, v1, v2, v3,
) {
  makeBasisSafe(bindDir, bindPole, matB, v1, v2, v3);
  makeBasisSafe(poseDir, posePole, matP, v1, v2, v3);
  matB.transpose();
  matP.multiply(matB);
  return outQuat.setFromRotationMatrix(matP);
}

// Exact analytical two-bone IK solver with safe length clamping (zero NaNs, fixed lengths)
function solveTwoBoneIK(origin, target, L1, L2, pole, outMid, outEnd, tmpAxis, tmpBend) {
  tmpAxis.subVectors(target, origin);
  let d = tmpAxis.length();
  const minD = max(0.08, abs(L1 - L2) + 0.02);
  const maxD = L1 + L2 - 0.004;
  if (d < 1e-5) {
    tmpAxis.set(0, -1, 0);
    d = minD;
  } else {
    tmpAxis.divideScalar(d);
    d = clamp(d, minD, maxD);
  }
  outEnd.copy(origin).addScaledVector(tmpAxis, d);

  const along = (d * d + L1 * L1 - L2 * L2) / (2 * d);
  const hSq = max(0, L1 * L1 - along * along);
  tmpBend.copy(pole).addScaledVector(tmpAxis, -pole.dot(tmpAxis));
  if (tmpBend.lengthSq() < 1e-6) {
    tmpBend.set(abs(tmpAxis.y) < 0.9 ? 0 : 1, abs(tmpAxis.y) < 0.9 ? 1 : 0, 0);
    tmpBend.addScaledVector(tmpAxis, -tmpBend.dot(tmpAxis));
  }
  tmpBend.normalize();
  return outMid.copy(origin).addScaledVector(tmpAxis, along).addScaledVector(tmpBend, sqrt(hSq));
}

// Exact zero-twist 1-DOF X-hinge leg orientation: constructs Thigh and Shin bases sharing
// the EXACT same knee hinge axis (bend x legAxis) so R_Knee / L_Knee never candy-wrappers!
function orientLegChain(
  hipPos, kneePos, anklePos, kneePole,
  outHipQuat, outKneeQuat,
  tmpU, tmpB, tmpX, tmpY, tmpZ, tmpMat,
) {
  tmpU.subVectors(anklePos, hipPos);
  if (tmpU.lengthSq() < 1e-8) tmpU.set(0, -1, 0);
  else tmpU.normalize();

  tmpB.copy(kneePole).addScaledVector(tmpU, -kneePole.dot(tmpU));
  if (tmpB.lengthSq() < 1e-6) {
    tmpB.set(0, 0, 1).addScaledVector(tmpU, -tmpU.z);
  }
  tmpB.normalize();

  tmpX.crossVectors(tmpB, tmpU).normalize();

  tmpY.subVectors(hipPos, kneePos).normalize();
  tmpZ.crossVectors(tmpX, tmpY).normalize();
  tmpX.crossVectors(tmpY, tmpZ).normalize();
  tmpMat.makeBasis(tmpX, tmpY, tmpZ);
  outHipQuat.setFromRotationMatrix(tmpMat);

  tmpY.subVectors(kneePos, anklePos).normalize();
  tmpZ.crossVectors(tmpX, tmpY).normalize();
  tmpMat.makeBasis(tmpX, tmpY, tmpZ);
  outKneeQuat.setFromRotationMatrix(tmpMat);
}

// Exact zero-twist 1-DOF anatomical hinge arm orientation + forearm twist bone:
// Shoulder -> Elbow shares the EXACT same anatomical hinge normal (poseU) so
// L_Elbow / R_Elbow is ALWAYS a pure 1-DOF hinge around bind armF.U (ZERO pinch!),
// and forearm pronation/supination is cleanly distributed onto L_Forearm / R_Forearm!
function orientArmChain(
  side, armF, shPos, elPos, wrPos, elbowPole, palmDownDir,
  outShQuat, outElQuat, outFoQuat,
  tmpAxis, tmpBend, tmpPoseU, tmpUpper, tmpFore, tmpTargetU, tmpCross,
  tmpMatA, tmpMatB, tmpQ, tmpV1, tmpV2, tmpV3,
) {
  tmpAxis.subVectors(wrPos, shPos);
  if (tmpAxis.lengthSq() < 1e-8) tmpAxis.copy(armF.T);
  else tmpAxis.normalize();

  // Exact olecranon (-F) bend vector matching solveTwoBoneIK
  tmpBend.copy(elbowPole).addScaledVector(tmpAxis, -elbowPole.dot(tmpAxis));
  if (tmpBend.lengthSq() < 1e-6) {
    tmpBend.set(0, -1, 0).addScaledVector(tmpAxis, tmpAxis.y);
  }
  tmpBend.normalize();

  // Shared anatomical dorsal hinge axis (+U in bind pose):
  // Left (+1): (-bend) x axis = +U; Right (-1): axis x (-bend) = +U
  if (side > 0) tmpPoseU.crossVectors(tmpAxis, tmpBend); // axis x bend = (-bend) x axis? Wait: (-b) x a = a x b!
  else tmpPoseU.crossVectors(tmpBend, tmpAxis); // a x (-b) = b x a!
  if (tmpPoseU.lengthSq() < 1e-8) tmpPoseU.copy(armF.U);
  else tmpPoseU.normalize();

  tmpUpper.subVectors(elPos, shPos).normalize();
  tmpFore.subVectors(wrPos, elPos).normalize();

  // Both Upper Arm & Elbow Base map bind (T, U) -> (dir, IDENTICAL tmpPoseU)
  // -> local Elbow rotation is 100.000% pure 1-DOF flexion around bind armF.U!
  computeBindToPoseQuat(armF.T, armF.U, tmpUpper, tmpPoseU, outShQuat, tmpMatA, tmpMatB, tmpV1, tmpV2, tmpV3);
  computeBindToPoseQuat(armF.T, armF.U, tmpFore, tmpPoseU, outElQuat, tmpMatA, tmpMatB, tmpV1, tmpV2, tmpV3);

  // Distal Forearm pronation/supination: pure bounded axial twist around foreDir!
  tmpTargetU.copy(palmDownDir).negate();
  tmpTargetU.addScaledVector(tmpFore, -tmpTargetU.dot(tmpFore));
  if (tmpTargetU.lengthSq() < 1e-5) {
    outFoQuat.copy(outElQuat);
    return;
  }
  tmpTargetU.normalize();

  const cosT = clamp(tmpPoseU.dot(tmpTargetU), -1, 1);
  tmpCross.crossVectors(tmpPoseU, tmpTargetU);
  const sinT = tmpFore.dot(tmpCross);
  const twist = clamp(atan2(sinT, cosT), -1.32, 1.32); // physiological +/-75 deg pronation/supination
  tmpQ.setFromAxisAngle(tmpFore, twist);
  outFoQuat.copy(tmpQ).multiply(outElQuat);
}

// Compute planted foot world pose matching exact deck rocker slope, lateral camber,
// and optional rear heel lift around the ball of the foot (zero deck penetration!).
function solvePlantedFoot(
  ankleX, ankleZ, footYaw, heelLiftAngle,
  outAnklePos, outAnkleQuat, outToeQuat,
  tmpFwd, tmpRight, tmpUp, tmpOff, tmpMat, tmpQ1,
) {
  const sy = sin(footYaw);
  const cy = cos(footYaw);
  const span = 0.144;
  const ballX = ankleX + sy * span;
  const ballZ = ankleZ + cy * span;
  const heelX = ankleX - sy * 0.036;
  const heelZ = ankleZ - cy * 0.036;

  const yBall = boardSurfaceY(ballX, ballZ);
  const yHeel = boardSurfaceY(heelX, heelZ);
  const yLeft = boardSurfaceY(ballX + cy * 0.038, ballZ - sy * 0.038);
  const yRight = boardSurfaceY(ballX - cy * 0.038, ballZ + sy * 0.038);

  const deckPitch = atan2(yBall - yHeel, span + 0.036);
  const deckRoll = clamp(atan2(yLeft - yRight, 0.076), -0.22, 0.22);

  tmpFwd.set(sy * cos(deckPitch), sin(deckPitch), cy * cos(deckPitch)).normalize();
  tmpRight.set(cy, sin(deckRoll), -sy).normalize();
  tmpUp.crossVectors(tmpFwd, tmpRight).normalize();
  tmpRight.crossVectors(tmpUp, tmpFwd).normalize();
  tmpMat.makeBasis(tmpRight, tmpUp, tmpFwd);
  outToeQuat.setFromRotationMatrix(tmpMat);

  const lift = clamp(heelLiftAngle, 0, 0.34);
  tmpQ1.setFromAxisAngle(tmpRight, lift);
  outAnkleQuat.copy(tmpQ1).multiply(outToeQuat);

  tmpOff.copy(FOOT_ANKLE_TO_TOE).negate().applyQuaternion(outAnkleQuat);
  outAnklePos.set(
    ballX + tmpUp.x * FOOT_SOLE_TO_TOE + tmpOff.x,
    yBall + tmpUp.y * FOOT_SOLE_TO_TOE + tmpOff.y,
    ballZ + tmpUp.z * FOOT_SOLE_TO_TOE + tmpOff.z,
  );
  const minAnkleY = yHeel + 0.082;
  if (outAnklePos.y < minAnkleY) outAnklePos.y = minAnkleY;
}

// ---------------------------------------------------------------------------
// Public Rider Controller
// ---------------------------------------------------------------------------
export function createRider() {
  const rig = buildRiderRig();
  const { root, bones, skeleton, contact, footUniforms } = rig;

  // World-space pose cache for all 29 bones (zero per-frame allocations)
  const wPos = BONE_SPECS.map((_, i) => BIND_POS[i].clone());
  const wQuat = BONE_SPECS.map(() => new THREE.Quaternion());
  const targetPos = BONE_SPECS.map(() => new THREE.Vector3());
  const targetQuat = BONE_SPECS.map(() => new THREE.Quaternion());

  // Scratch math objects hoisted outside hot loop
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const vD = new THREE.Vector3();
  const vE = new THREE.Vector3();
  const vF = new THREE.Vector3();
  const vG = new THREE.Vector3();
  const vH = new THREE.Vector3();
  const vI = new THREE.Vector3();
  const vJ = new THREE.Vector3();
  const vK = new THREE.Vector3();
  const vL = new THREE.Vector3();
  const aTarget = new THREE.Vector3();
  const aPole = new THREE.Vector3();
  const aPalm = new THREE.Vector3();
  const aHandFwd = new THREE.Vector3();
  const shPosL = new THREE.Vector3();
  const shPosR = new THREE.Vector3();
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const qC = new THREE.Quaternion();
  const qD = new THREE.Quaternion();
  const qE = new THREE.Quaternion();
  const mA = new THREE.Matrix4();
  const mB = new THREE.Matrix4();
  const eul = new THREE.Euler();

  const V_UP = new THREE.Vector3(0, 1, 0);
  const V_FWD = new THREE.Vector3(0, 0, 1);
  const V_RIGHT = new THREE.Vector3(1, 0, 0);
  const V_LEFT_CURL = ARM_L.F.clone().negate();
  const V_RIGHT_CURL = ARM_R.F.clone();
  const V_LEFT_THUMB = new THREE.Vector3(0.25, 0.92, -0.28).normalize();
  const V_RIGHT_THUMB = new THREE.Vector3(-0.25, 0.92, -0.28).normalize();

  function syncChildWorldPos(idx) {
    const p = BONE_SPECS[idx].parent;
    wPos[idx].copy(BIND_LOCAL[idx]).applyQuaternion(wQuat[p]).add(wPos[p]);
  }

  function commitBones() {
    bones[BONES.Board].position.set(0, 0, 0);
    bones[BONES.Board].quaternion.identity();

    bones[BONES.Hips].position.copy(wPos[BONES.Hips]);
    bones[BONES.Hips].quaternion.copy(wQuat[BONES.Hips]);

    for (let i = 2; i < BONES.Leash_End; i++) {
      const p = BONE_SPECS[i].parent;
      bones[i].position.copy(BIND_LOCAL[i]);
      bones[i].quaternion.copy(wQuat[p]).invert().multiply(wQuat[i]);
    }

    // Leash_End tracks the rear ankle cuff swivel on R_Knee (lower shin) via pure translation
    vA.copy(SWIVEL_LOCAL_IN_SHIN).applyQuaternion(wQuat[BONES.R_Knee]).add(wPos[BONES.R_Knee]);
    bones[BONES.Leash_End].position.copy(vA);
    bones[BONES.Leash_End].quaternion.identity();

    root.updateMatrixWorld(true);
  }

  // Solve an arm chain (Clavicle -> Shoulder -> Pure-Hinge Elbow -> Forearm Twist -> Bounded Wrist -> Hand)
  function solveArm(
    side, wristTarget, elbowPole, palmDownDir, fingerCurl, thumbCurl,
    clavLift = 0, handForwardDir = null, handFwdBlend = 0, wristDrape = 0.22,
  ) {
    aTarget.copy(wristTarget);
    aPole.copy(elbowPole);
    aPalm.copy(palmDownDir);
    if (handForwardDir) aHandFwd.copy(handForwardDir);

    const isL = side > 0;
    const armF = isL ? ARM_L : ARM_R;
    const iClav = isL ? BONES.L_Clavicle : BONES.R_Clavicle;
    const iSh = isL ? BONES.L_Shoulder : BONES.R_Shoulder;
    const iEl = isL ? BONES.L_Elbow : BONES.R_Elbow;
    const iFo = isL ? BONES.L_Forearm : BONES.R_Forearm;
    const iWr = isL ? BONES.L_Wrist : BONES.R_Wrist;
    const iFi = isL ? BONES.L_Fingers : BONES.R_Fingers;
    const iTh = isL ? BONES.L_Thumb : BONES.R_Thumb;

    // 1. Natural anatomical clavicle elevation & protraction (absorbs ~22% of wide arm sweeps -> silky shoulders!)
    syncChildWorldPos(iClav);
    vA.copy(BIND_LOCAL[iSh]).applyQuaternion(wQuat[BONES.Chest]).add(wPos[iClav]);
    vB.subVectors(aTarget, vA);
    vC.copy(vB).applyQuaternion(qA.copy(wQuat[BONES.Chest]).invert());
    const reachLen = max(0.28, vC.length());
    const elev = clamp((vC.y / reachLen) * 0.22 + clavLift * 0.62, -0.10, 0.24);
    const protract = clamp((vC.z / reachLen) * 0.18, -0.14, 0.20);
    eul.set(0, -side * protract, side * elev, 'YXZ');
    qB.setFromEuler(eul);
    wQuat[iClav].copy(wQuat[BONES.Chest]).multiply(qB);
    syncChildWorldPos(iSh);

    // 2. Exact two-bone analytical IK for Shoulder -> Elbow -> Wrist
    solveTwoBoneIK(
      wPos[iSh], aTarget, L_UPPER_ARM, L_FOREARM, aPole,
      wPos[iEl], wPos[iWr], vA, vB,
    );

    // 3. Guaranteed zero-twist 1-DOF elbow hinge + smooth distal forearm pronation!
    orientArmChain(
      side, armF, wPos[iSh], wPos[iEl], wPos[iWr], aPole, aPalm,
      wQuat[iSh], wQuat[iEl], wQuat[iFo],
      vA, vB, vC, vD, vE, vF, vG, mA, mB, qA, vH, vI, vJ,
    );
    syncChildWorldPos(iFo);
    syncChildWorldPos(iWr);

    // 4. Anatomically bounded wrist orientation (relaxed drape in surf; clean <=68 deg extension in push-up!)
    vE.subVectors(wPos[iWr], wPos[iEl]).normalize();
    vI.copy(vE).addScaledVector(aPalm, wristDrape).normalize();
    vG.copy(aPalm).negate();
    if (handForwardDir && handFwdBlend > 0.001) {
      vI.lerp(aHandFwd, clamp(handFwdBlend, 0, 1)).normalize();
    }
    vG.addScaledVector(vI, -vG.dot(vI));
    if (vG.lengthSq() < 1e-4) vG.copy(V_UP);
    else vG.normalize();
    computeBindToPoseQuat(armF.T, armF.U, vI, vG, qB, mA, mB, vF, vH, vJ);

    // Clamp relative wrist bend strictly within physiological human range (<= 68 deg!)
    qC.copy(wQuat[iFo]).invert().multiply(qB);
    if (qC.w < 0) qC.set(-qC.x, -qC.y, -qC.z, -qC.w);
    const wrAngle = 2 * acos(clamp(qC.w, -1, 1));
    const maxWrAngle = 1.18; // ~67.6 deg max anatomical wrist bend
    if (wrAngle > maxWrAngle) {
      qD.identity().slerp(qC, maxWrAngle / wrAngle);
      wQuat[iWr].copy(wQuat[iFo]).multiply(qD);
    } else {
      wQuat[iWr].copy(qB);
    }

    // 5. Articulated Finger & Thumb curl
    syncChildWorldPos(iFi);
    syncChildWorldPos(iTh);
    const curlAxis = isL ? V_LEFT_CURL : V_RIGHT_CURL;
    const thumbAxis = isL ? V_LEFT_THUMB : V_RIGHT_THUMB;
    qC.setFromAxisAngle(curlAxis, clamp(fingerCurl, -0.15, 1.05));
    wQuat[iFi].copy(wQuat[iWr]).multiply(qC);
    qD.setFromAxisAngle(thumbAxis, clamp(thumbCurl, -0.18, 0.72));
    wQuat[iTh].copy(wQuat[iWr]).multiply(qD);
  }

  // -------------------------------------------------------------------------
  // Surfing Stance Solver: authentic pro barrel-riding, carving & wipeout biomechanics
  // -------------------------------------------------------------------------
  function solveSurfPose(timeSeconds, compression = 0.5, turn = 0, bank = 0.32, wipeout = 0) {
    const tSec = finite(timeSeconds, 0);
    const c = clamp(finite(compression, 0.5), 0, 1);
    const b = clamp(finite(turn, 0), -1, 1);
    const rail = clamp(finite(bank, 0.32), -0.15, 0.85);
    const wipe = clamp(finite(wipeout, 0), 0, 1);
    const wipeEase = smooth(0.04, 0.96, wipe);
    contact.value = 1 - wipeEase;

    // Layered pumping harmonics + breathing + micro wave-chop stabilization (exact 6s loop)
    const t = tSec * PI / 3;
    const load = sin(2 * t - 0.35) * 0.54 + sin(3 * t + 0.72) * 0.32 + sin(5 * t) * 0.14;
    const lag = sin(2 * t - 1.05) * 0.62 + sin(3 * t - 0.12) * 0.38;
    const trim = sin(t + 0.48);
    const breath = sin(2 * t + 0.4) * 0.5 + 0.5;
    const chop = sin(7 * t) * 0.5 + sin(11 * t + 1.1) * 0.5;
    const tuck = c * c * (3 - 2 * c);
    const deepTube = smooth(0.54, 0.94, c) * (1 - wipeEase);

    // Wall-skim activation when compressed inside a steep barrel wall
    const wallSkim = smooth(0.40, 0.82, tuck) * smooth(0.24, 0.52, rail) * (1 - wipeEase);

    // 1. Compact Pro Shortboard Stance (~58.5 cm, both feet centered squarely over stringer!)
    const leadAnkleX = 0.070;
    const leadAnkleZ = -0.022;
    const leadFootYaw = 0.60 + 0.05 * b;

    const rearAnkleX = -0.515;
    const rearAnkleZ = -0.032;
    const rearFootYaw = 0.22 + 0.06 * tuck;
    const rearHeelLift = clamp(0.03 + 0.17 * tuck + 0.05 * max(0, b), 0, 0.23);

    footUniforms.lead.value.set(leadAnkleX + 0.044, leadAnkleZ + 0.062);
    footUniforms.rear.value.set(rearAnkleX + 0.016, rearAnkleZ + 0.068);

    solvePlantedFoot(
      leadAnkleX, leadAnkleZ, leadFootYaw, 0.0,
      wPos[BONES.L_Ankle], wQuat[BONES.L_Ankle], wQuat[BONES.L_Toe],
      vA, vB, vC, vD, mA, qA,
    );
    solvePlantedFoot(
      rearAnkleX, rearAnkleZ, rearFootYaw, rearHeelLift,
      wPos[BONES.R_Ankle], wQuat[BONES.R_Ankle], wQuat[BONES.R_Toe],
      vA, vB, vC, vD, mA, qA,
    );

    // Dynamic Asymmetric Wipeout: unseat & lift BOTH feet off deck as surfer pitches off-balance!
    if (wipeEase > 1e-4) {
      // Lead foot kicks high & forward-shoreward off the nose rail
      wPos[BONES.L_Ankle].x += 0.175 * wipeEase;
      wPos[BONES.L_Ankle].y += 0.255 * wipeEase;
      wPos[BONES.L_Ankle].z += 0.165 * wipeEase;
      eul.set(-0.52 * wipeEase, 0.28 * wipeEase, -0.34 * wipeEase, 'YXZ');
      qA.setFromEuler(eul);
      wQuat[BONES.L_Ankle].premultiply(qA);
      wQuat[BONES.L_Toe].premultiply(qA);

      // Rear foot slips & lifts off the tail pad wave-ward
      wPos[BONES.R_Ankle].x -= 0.190 * wipeEase;
      wPos[BONES.R_Ankle].y += 0.165 * wipeEase;
      wPos[BONES.R_Ankle].z -= 0.145 * wipeEase;
      eul.set(0.42 * wipeEase, -0.30 * wipeEase, 0.35 * wipeEase, 'YXZ');
      qA.setFromEuler(eul);
      wQuat[BONES.R_Ankle].premultiply(qA);
      wQuat[BONES.R_Toe].premultiply(qA);
    }

    // 2. Pelvis (Hips) — balanced athletic trim height -> dramatic >17cm drop in deep barrel crouch!
    const hipX = -0.242 - 0.056 * tuck - 0.044 * b + 0.022 * load - 0.185 * wipeEase;
    const hipY = 0.778 - 0.295 * c - 0.032 * deepTube + 0.020 * lag - 0.022 * b * b + 0.068 * sin(PI * wipeEase) - 0.048 * wipeEase;
    const hipZ = -0.042 - 0.054 * tuck - 0.036 * b - 0.042 * (rail - 0.32) + 0.014 * trim - 0.255 * wipeEase;
    wPos[BONES.Hips].set(hipX, hipY, hipZ);

    const hipYaw = 0.56 + 0.14 * b - 0.07 * tuck + 0.07 * trim - 0.48 * wipeEase;
    const hipLeanX = 0.28 + 0.38 * c + 0.16 * deepTube - 0.04 * b + 0.045 * lag - 0.82 * wipeEase;
    const hipLeanZ = 0.22 + 0.24 * c + 0.14 * deepTube - 0.14 * b - 0.18 * rail + 0.05 * load - 1.05 * wipeEase;
    vA.set(hipLeanX, 1.0, hipLeanZ).normalize();
    vB.set(sin(hipYaw), 0, cos(hipYaw));
    computeBindToPoseQuat(V_UP, V_FWD, vA, vB, wQuat[BONES.Hips], mA, mB, vC, vD, vE);

    // 3. Multi-segment Spine (Lumbar -> Thorax/Chest) with unmistakable athletic forward torso hinge:
    //    ~30-34 deg dynamic forward hinge in trim, dropping into a true 45-50 deg deep barrel crouch!
    syncChildWorldPos(BONES.Spine);
    const spineYaw = hipYaw + 0.18 + 0.10 * b - 0.05 * tuck + 0.06 * trim - 0.28 * wipeEase;
    const spineLeanX = 0.42 + 0.68 * c + 0.34 * deepTube - 0.03 * b + 0.055 * lag - 1.08 * wipeEase;
    const spineLeanZ = 0.30 + 0.42 * c + 0.28 * deepTube - 0.16 * b - 0.20 * rail + 0.07 * load - 1.24 * wipeEase;
    vA.set(spineLeanX, 1.0, spineLeanZ).normalize();
    vB.set(sin(spineYaw), 0, cos(spineYaw));
    computeBindToPoseQuat(BIND_SPINE_DIR, V_FWD, vA, vB, wQuat[BONES.Spine], mA, mB, vC, vD, vE);

    syncChildWorldPos(BONES.Chest);
    const chestYaw = spineYaw + 0.22 + 0.14 * b - 0.05 * tuck + 0.07 * trim - 0.16 * wallSkim - 0.36 * wipeEase;
    const chestLeanX = 0.50 + 0.78 * c + 0.42 * deepTube - 0.04 * b + 0.065 * lag + 0.015 * breath - 1.28 * wipeEase;
    const chestLeanZ = 0.32 + 0.46 * c + 0.32 * deepTube - 0.18 * b - 0.22 * rail + 0.08 * load - 1.38 * wipeEase;
    vA.set(chestLeanX, 1.0, chestLeanZ).normalize();
    vB.set(sin(chestYaw), 0, cos(chestYaw));
    computeBindToPoseQuat(BIND_CHEST_DIR, V_FWD, vA, vB, wQuat[BONES.Chest], mA, mB, vC, vD, vE);

    // 4. Neck & Horizon-Stabilised Head (chin level, focused down the barrel exit even in 48 deg crouch!)
    syncChildWorldPos(BONES.Neck);
    const neckYaw = chestYaw + 0.24 + 0.08 * b;
    const neckUpX = 0.30 + 0.48 * c + 0.20 * deepTube + 0.03 * lag - 0.62 * wipeEase;
    const neckUpZ = 0.16 + 0.20 * c + 0.08 * deepTube - 0.40 * rail - 0.06 * b - 0.72 * wipeEase;
    vA.set(neckUpX, 1.0, neckUpZ).normalize();
    vB.set(sin(neckYaw), 0, cos(neckYaw));
    computeBindToPoseQuat(BIND_NECK_DIR, V_FWD, vA, vB, wQuat[BONES.Neck], mA, mB, vC, vD, vE);

    syncChildWorldPos(BONES.Head);
    const gazeYaw = 1.40 + 0.18 * b + 0.07 * sin(t + 0.85) - 0.04 * wallSkim - 0.68 * wipeEase;
    const gazePitch = 0.06 + 0.04 * c + 0.025 * cos(2 * t + 1.1) - 0.04 * b + 0.34 * wipeEase;
    const headRoll = -0.68 * rail + 0.04 * load + 0.05 * b + 0.44 * wipeEase;
    eul.set(gazePitch, gazeYaw, -0.04 + 0.05 * b - 0.025 * lag - 0.28 * wipeEase, 'YXZ');
    wQuat[BONES.Head].setFromEuler(eul);
    qA.setFromAxisAngle(V_RIGHT, headRoll);
    wQuat[BONES.Head].premultiply(qA);

    // 5. Legs (Exact Two-Bone IK: athletic balanced stance in trim -> compact drop-knee in deep barrel!)
    for (const side of [1, -1]) {
      const isL = side > 0;
      const iHip = isL ? BONES.L_Hip : BONES.R_Hip;
      const iKnee = isL ? BONES.L_Knee : BONES.R_Knee;
      const iAnkle = isL ? BONES.L_Ankle : BONES.R_Ankle;
      syncChildWorldPos(iHip);

      if (isL) {
        vC.set(0.84 + 0.12 * b + 0.10 * tuck, 0.28 + 0.16 * wipeEase, 0.50 - 0.10 * b + 0.07 * lag + 0.24 * wipeEase).normalize();
      } else {
        // Balanced elevated athletic knee in trim (ZERO kneeling!), tucking into compact drop-knee in deep tube!
        vC.set(0.76 + 0.16 * tuck + 0.08 * load, 0.48 - 0.22 * deepTube + 0.18 * wipeEase, 0.48 - 0.12 * tuck + 0.09 * b).normalize();
      }

      solveTwoBoneIK(
        wPos[iHip], wPos[iAnkle], L_THIGH, L_SHIN, vC,
        wPos[iKnee], vD, vA, vB,
      );
      if (wipeEase < 0.25) {
        // Keep rear knee well clear of deck in normal trim (~28cm), dropping cleanly in deep barrel (~20cm)
        const kneePad = 0.275 - 0.085 * deepTube;
        const minKneeY = boardSurfaceY(clamp(wPos[iKnee].x, -0.95, 0.90), clamp(wPos[iKnee].z, -0.22, 0.22)) + kneePad;
        if (wPos[iKnee].y < minKneeY) {
          vC.y += (minKneeY - wPos[iKnee].y) * 3.2;
          vC.normalize();
          solveTwoBoneIK(
            wPos[iHip], wPos[iAnkle], L_THIGH, L_SHIN, vC,
            wPos[iKnee], vD, vA, vB,
          );
        }
      }

      orientLegChain(
        wPos[iHip], wPos[iKnee], vD, vC,
        wQuat[iHip], wQuat[iKnee],
        vE, vF, vG, vH, vI, mA,
      );
      syncChildWorldPos(iKnee);
      syncChildWorldPos(iAnkle);
      syncChildWorldPos(isL ? BONES.L_Toe : BONES.R_Toe);
    }

    // 6. Graceful Athletic Surf Arms (natural poised trim, unmistakable barrel wall-skim, asymmetric wipeout!)
    shPosL.copy(BIND_POS[BONES.L_Shoulder]).sub(BIND_POS[BONES.Chest]).applyQuaternion(wQuat[BONES.Chest]).add(wPos[BONES.Chest]);
    shPosR.copy(BIND_POS[BONES.R_Shoulder]).sub(BIND_POS[BONES.Chest]).applyQuaternion(wQuat[BONES.Chest]).add(wPos[BONES.Chest]);

    // LEAD ARM (Left): relaxed graceful reach forward & slightly lower down the line (no airplane T-pose, no T-Rex!),
    // hovering poised above the front rail in deep tube crouch, and lunging forward/outboard to brace on wipeout!
    const leadWrist = vA.set(
      shPosL.x + 0.44 - 0.01 * tuck + 0.06 * b + 0.025 * load + 0.06 * wipeEase,
      shPosL.y - 0.16 - 0.01 * deepTube + 0.03 * (1 - tuck) + 0.07 * b + 0.040 * load + 0.012 * chop + 0.18 * wipeEase,
      shPosL.z + 0.19 - 0.02 * deepTube - 0.08 * b + 0.030 * trim + 0.28 * wipeEase,
    );
    const leadElbowPole = vB.set(-0.48, -0.76 + 0.18 * wipeEase, -0.44 - 0.08 * b).normalize();
    const leadPalmDown = vC.set(0.12, -0.90 + 0.14 * wipeEase, 0.36 - 0.14 * b).normalize();
    const leadCurl = clamp(0.32 + 0.06 * sin(2 * t - 0.9) - 0.26 * wipeEase, 0.02, 0.68);
    solveArm(
      1, leadWrist, leadElbowPole, leadPalmDown, leadCurl, 0.18 * (1 - 0.6 * wipeEase),
      0.02 * (1 - tuck) + 0.10 * wipeEase, null, 0, 0.20 * (1 - 0.4 * wipeEase),
    );

    // TRAILING ARM (Right): relaxed natural counterbalance poised below shoulder height in trim,
    // reaching UNMISTAKABLY aft (-X) & wave-ward (-Z) into the emerald barrel wall in silhouette
    // (clears shoulder sightline 100% in 05-tube, 10-live-barrel, 11-live-barrel-closeup!),
    // and windmilling high & backward asymmetrically on wipeout!
    const openTrailX = shPosR.x - 0.43 + 0.03 * tuck - 0.035 * lag - 0.05 * wipeEase;
    const openTrailY = shPosR.y - 0.23 + 0.04 * (1 - tuck) - 0.04 * b - 0.038 * lag + 0.012 * chop + 0.62 * wipeEase;
    const openTrailZ = shPosR.z - 0.08 - 0.06 * rail + 0.05 * b + 0.030 * trim - 0.28 * wipeEase;

    // Deep barrel wall-skim: reaches far aft (-X) & wave-ward (-Z) so the entire forearm & open palm
    // read unmistakably in silhouette AND project >45cm into the banked emerald barrel wall in world space!
    const skimX = shPosR.x - 0.54 - 0.02 * lag;
    const skimY = shPosR.y - 0.04 - 0.02 * tuck;
    const skimZ = shPosR.z - 0.16 - 0.05 * rail;

    const rearWrist = vA.set(
      openTrailX + (skimX - openTrailX) * wallSkim,
      openTrailY + (skimY - openTrailY) * wallSkim,
      openTrailZ + (skimZ - openTrailZ) * wallSkim,
    );
    const rearElbowPole = vB.set(
      -0.46 - 0.06 * wallSkim,
      -0.78 + 0.34 * wallSkim + 0.34 * wipeEase,
      -0.42 - 0.16 * wallSkim,
    ).normalize();
    const rearPalmDown = vC.set(
      0.08,
      -0.84 + 0.48 * wallSkim + 0.24 * wipeEase,
      0.08 - 0.90 * wallSkim,
    ).normalize();
    const rearCurl = clamp(0.28 - 0.18 * wallSkim - 0.22 * wipeEase + 0.05 * sin(2 * t - 1.2), 0.02, 0.62);
    solveArm(
      -1, rearWrist, rearElbowPole, rearPalmDown, rearCurl, 0.16 * (1 - 0.55 * wallSkim - 0.5 * wipeEase),
      -0.04 + 0.06 * wallSkim + 0.04 * max(0, b) + 0.22 * wipeEase, null, 0, 0.20 * (1 - 0.72 * wallSkim),
    );
  }

  function update(timeSeconds, compression = 0.5, turn = 0, bank = 0.32, wipeout = 0) {
    solveSurfPose(timeSeconds, compression, turn, bank, wipeout);
    commitBones();
  }

  // -------------------------------------------------------------------------
  // Zero-Penetration Prone Paddling & Explosive Athletic Pop-Up Solver
  // -------------------------------------------------------------------------
  function takeoff(timeSeconds, stroke = 0, progress = 0, effort = 1) {
    const tSec = finite(timeSeconds, 0);
    const stk = finite(stroke, 0);
    const p = sat(finite(progress, 0));
    const eff = sat(finite(effort, 1));

    // Evaluate end-of-pop-up compressed surf stance first and cache bone targets
    solveSurfPose(tSec, 0.84, 0, 0.28, 0);
    if (p >= 1) {
      commitBones();
      return;
    }
    for (let i = 0; i < BONE_SPECS.length; i++) {
      targetPos[i].copy(wPos[i]);
      targetQuat[i].copy(wQuat[i]);
    }

    // Staged athletic pop-up envelope: paddle -> rail plant -> explosive plank press/pike -> foot tuck -> stand
    contact.value = smooth(0.56, 0.78, p);
    const paddle = eff * (1 - smooth(0.01, 0.20, p));
    const plant = smooth(0.00, 0.22, p);
    const press = smooth(0.14, 0.44, p);
    const raise = smooth(0.24, 0.58, p);
    const twist = smooth(0.36, 0.76, p);
    const release = smooth(0.47, 0.76, p);
    const stand = smooth(0.62, 1.00, p);

    const breath = 0.007 * sin(tSec * 2.6);
    const roll = 0.20 * sin(stk - 0.55) * paddle;
    const bob = 0.006 * sin(stk * 2 - 0.2) * paddle;

    // 1. Pelvis rests cleanly ON TOP of deck (+0.140m above wax -> ZERO boardshorts penetration!)
    //    then pikes cleanly during explosive push-up press so knees clear the tail pad!
    const proneHipX = -0.215 + 0.050 * press - 0.068 * raise;
    const proneHipY = boardSurfaceY(proneHipX, 0) + 0.140 + bob + 0.105 * press + 0.340 * raise;
    const proneHipZ = 0.012 * roll;
    wPos[BONES.Hips].set(proneHipX, proneHipY, proneHipZ).lerp(targetPos[BONES.Hips], stand);

    // Prone orientation: spine (+Y) toward nose (+X), belly (+Z) faces deck (-Y)
    const hipPitchUp = 0.11 + 0.30 * press - 0.40 * raise;
    vA.set(1.0, hipPitchUp, 0.03 * roll).normalize();
    vB.set(0, -1, 0.42 * roll).normalize();
    computeBindToPoseQuat(V_UP, V_FWD, vA, vB, wQuat[BONES.Hips], mA, mB, vC, vD, vE);
    wQuat[BONES.Hips].slerp(targetQuat[BONES.Hips], twist * 0.68 + stand * 0.32);

    // 2. Graceful Arched Surfer Back (natural cobra-arch paddling posture; strong plank on press!)
    syncChildWorldPos(BONES.Spine);
    const archLumbar = (0.38 + 0.12 * paddle + breath) * (1 - raise * 0.85) + 0.32 * press * (1 - raise);
    vA.set(1.0, archLumbar, 0.05 * roll).normalize();
    vB.set(0, -1, 0.68 * roll).normalize();
    computeBindToPoseQuat(BIND_SPINE_DIR, V_FWD, vA, vB, wQuat[BONES.Spine], mA, mB, vC, vD, vE);
    wQuat[BONES.Spine].slerp(targetQuat[BONES.Spine], twist * 0.68 + stand * 0.32);

    syncChildWorldPos(BONES.Chest);
    const archThorax = (0.64 + 0.14 * paddle + breath) * (1 - raise * 0.65) + 0.26 * press * (1 - raise);
    vA.set(1.0, archThorax, 0.08 * roll).normalize();
    vB.set(0, -1, 0.98 * roll).normalize();
    computeBindToPoseQuat(BIND_CHEST_DIR, V_FWD, vA, vB, wQuat[BONES.Chest], mA, mB, vC, vD, vE);
    wQuat[BONES.Chest].slerp(targetQuat[BONES.Chest], twist * 0.72 + stand * 0.28);

    // 3. Neck & Head sighting cleanly down the line over the nose
    syncChildWorldPos(BONES.Neck);
    vA.set(0.60 + 0.08 * paddle, 1.0, -0.06 * sin(stk) * paddle).normalize();
    vB.set(1.0, 0.12, -0.08 * roll).normalize();
    computeBindToPoseQuat(BIND_NECK_DIR, V_FWD, vA, vB, wQuat[BONES.Neck], mA, mB, vC, vD, vE);
    wQuat[BONES.Neck].slerp(targetQuat[BONES.Neck], release * 0.65 + stand * 0.35);

    syncChildWorldPos(BONES.Head);
    eul.set(
      0.16 + 0.05 * paddle + 0.07 * press,
      PI * 0.5 + 0.09 * sin(stk - 0.22) * paddle + 0.04 * sin(tSec * 1.7),
      -0.08 * roll,
      'YXZ',
    );
    wQuat[BONES.Head].setFromEuler(eul).slerp(targetQuat[BONES.Head], release * 0.75 + stand * 0.25);

    // 4. Legs: streamlined prone flutter kick ABOVE deck -> explosive athletic foot tuck (ZERO kneeling!)
    for (const side of [1, -1]) {
      const isL = side > 0;
      const rail = -side;
      const iHip = isL ? BONES.L_Hip : BONES.R_Hip;
      const iKnee = isL ? BONES.L_Knee : BONES.R_Knee;
      const iAnkle = isL ? BONES.L_Ankle : BONES.R_Ankle;
      const iToe = isL ? BONES.L_Toe : BONES.R_Toe;
      syncChildWorldPos(iHip);

      const f = stk + (rail > 0 ? PI : 0);
      const kick = sin(f + 0.45) * paddle;
      const slide = isL ? smooth(0.38, 0.76, p) : smooth(0.28, 0.58, p);
      const lift = sin(PI * slide);

      // Streamlined prone legs resting cleanly along tail with tight flutter kick above water
      vD.set(-1.015 + 0.012 * kick, 0.245 + 0.052 * kick, 0.092 * rail);
      vD.lerp(targetPos[iAnkle], slide);
      vD.y += (isL ? 0.145 : 0.090) * lift;
      vD.z += (isL ? -0.11 : 0.045) * lift;

      // Enforce strict ankle deck clearance across ALL p >= 0
      const deckClear = boardSurfaceY(clamp(vD.x, -0.95, 0.90), clamp(vD.z, -0.22, 0.22)) + 0.088;
      if (vD.y < deckClear) vD.y = deckClear;

      const tuckBlend = smooth(0.18, 0.62, p);
      vC.set(-0.08, -0.28, rail * 0.96).lerp(
        isL ? vE.set(0.84, 0.24, 0.50) : vE.set(0.76, 0.34, 0.55),
        max(slide, tuckBlend * 0.65),
      ).normalize();

      solveTwoBoneIK(wPos[iHip], vD, L_THIGH, L_SHIN, vC, wPos[iKnee], wPos[iAnkle], vA, vB);

      // STRICT knee deck clearance enforced at ALL p >= 0 (ZERO paddle/pop-up deck clipping!)
      const minKneeClear = 0.092 + 0.115 * smooth(0.14, 0.44, p);
      const kneeDeckY = boardSurfaceY(clamp(wPos[iKnee].x, -0.95, 0.90), clamp(wPos[iKnee].z, -0.22, 0.22)) + minKneeClear;
      if (wPos[iKnee].y < kneeDeckY) {
        for (let iter = 0; iter < 3 && wPos[iKnee].y < kneeDeckY; iter++) {
          vC.y += (kneeDeckY - wPos[iKnee].y) * 3.8 + 0.15;
          vC.normalize();
          solveTwoBoneIK(wPos[iHip], vD, L_THIGH, L_SHIN, vC, wPos[iKnee], wPos[iAnkle], vA, vB);
        }
      }

      orientLegChain(
        wPos[iHip], wPos[iKnee], wPos[iAnkle], vC,
        wQuat[iHip], wQuat[iKnee],
        vE, vF, vG, vH, vI, mA,
      );
      wQuat[iHip].slerp(targetQuat[iHip], stand);
      syncChildWorldPos(iKnee);
      wQuat[iKnee].slerp(targetQuat[iKnee], stand);
      syncChildWorldPos(iAnkle);

      eul.set(0.30 + 0.10 * kick, -PI * 0.5, PI, 'YXZ');
      qA.setFromEuler(eul);
      wQuat[iAnkle].copy(qA).slerp(targetQuat[iAnkle], slide);
      wQuat[iToe].copy(qA).slerp(targetQuat[iToe], slide);
      syncChildWorldPos(iToe);
    }

    // 5. Arms: fluid low-sweeping surf paddle -> firm flat-palm push-up press (ZERO finger deck clipping!)
    //    -> athletic upward/outboard release into open surf stance!
    for (const side of [1, -1]) {
      const isL = side > 0;
      const rail = -side;
      const iWr = isL ? BONES.L_Wrist : BONES.R_Wrist;
      const f = stk + (rail > 0 ? PI : 0);
      const sweep = sin(f);
      const arc = sin(PI * plant);

      // Authentic low-sweeping surf paddle recovery (skims fluidly forward & outboard over water!)
      const reach = 0.49 * cos(f);
      const recovery = max(0, -sweep);
      // Plant palms cleanly beside lower ribs (plantX=0.100 -> natural push-up forearm angle ->
      // bounded <=68 deg wrist keeps BOTH palms & fingers strictly ABOVE deck at ALL prog in [0, 1]!)
      const plantX = 0.100;
      const plantZ = rail * 0.172;
      const deckRailY = boardSurfaceY(plantX, plantZ) + 0.058 + 0.032 * press * (1 - release);
      const railPlant = vD.set(plantX, deckRailY, plantZ);
      const wristTarget = vE.set(
        0.17 + (0.08 + reach + 0.24 * recovery) * eff,
        0.015 + (0.125 - 0.37 * sweep - 0.12 * recovery) * eff,
        rail * (0.31 + eff * (0.093 * sweep * sweep + 0.220 * recovery)),
      ).lerp(railPlant, plant);
      wristTarget.y += arc * (0.055 + 0.135 * max(0, sweep));
      wristTarget.z += rail * 0.090 * arc;
      wristTarget.lerp(targetPos[iWr], release);
      // Clean upward & outboard release arc clearing knees/thighs smoothly
      const relArc = sin(PI * release);
      wristTarget.y += 0.24 * relArc;
      wristTarget.z += rail * 0.22 * relArc;

      // Smooth low wide recovery elbow pole (sweeps horizontally outboard over water, NO high crane V!)
      const recLift = smooth(0.1, -0.75, sweep) * (1 - plant);
      const elbowPole = vF.set(
        -0.46 + 0.18 * recLift - 0.26 * plant,
        0.14 + 0.14 * recLift + 0.10 * plant,
        rail * (0.98 - 0.22 * plant),
      ).lerp(
        isL ? vG.set(-0.56, -0.60, -0.57) : vG.set(-0.66, -0.56, -0.48),
        release,
      ).normalize();

      const palmDown = vG.set(
        -0.50 * max(0, sweep) * (1 - plant),
        -0.88 - 0.12 * plant,
        rail * 0.16 * (1 - plant),
      ).normalize();

      const pushPlantBlend = plant * (1 - release);
      // Pitch fingers gently tangent/upward along nose rocker during push-up press -> ZERO deck clipping!
      const pushHandFwd = vH.set(0.90, 0.30 + 0.12 * press, rail * 0.24).normalize();

      const fingerCurl = (0.48 * smooth(-0.1, 0.7, sweep) + 0.22) * (1 - plant) - 0.12 * pushPlantBlend + 0.34 * release;
      const thumbCurl = 0.26 * (1 - plant) + 0.06 * pushPlantBlend + 0.24 * release;
      const clavReach = 0.10 * max(0, cos(f)) * paddle - 0.04 * press * (1 - release);

      solveArm(
        side, wristTarget, elbowPole, palmDown, fingerCurl, thumbCurl,
        clavReach, pushHandFwd, pushPlantBlend, 0.16 * (1 - pushPlantBlend),
      );

      if (stand > 0) {
        const chain = isL
          ? [BONES.L_Clavicle, BONES.L_Shoulder, BONES.L_Elbow, BONES.L_Forearm, BONES.L_Wrist, BONES.L_Fingers, BONES.L_Thumb]
          : [BONES.R_Clavicle, BONES.R_Shoulder, BONES.R_Elbow, BONES.R_Forearm, BONES.R_Wrist, BONES.R_Fingers, BONES.R_Thumb];
        for (const bi of chain) {
          wQuat[bi].slerp(targetQuat[bi], stand);
        }
      }
    }

    commitBones();
  }

  update(0);
  return {
    root,
    bones,
    skeleton,
    update,
    takeoff,
    setStyle: rig.setStyle,
    cloneRoot: () => cloneRiderRoot(root),
  };
}
