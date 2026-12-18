import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSingerPose, computeVocalEnvelope } from './kinematics';
import type { PerformanceStyle } from './types';

function assertFinitePose(obj: unknown, path = 'pose'): void {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${path} should be finite, got ${obj}`);
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assertFinitePose(v, `${path}.${k}`);
    }
  }
}

test('vocal envelope is silent when paused and bounded in [0, 1] when playing', () => {
  const styles: PerformanceStyle[] = ['soul', 'rock', 'acoustic'];
  for (const style of styles) {
    assert.equal(computeVocalEnvelope(2.5, style, 0.9, false), 0);
    let maxSeen = 0;
    for (let t = 0; t < 12; t += 0.1) {
      const env = computeVocalEnvelope(t, style, 0.85, true);
      assert.ok(env >= 0 && env <= 1, `envelope out of range for ${style} at t=${t}: ${env}`);
      if (env > maxSeen) maxSeen = env;
    }
    assert.ok(maxSeen > 0.35, `singer should open mouth during ${style} phrase`);
  }
});

test('computeSingerPose produces finite, anatomically bounded angles across all styles', () => {
  const styles: PerformanceStyle[] = ['soul', 'rock', 'acoustic'];
  for (const style of styles) {
    for (let t = 0; t < 10; t += 0.25) {
      const pose = computeSingerPose(t, style, 0.8, true);
      assertFinitePose(pose);

      // Jaw remains anatomically bounded
      assert.ok(pose.jawOpen >= 0 && pose.jawOpen <= 0.4, `jawOpen out of bounds: ${pose.jawOpen}`);

      // Right elbow remains bent upward to keep mic near mouth
      assert.ok(
        pose.rightElbowRot.x < -1.1 && pose.rightElbowRot.x > -2.0,
        `rightElbowRot.x should hold mic up: ${pose.rightElbowRot.x}`,
      );

      // Pelvis stays near standing height and compensates downward for knee flex
      assert.ok(
        pose.pelvisPos.y >= 0.82 && pose.pelvisPos.y <= 0.95,
        `pelvisPos.y out of standing range: ${pose.pelvisPos.y}`,
      );
      assert.ok(pose.pelvisYOffset <= 0, 'pelvisYOffset should drop or stay zero on knee flex');
    }
  }
});

test('stopped/paused singer freezes all movement and closes mouth completely', () => {
  const p1 = computeSingerPose(0.5, 'soul', 0.8, false);
  const p2 = computeSingerPose(2.0, 'soul', 0.8, false);
  assert.equal(p1.jawOpen, 0);
  assert.equal(p1.lipSpread, 0);
  assert.equal(p1.vocalEnvelope, 0);
  assert.equal(p1.chestBreathScale, 1);
  assert.deepEqual(p1, p2);
});

test('higher intensity increases vocal amplitude and expressive movement', () => {
  const low = computeSingerPose(1.5, 'rock', 0.1, true);
  const high = computeSingerPose(1.5, 'rock', 1.0, true);
  assert.ok(high.vocalEnvelope >= low.vocalEnvelope);
  assert.ok(Math.abs(high.leftShoulderRot.x) >= Math.abs(low.leftShoulderRot.x) - 0.1);
});

test('biomechanics produce contrapposto weight shift, asymmetric knees, and varying finger phrasing', () => {
  let maxShift = 0;
  let maxKneeDiff = 0;
  let minSpread = 1;
  let maxSpread = 0;
  let maxBreath = 0;
  for (let t = 0; t < 16; t += 0.2) {
    const p = computeSingerPose(t, 'soul', 0.85, true);
    maxShift = Math.max(maxShift, Math.abs(p.weightShift));
    maxKneeDiff = Math.max(maxKneeDiff, Math.abs(p.leftKneeBend - p.rightKneeBend));
    minSpread = Math.min(minSpread, p.leftFingerSpread);
    maxSpread = Math.max(maxSpread, p.leftFingerSpread);
    maxBreath = Math.max(maxBreath, p.breathLift);
  }
  assert.ok(maxShift > 0.5, `expected strong contrapposto weight shift, got ${maxShift}`);
  assert.ok(maxKneeDiff > 0.08, `expected asymmetric supporting/free knees, got ${maxKneeDiff}`);
  assert.ok(maxSpread - minSpread > 0.3, `expected dynamic finger phrasing range, got ${maxSpread - minSpread}`);
  assert.ok(maxBreath > 0.4, `expected pre-phrase inhalation lift, got ${maxBreath}`);
});

