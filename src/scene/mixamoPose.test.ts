import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { computeSingerPose } from './kinematics';
import { applyCharacterSpaceDelta, computeMixamoCharacterDeltas } from './mixamoPose';

test('computeMixamoCharacterDeltas lowers arms from T-pose and keeps knees positive', () => {
  const pose = computeSingerPose(1.2, 'soul', 0.8, true, 0.7);
  const d = computeMixamoCharacterDeltas(pose);

  // Right arm rolls positively around +Z to swing -X down toward -Y
  assert.ok(d.rightArm.z > 0.8, `expected rightArm.z > 0.8, got ${d.rightArm.z}`);
  // Left arm rolls negatively around +Z to swing +X down toward -Y
  assert.ok(d.leftArm.z < -0.9, `expected leftArm.z < -0.9, got ${d.leftArm.z}`);
  // Right forearm bends strongly around +Y to lift hand up toward mouth
  assert.ok(d.rightForeArm.y > 1.3, `expected rightForeArm.y > 1.3, got ${d.rightForeArm.y}`);
  // Knees stay flexed (>= 0) and hips drop slightly to stay grounded
  assert.ok(d.leftLeg.x > 0 && d.rightLeg.x > 0);
  assert.ok(d.hipsOffset.y <= 0);
});

test('applyCharacterSpaceDelta produces expected arm-down vector regardless of rest pre-rotation', () => {
  const bone = new THREE.Object3D();
  // Simulate arbitrary Mixamo PreRotation on a bone extending along character -X
  const restLocalQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-0.31, 0.45, 0.12, 'XYZ'),
  );
  const restModelQuat = restLocalQuat.clone();
  const invRestModelQuat = restModelQuat.clone().invert();
  const deltaQ = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    Math.PI * 0.5,
  );
  const scratch = new THREE.Quaternion();

  applyCharacterSpaceDelta(bone, restLocalQuat, restModelQuat, invRestModelQuat, deltaQ, scratch);

  // Character -X direction expressed in bone-local frame
  const localDir = new THREE.Vector3(-1, 0, 0).applyQuaternion(invRestModelQuat);
  const movedWorldDir = localDir.applyQuaternion(bone.quaternion);

  // After +90deg around +Z, character -X should point straight down (0, -1, 0)
  assert.ok(Math.abs(movedWorldDir.x) < 1e-4, `expected x≈0, got ${movedWorldDir.x}`);
  assert.ok(movedWorldDir.y < -0.999, `expected y≈-1, got ${movedWorldDir.y}`);
  assert.ok(Math.abs(movedWorldDir.z) < 1e-4, `expected z≈0, got ${movedWorldDir.z}`);
});

test('vocal envelope increases head/chest expression when singing louder', () => {
  const quiet = computeMixamoCharacterDeltas(computeSingerPose(2.0, 'soul', 0.8, true, 0.05));
  const loud = computeMixamoCharacterDeltas(computeSingerPose(2.0, 'soul', 0.8, true, 0.95));

  assert.ok(loud.head.x < quiet.head.x, 'expected singer head to tilt up more on loud belted notes');
  assert.ok(loud.spine2.x < quiet.spine2.x, 'expected chest lift on loud belted notes');
});
