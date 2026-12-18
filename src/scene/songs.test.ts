import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESET_SONGS,
  computeRmsEnvelope,
  getActiveLyricLine,
  getDefaultSongForStyle,
} from './songs';

test('getDefaultSongForStyle returns matching style songs', () => {
  assert.equal(getDefaultSongForStyle('soul').style, 'soul');
  assert.equal(getDefaultSongForStyle('rock').style, 'rock');
  assert.equal(getDefaultSongForStyle('acoustic').style, 'acoustic');
  assert.ok(PRESET_SONGS.every((s) => s.lyrics.length > 20));
});

test('computeRmsEnvelope noise-gates silence and scales voice amplitude safely', () => {
  const silence = new Uint8Array(128).fill(128);
  assert.equal(computeRmsEnvelope(silence), 0);

  const empty = new Uint8Array(0);
  assert.equal(computeRmsEnvelope(empty), 0);

  const quietVoice = new Uint8Array(128).map((_, i) => (i % 2 === 0 ? 148 : 108));
  const loudVoice = new Uint8Array(128).map((_, i) => (i % 2 === 0 ? 220 : 36));
  const qEnv = computeRmsEnvelope(quietVoice);
  const lEnv = computeRmsEnvelope(loudVoice);
  assert.ok(qEnv > 0 && qEnv < 1, `quiet env out of bounds: ${qEnv}`);
  assert.ok(lEnv > qEnv && lEnv <= 1, `loud env should exceed quiet env: ${lEnv} vs ${qEnv}`);
});

test('getActiveLyricLine tracks progress across lines cleanly', () => {
  const lyrics = 'Line one\nLine two\nLine three\nLine four';
  assert.equal(getActiveLyricLine(lyrics, 0.0), 'Line one');
  assert.equal(getActiveLyricLine(lyrics, 0.3), 'Line two');
  assert.equal(getActiveLyricLine(lyrics, 0.65), 'Line three');
  assert.equal(getActiveLyricLine(lyrics, 1.0), 'Line four');
  assert.equal(getActiveLyricLine('   ', 0.5), '');
});
