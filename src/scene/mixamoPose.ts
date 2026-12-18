import * as THREE from 'three';
import type { EulerAngles, SingerPose } from './types';

export interface CharacterDeltaMap {
  hipsOffset: { x: number; y: number; z: number };
  hips: EulerAngles;
  spine: EulerAngles;
  spine1: EulerAngles;
  spine2: EulerAngles;
  neck: EulerAngles;
  head: EulerAngles;
  rightShoulder: EulerAngles;
  rightArm: EulerAngles;
  rightForeArm: EulerAngles;
  rightHand: EulerAngles;
  leftShoulder: EulerAngles;
  leftArm: EulerAngles;
  leftForeArm: EulerAngles;
  leftHand: EulerAngles;
  leftUpLeg: EulerAngles;
  leftLeg: EulerAngles;
  leftFoot: EulerAngles;
  rightUpLeg: EulerAngles;
  rightLeg: EulerAngles;
  rightFoot: EulerAngles;
  chestBreathScale: number;
  leftFingerSpread: number;
}

/**
 * Computes character-space rotation deltas (radians, +X character-left, +Y up, +Z forward)
 * mapping biomechanical SingerPose onto a Mixamo T-pose skeleton with realistic
 * contrapposto S-curve, clavicle breathing shrugs, head-coupled mic tracking,
 * and expressive left-arm phrasing.
 */
