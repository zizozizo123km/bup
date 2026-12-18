import test from 'node:test';
import assert from 'node:assert/strict';
import { CH06_MOUTH_BOUNDS, computeMouthMorphOffsets } from './lipSyncMorph';

test('computeMouthMorphOffsets drops lower lip and chin without moving nose or ears', () => {
  const lowerLip = computeMouthMorphOffsets(0, 162.1, 13.0, CH06_MOUTH_BOUNDS);
  assert.ok(lowerLip.jawDy < -1.4, `expected lower lip to drop < -1.4 cm, got ${lowerLip.jawDy}`);
  assert.ok(lowerLip.jawDz < 0, `expected jaw to pivot slightly back, got ${lowerLip.jawDz}`);

  const chin = computeMouthMorphOffsets(0, 159.2, 12.1, CH06_MOUTH_BOUNDS);
  assert.ok(chin.jawDy < -0.8, `expected chin to follow jaw down, got ${chin.jawDy}`);

  const nose = computeMouthMorphOffsets(0, 166.5, 13.8, CH06_MOUTH_BOUNDS);
  assert.equal(nose.jawDy, 0, 'nose must remain completely stationary');
  assert.equal(nose.jawDz, 0);

  const ear = computeMouthMorphOffsets(8.0, 162.0, 1.0, CH06_MOUTH_BOUNDS);
  assert.equal(ear.jawDy, 0, 'ears must remain completely stationary');
  assert.equal(ear.wideDx, 0);
});

test('computeMouthMorphOffsets pulls mouth corners symmetrically for lipWide', () => {
  const leftCorner = computeMouthMorphOffsets(2.1, 162.72, 12.5, CH06_MOUTH_BOUNDS);
  const rightCorner = computeMouthMorphOffsets(-2.1, 162.72, 12.5, CH06_MOUTH_BOUNDS);

  assert.ok(leftCorner.wideDx > 0.2, `expected positive stretch on left corner, got ${leftCorner.wideDx}`);
  assert.ok(Math.abs(leftCorner.wideDx + rightCorner.wideDx) < 1e-6, 'stretch must be symmetric');
});
