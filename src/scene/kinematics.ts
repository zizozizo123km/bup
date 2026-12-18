import type { EulerAngles, PerformanceStyle, SingerPose } from './types';

interface StyleProfile {
  bpm: number;
  swayAmp: number;
  bounceAmp: number;
  gestureAmp: number;
  headPassion: number;
  syllableRate: number;
  stanceTilt: number;
  phrasePeriod: number;
}

const STYLE_PROFILES: Record<PerformanceStyle, StyleProfile> = {
  soul: {
    bpm: 82,
    swayAmp: 0.165,
    bounceAmp: 0.068,
    gestureAmp: 1.18,
    headPassion: 1.25,
    syllableRate: 4.1,
    stanceTilt: 0.045,
    phrasePeriod: 5.2,
  },
  rock: {
    bpm: 124,
    swayAmp: 0.21,
    bounceAmp: 0.115,
    gestureAmp: 1.38,
    headPassion: 1.42,
    syllableRate: 5.6,
    stanceTilt: 0.11,
    phrasePeriod: 3.8,
  },
  acoustic: {
    bpm: 94,
    swayAmp: 0.135,
    bounceAmp: 0.056,
    gestureAmp: 0.92,
    headPassion: 1.02,
    syllableRate: 4.4,
    stanceTilt: 0.028,
    phrasePeriod: 4.6,
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Smooth non-repeating asymmetric wave combining fundamental rhythm with slow
 * irrational harmonics so motion lingers naturally on weight shifts like a real human.
 */
function organicWave(t: number, freqHz: number, phaseOffset = 0): number {
  const w = (t * freqHz + phaseOffset) * Math.PI * 2;
  // Slightly linger near peaks (human contrapposto dwell) rather than sharp metronome reversal
  const base = Math.sin(w) + 0.22 * Math.sin(w * 2 - 0.65);
  const drift = 0.14 * Math.sin(t * 0.67 + phaseOffset * 3.1) + 0.09 * Math.cos(t * 1.13 + 1.4);
  return clamp((base * 0.8 + drift), -1.15, 1.15);
}

/**
 * Computes pre-phrase inhalation anticipation in [0, 1] that peaks right before
 * a new vocal line starts, lifting the ribcage and clavicles naturally.
 */
function computeBreathLift(time: number, style: PerformanceStyle, isPlaying: boolean): number {
  if (!isPlaying) return 0;
  const period = STYLE_PROFILES[style].phrasePeriod;
  const phase = ((time % period) + period) % period / period;
  const inhale = smoothstep(0.82, 0.94, phase) * (1 - smoothstep(0.95, 1.0, phase));
  const onset = (1 - smoothstep(0.0, 0.12, phase)) * 0.55;
  return clamp(Math.max(inhale, onset), 0, 1);
}

/**
 * Computes a natural vocal phrase envelope in [0, 1] with breathing gaps
 * and sustained belted notes, avoiding robotic constant sine-wave mouth motion.
 */
export function computeVocalEnvelope(
  time: number,
  style: PerformanceStyle,
  intensity: number,
  isPlaying: boolean,
): number {
  if (!isPlaying) return 0;

  const profile = STYLE_PROFILES[style];
  const phrasePeriod = profile.phrasePeriod;
  const phase = ((time % phrasePeriod) + phrasePeriod) % phrasePeriod / phrasePeriod;

  // Breath gap in the last 16% of each phrase
  const attack = smoothstep(0.0, 0.08, phase);
  const release = 1 - smoothstep(0.78, 0.88, phase);
  const phraseGate = attack * release;

  // Syllabic cadence + subtle vibrato sustain
  const syl =
    0.55 +
    0.28 * Math.sin(time * profile.syllableRate * Math.PI) +
    0.17 * Math.cos(time * profile.syllableRate * 1.618 * Math.PI);

  // Occasional belted climax near 55-75% of the phrase
  const belt = smoothstep(0.45, 0.62, phase) * (1 - smoothstep(0.74, 0.85, phase));

  const raw = phraseGate * clamp(syl * 0.78 + belt * 0.42, 0, 1);
  return clamp(raw * (0.45 + 0.55 * clamp(intensity, 0, 1)), 0, 1);
}

/**
 * Computes biomechanically grounded, phase-lagged joint rotations for the 3D singer:
 * - Non-repetitive organic weight transfer (contrapposto S-curve)
 * - Hierarchical overlap & follow-through (hips -> spine -> chest -> head -> wrist/fingers)
 * - Pre-phrase breath lift and vocal mic-distance technique
 * - Complete instant freeze & closed mouth when stopped/paused
 */
export function computeSingerPose(
  time: number,
  style: PerformanceStyle,
  intensity: number,
  isPlaying: boolean,
  externalVocalEnvelope?: number | null,
): SingerPose {
  const clampedIntensity = clamp(intensity, 0, 1);
  const profile = STYLE_PROFILES[style];
  const beatHz = profile.bpm / 60;

  // Completely freeze body motion & close mouth when stopped/paused
  if (!isPlaying) {
    return {
      pelvisYOffset: -0.008,
      pelvisPos: { x: 0, y: 0.932, z: 0 },
      pelvisRot: { x: 0.01, y: 0, z: 0 },
      torsoRot: { x: 0.015, y: 0, z: 0 },
      chestRot: { x: 0, y: 0, z: 0 },
      chestBreathScale: 1,
      neckRot: { x: 0, y: 0, z: 0 },
      headRot: { x: 0, y: 0, z: 0 },
      jawOpen: 0,
      lipSpread: 0,
      eyebrowLift: 0,
      blinkAmount: 0,
      rightShoulderRot: { x: -0.78, y: 0.22, z: 0.24 },
      rightElbowRot: { x: -1.62, y: 0.08, z: 0.22 },
      rightWristRot: { x: -0.22, y: 0.24, z: 0.14 },
      leftShoulderRot: { x: -0.25, y: 0, z: -0.18 },
      leftElbowRot: { x: -0.45, y: -0.15, z: -0.14 },
      leftWristRot: { x: 0, y: 0.1, z: 0.08 },
      leftHipRot: { x: -0.03, y: 0.08, z: 0.04 },
      leftKneeBend: 0.06,
      leftAnkleRotX: -0.03,
      rightHipRot: { x: -0.03, y: -0.1, z: -0.05 },
      rightKneeBend: 0.06,
      rightAnkleRotX: -0.03,
      vocalEnvelope: 0,
      beatPhase: 0,
      micCableSway: 0,
      breathLift: 0,
      weightShift: 0,
      leftFingerSpread: 0,
      isPlaying: false,
    };
  }

  const energy = 0.42 + 0.58 * clampedIntensity;
  const vocalEnv =
    typeof externalVocalEnvelope === 'number'
      ? clamp(externalVocalEnvelope, 0, 1)
      : computeVocalEnvelope(time, style, clampedIntensity, true);
  const breathLift = computeBreathLift(time, style, true);

  // Hierarchical follow-through timestamps (hips lead, head & wrist trail behind!)
  const tSpine = Math.max(0, time - 0.14);
  const tChest = Math.max(0, time - 0.24);
  const tHead = Math.max(0, time - 0.34);
  const tWrist = Math.max(0, time - 0.42);

  const beatAngle = time * beatHz * Math.PI * 2;
  const beatPhase = ((time * beatHz) % 1 + 1) % 1;

  // Contrapposto weight shift (-1 = right foot planted, +1 = left foot planted)
  const weightShift = clamp(organicWave(time, beatHz * 0.25, 0.12) * 0.92 * (0.65 + 0.35 * energy), -1, 1);
  const weightShiftSpine = organicWave(tSpine, beatHz * 0.25, 0.12) * 0.92;
  const weightShiftChest = organicWave(tChest, beatHz * 0.25, 0.12) * 0.92;

  // Subtle rhythmic bounce that drops on the downbeat (natural gravity, not symmetric sine!)
  const rawDownbeat = Math.pow(Math.max(0, Math.sin(beatAngle * 0.5)), 2.2);
  const offbeatPulse = Math.pow(Math.max(0, Math.sin(beatAngle + 0.45)), 1.6) * 0.45;
  const bounceRaw = (rawDownbeat * 0.72 + offbeatPulse * 0.55) * profile.bounceAmp * energy;

  // Asymmetric knees: planted leg stays grounded & firmer, free leg relaxes + taps heel!
  const leftPlant = smoothstep(-0.3, 0.7, weightShift); // 1 when standing on left foot
  const rightPlant = smoothstep(-0.3, 0.7, -weightShift); // 1 when standing on right foot

  const baseKnee = style === 'rock' ? 0.14 : 0.085;
  const leftKneeBend = clamp(baseKnee + (1 - leftPlant) * 0.14 * energy + bounceRaw * 1.45, 0.04, 0.48);
  const rightKneeBend = clamp(baseKnee + (1 - rightPlant) * 0.15 * energy + bounceRaw * 1.45, 0.04, 0.48);

  // Subtle pelvis drop matching the planted supporting leg so feet stay grounded
  const plantedKnee = leftPlant >= rightPlant ? leftKneeBend : rightKneeBend;
  const pelvisYOffset = -0.42 * (1 - Math.cos(plantedKnee * 0.52));

  // Lateral hip sway coupled to contrapposto weight shift + natural micro-groove
  const sway = (weightShift * profile.swayAmp + Math.sin(beatAngle * 0.5) * 0.025) * energy;

  // Free foot gently taps/lifts heel to the tempo while planted foot stays anchored
  const freeRightTap = (1 - rightPlant) * Math.max(0, Math.sin(beatAngle)) * (style === 'rock' ? 0.16 : 0.11) * energy;
  const freeLeftTap = (1 - leftPlant) * Math.max(0, Math.sin(beatAngle + Math.PI)) * 0.07 * energy;

  // Natural ribcage breathing expansion (anticipates vocal phrase!)
  const chestBreathScale = 1 + breathLift * 0.036 + Math.sin(time * 1.85) * 0.016;

  // Slow emotional phrase arc across ~14s so the singer cycles naturally between
  // intimate restraint, open crowd storytelling, and soaring chorus belts
  const macroArc = 0.5 + 0.5 * Math.sin(time * 0.42 - 0.8);
  const beltWeight = smoothstep(0.55, 0.9, vocalEnv);

  // Spine & torso: lagged contrapposto counter-tilt + lean-in (intimate) vs lean-back (belt!)
  const torsoTwist = organicWave(tSpine, beatHz * 0.25, 0.35) * 0.16 * energy;
  const intimateLean = (1 - beltWeight) * smoothstep(0.1, 0.5, vocalEnv) * 0.09;
  const beltLeanBack = beltWeight * 0.11;
  const torsoLean = profile.stanceTilt + intimateLean - beltLeanBack + Math.sin(tSpine * beatHz * Math.PI * 2) * 0.035 * energy;

  const chestTwist = organicWave(tChest, beatHz * 0.25, 0.58) * 0.14 * energy - torsoTwist * 0.22;
  const chestPitch = -breathLift * 0.045 - beltWeight * 0.08 + intimateLean * 0.35;

  // Head & neck: trails behind chest, scans slowly across the audience left/right,
  // nods softly on rhythmic accents, lifts chin smoothly on belted high notes
  const crowdScan =
    Math.sin(tHead * 0.58) * 0.21 +
    Math.sin(tHead * 1.07 + 1.2) * 0.09;
  const beatNod = Math.pow(Math.max(0, Math.sin(tHead * beatHz * Math.PI)), 1.8) * 0.075 * energy;
  const headPitch =
    -0.025 -
    beltWeight * 0.17 * profile.headPassion +
    intimateLean * 0.32 +
    beatNod -
    breathLift * 0.04;
  const headYaw = crowdScan * (0.65 + 0.35 * energy);
  const headRoll = -weightShiftChest * 0.1 + organicWave(tHead, 0.31, 0.7) * 0.085 * profile.headPassion;

  // Natural asymmetric eye blink every ~3.4–4.3s
  const blinkCycle = (time + Math.sin(time * 0.23) * 0.35) % 3.9;
  const blinkAmount = blinkCycle > 3.74 ? Math.sin(((blinkCycle - 3.74) / 0.16) * Math.PI) : 0;

  // Jaw & lip articulation
  const jawOpen = clamp(vocalEnv * 0.36 + breathLift * 0.045, 0, 0.38);
  const lipSpread = clamp(0.18 + 0.42 * Math.sin(time * profile.syllableRate * 2.2) * vocalEnv, 0, 0.72);
  const eyebrowLift = clamp(vocalEnv * 0.85 + breathLift * 0.35, 0, 1);

  // Real vocal mic technique: draw mic subtly closer on soft verses, pull back on loud belts!
  const micPullBack = beltWeight * 0.11 - intimateLean * 0.22;
  const micGroove = organicWave(tChest, beatHz * 0.25, 0.2) * 0.04 * energy;

  const rightShoulderRot: EulerAngles = {
    x: -0.78 + micPullBack * 0.72 + micGroove - torsoLean * 0.28,
    y: 0.22 + headYaw * 0.36, // subtle head-coupled mic tracking!
    z: 0.24 - weightShiftChest * 0.06,
  };
  const rightElbowRot: EulerAngles = {
    x: -1.62 - micPullBack * 0.55 + beltWeight * 0.08,
    y: 0.08 + headYaw * 0.12,
    z: 0.22,
  };
  const rightWristRot: EulerAngles = {
    x: -0.22 + headPitch * 0.38,
    y: 0.24 + headYaw * 0.22,
    z: 0.14,
  };

  // Left arm: continuous 3-mode expressive storytelling choreography
  //   - macroArc low: intimate hand near sternum/heart
  //   - macroArc mid: sweeping open gesture to the crowd
  //   - belt / high: lifted emotional reach with open spread fingers & wrist lag
  const gestureWave = organicWave(tChest, beatHz * 0.25, -0.35);
  const wristWave = organicWave(tWrist, beatHz * 0.25, -0.5);
  const reachFactor = clamp(smoothstep(0.32, 0.88, vocalEnv) * 0.7 + macroArc * 0.45, 0, 1);

  let leftShoulderX = -0.28;
  let leftShoulderZ = -0.18;
  let leftShoulderY = 0;
  let leftElbowX = -0.72;
  let leftWristZ = 0.08;

  if (style === 'soul') {
    leftShoulderX = -0.34 - reachFactor * 0.58 + gestureWave * 0.14 * profile.gestureAmp;
    leftShoulderZ = -0.2 - reachFactor * 0.26 + Math.cos(tChest * beatHz * Math.PI) * 0.09;
    leftShoulderY = -0.06 + macroArc * 0.28 + gestureWave * 0.12;
    leftElbowX = -1.28 + reachFactor * 0.48 + wristWave * 0.18;
    leftWristZ = -0.1 + wristWave * 0.28;
  } else if (style === 'rock') {
    leftShoulderX = -0.5 - reachFactor * 0.72 + Math.sin(tChest * beatHz * Math.PI * 2) * 0.2 * profile.gestureAmp;
    leftShoulderZ = -0.34 - reachFactor * 0.32;
    leftShoulderY = 0.08 + macroArc * 0.22;
    leftElbowX = -0.95 + Math.sin(tWrist * beatHz * Math.PI * 2) * 0.26;
    leftWristZ = -0.18 + wristWave * 0.24;
  } else {
    leftShoulderX = -0.28 - reachFactor * 0.34 + gestureWave * 0.12;
    leftShoulderZ = -0.16 - reachFactor * 0.14;
    leftShoulderY = -0.04 + macroArc * 0.18;
    leftElbowX = -0.96 + reachFactor * 0.22 + wristWave * 0.14;
    leftWristZ = -0.05 + wristWave * 0.18;
  }

  // Fingers relax into gentle curl on heart holds and open gracefully on emotional reaches
  const leftFingerSpread = clamp(0.18 + reachFactor * 0.68 + beltWeight * 0.2 + wristWave * 0.12, 0, 1);

  return {
    pelvisYOffset,
    pelvisPos: {
      x: sway * 0.46,
      y: 0.94 + pelvisYOffset,
      z: bounceRaw * 0.16 + intimateLean * 0.14 - beltLeanBack * 0.18,
    },
    pelvisRot: {
      x: torsoLean * 0.24,
      y: torsoTwist * 0.42,
      // Classic contrapposto: pelvis tilts DOWN on the relaxed leg side
      z: -weightShift * 0.095,
    },
    torsoRot: {
      x: torsoLean * 0.62,
      y: torsoTwist * 0.62,
      // Spine counter-tilts BACK up toward level
      z: weightShiftSpine * 0.062,
    },
    chestRot: {
      x: chestPitch,
      y: chestTwist,
      z: weightShiftChest * 0.055,
    },
    chestBreathScale,
    neckRot: {
      x: headPitch * 0.36,
      y: headYaw * 0.36,
      z: headRoll * 0.36,
    },
    headRot: {
      x: headPitch * 0.64,
      y: headYaw * 0.64,
      z: headRoll * 0.64,
    },
    jawOpen,
    lipSpread,
    eyebrowLift,
    blinkAmount,
    rightShoulderRot,
    rightElbowRot,
    rightWristRot,
    leftShoulderRot: {
      x: leftShoulderX,
      y: leftShoulderY,
      z: leftShoulderZ,
    },
    leftElbowRot: {
      x: leftElbowX,
      y: -0.15,
      z: -0.14,
    },
    leftWristRot: {
      x: -0.18 + reachFactor * 0.26 + wristWave * 0.16,
      y: 0.1 + wristWave * 0.15,
      z: leftWristZ,
    },
    leftHipRot: {
      x: -leftKneeBend * 0.48,
      y: 0.07 + weightShift * 0.03,
      z: weightShift * 0.08 + 0.03,
    },
    leftKneeBend,
    leftAnkleRotX: -leftKneeBend * 0.52 - freeLeftTap,
    rightHipRot: {
      x: -rightKneeBend * 0.48,
      y: -0.09 + weightShift * 0.03,
      z: weightShift * 0.08 - 0.04,
    },
    rightKneeBend,
    rightAnkleRotX: -rightKneeBend * 0.52 - freeRightTap,
    vocalEnvelope: vocalEnv,
    beatPhase,
    micCableSway: Math.sin(beatAngle * 0.5 - 0.8) * 0.08 * energy,
    breathLift,
    weightShift,
    leftFingerSpread,
    isPlaying: true,
  };
}