export function computeMixamoCharacterDeltas(pose: SingerPose): CharacterDeltaMap {
  const vocal = pose.vocalEnvelope;
  const breath = pose.breathLift;
  const wShift = pose.weightShift;

  // Expressive head/neck groove & inhalation preparation
  const vocalHeadNod = -vocal * 0.12 - breath * 0.04;
  const vocalChestLift = -vocal * 0.055 - breath * 0.055;

  // Right arm: holds mic up near lips, pulls back slightly on loud belts,
  // and subtly tracks head yaw/pitch like a seasoned live vocalist
  const micPullBack = pose.isPlaying ? Math.max(0, vocal - 0.55) * 0.16 : 0;
  const rightArmRoll = 1.02 + pose.rightShoulderRot.z * 0.52;
  const rightArmPitch = -0.84 + (pose.rightShoulderRot.x + 0.78) * 0.92;
  const rightArmYaw = 0.34 + (pose.rightShoulderRot.y - 0.22) * 0.85;

  const rightForeArmBendY = 1.72 + vocal * 0.1 - micPullBack * 0.85;
  const rightForeArmTwistX = -0.22 + vocal * 0.07;
  const rightForeArmLiftZ = 0.3 + vocal * 0.04 - micPullBack * 0.2;

  // Left arm: continuous expressive storytelling (heart hold -> open sweep -> emotional reach)
  const gestureEnergy = Math.max(0, -(pose.leftShoulderRot.x + 0.25));
  const leftArmRoll = -1.24 - gestureEnergy * 0.62 - pose.pelvisRot.z * 0.35;
  const leftArmPitch = -0.24 - gestureEnergy * 0.84 + (pose.leftShoulderRot.z + 0.18) * 0.52;
  const leftArmYaw = -0.1 + pose.leftShoulderRot.y * 0.95;

  const leftForeArmBendY =
    -0.58 - gestureEnergy * 0.82 - Math.max(0, -(pose.leftElbowRot.x + 0.45)) * 0.32;
  const leftForeArmLiftZ = -0.06 - gestureEnergy * 0.14;

  // Knees & ankles: asymmetric contrapposto weight transfer
  const leftKnee = Math.max(0.0, pose.leftKneeBend);
  const rightKnee = Math.max(0.0, pose.rightKneeBend);

  // Subtle natural clavicle lift during inhalation & emotional reaches
  const rightClavicleLift = breath * 0.08 + vocal * 0.04;
  const leftClavicleLift = breath * 0.085 + gestureEnergy * 0.11;

  return {
    hipsOffset: {
      x: pose.pelvisPos.x * 1.45,
      y: pose.pelvisYOffset * 1.1,
      z: pose.pelvisPos.z * 1.1,
    },
    hips: {
      x: pose.pelvisRot.x * 1.15,
      y: pose.pelvisRot.y * 1.3,
      z: pose.pelvisRot.z * 1.35,
    },
    spine: {
      x: pose.torsoRot.x * 0.85,
      y: pose.torsoRot.y * 0.88,
      z: pose.torsoRot.z * 1.05,
    },
    spine1: {
      x: pose.torsoRot.x * 0.62 + pose.chestRot.x * 0.58,
      y: pose.torsoRot.y * 0.72 + pose.chestRot.y * 0.65,
      z: pose.torsoRot.z * 0.55 + pose.chestRot.z * 0.62,
    },
    spine2: {
      x: pose.chestRot.x * 0.9 + vocalChestLift,
      y: pose.chestRot.y * 0.95,
      z: pose.chestRot.z * 0.95,
    },
    neck: {
      x: pose.neckRot.x + vocalHeadNod * 0.35,
      y: pose.neckRot.y,
      z: pose.neckRot.z,
    },
    head: {
      x: pose.headRot.x + vocalHeadNod * 0.65,
      y: pose.headRot.y,
      z: pose.headRot.z,
    },
    rightShoulder: {
      x: -vocal * 0.045 - breath * 0.03,
      y: 0.08 + pose.headRot.y * 0.14,
      z: 0.05 + rightClavicleLift * 0.55,
    },
    rightArm: {
      x: rightArmPitch,
      y: rightArmYaw,
      z: rightArmRoll,
    },
    rightForeArm: {
      x: rightForeArmTwistX,
      y: rightForeArmBendY,
      z: rightForeArmLiftZ,
    },
    rightHand: {
      x: -0.15 + pose.headRot.x * 0.32,
      y: 0.08 + pose.headRot.y * 0.25,
      z: 0.22,
    },
    leftShoulder: {
      x: -gestureEnergy * 0.09 - breath * 0.03,
      y: -0.04 - gestureEnergy * 0.06,
      z: -0.04 - leftClavicleLift,
    },
    leftArm: {
      x: leftArmPitch,
      y: leftArmYaw,
      z: leftArmRoll,
    },
    leftForeArm: {
      x: 0.08 + gestureEnergy * 0.12,
      y: leftForeArmBendY,
      z: leftForeArmLiftZ,
    },
    leftHand: {
      x: pose.leftWristRot.x,
      y: pose.leftWristRot.y - 0.12,
      z: pose.leftWristRot.z * 0.85,
    },
    leftUpLeg: {
      x: -leftKnee * 0.48,
      y: pose.leftHipRot.y,
      z: 0.03 + wShift * 0.065,
    },
    leftLeg: {
      x: leftKnee,
      y: 0,
      z: 0,
    },
    leftFoot: {
      x: pose.leftAnkleRotX,
      y: pose.leftHipRot.y,
      z: -wShift * 0.02,
    },
    rightUpLeg: {
      x: -rightKnee * 0.48,
      y: pose.rightHipRot.y,
      z: -0.04 + wShift * 0.065,
    },
    rightLeg: {
      x: rightKnee,
      y: 0,
      z: 0,
    },
    rightFoot: {
      x: pose.rightAnkleRotX,
      y: pose.rightHipRot.y,
      z: -wShift * 0.02,
    },
    chestBreathScale: pose.chestBreathScale,
    leftFingerSpread: pose.leftFingerSpread,
  };
}

/**
 * Conjugates a character-space delta quaternion into a bone's local rest frame:
 *   qLocal = qRestLocal * (qRestModel^-1 * qDeltaChar * qRestModel)
 * This guarantees predictable rotations around character +X/+Y/+Z regardless of
 * Mixamo PreRotation or arbitrary bind-pose local bone axes.
 */
export function applyCharacterSpaceDelta(
  bone: THREE.Object3D,
  restLocalQuat: THREE.Quaternion,
  restModelQuat: THREE.Quaternion,
  invRestModelQuat: THREE.Quaternion,
  deltaCharQuat: THREE.Quaternion,
  scratch: THREE.Quaternion,
): void {
  scratch.copy(invRestModelQuat).multiply(deltaCharQuat).multiply(restModelQuat);
  bone.quaternion.copy(restLocalQuat).multiply(scratch);
}
