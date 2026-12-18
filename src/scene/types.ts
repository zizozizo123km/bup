export type PerformanceStyle = 'soul' | 'rock' | 'acoustic';

export type CameraPresetId = 'front' | 'closeup' | 'side' | 'wide';

export type StageMoodId = 'amber' | 'cobalt' | 'crimson';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface StageMood {
  id: StageMoodId;
  label: string;
  keyColor: string;
  rimColor: string;
  accentColor: string;
  fogColor: string;
  swatchHex: string;
}

export interface EulerAngles {
  x: number;
  y: number;
  z: number;
}

export interface SingerPose {
  pelvisYOffset: number;
  pelvisPos: { x: number; y: number; z: number };
  pelvisRot: EulerAngles;
  torsoRot: EulerAngles;
  chestRot: EulerAngles;
  chestBreathScale: number;
  neckRot: EulerAngles;
  headRot: EulerAngles;
  jawOpen: number;
  lipSpread: number;
  eyebrowLift: number;
  blinkAmount: number;
  rightShoulderRot: EulerAngles;
  rightElbowRot: EulerAngles;
  rightWristRot: EulerAngles;
  leftShoulderRot: EulerAngles;
  leftElbowRot: EulerAngles;
  leftWristRot: EulerAngles;
  leftHipRot: EulerAngles;
  leftKneeBend: number;
  leftAnkleRotX: number;
  rightHipRot: EulerAngles;
  rightKneeBend: number;
  rightAnkleRotX: number;
  vocalEnvelope: number;
  beatPhase: number;
  micCableSway: number;
  breathLift: number;
  weightShift: number;
  leftFingerSpread: number;
  isPlaying: boolean;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'front',
    label: 'Front Stage',
    position: [0.35, 1.48, 4.45],
    target: [0, 0.9, 0.3],
  },
  {
    id: 'closeup',
    label: 'Vocal Close-Up',
    position: [0.34, 1.6, 1.56],
    target: [-0.02, 1.42, 0.36],
  },
  {
    id: 'side',
    label: 'Side Profile',
    position: [3.25, 1.44, 1.35],
    target: [0, 0.92, 0.3],
  },
  {
    id: 'wide',
    label: 'Wide Arena',
    position: [-2.3, 2.35, 5.9],
    target: [0, 1.1, 0.1],
  },
];

export const STAGE_MOODS: StageMood[] = [
  {
    id: 'amber',
    label: 'Golden Encore',
    keyColor: '#ffd29d',
    rimColor: '#4fa8ff',
    accentColor: '#ff9642',
    fogColor: '#0c0b12',
    swatchHex: '#f59e0b',
  },
  {
    id: 'cobalt',
    label: 'Midnight Blue',
    keyColor: '#e6f0ff',
    rimColor: '#38bdf8',
    accentColor: '#6366f1',
    fogColor: '#080b14',
    swatchHex: '#38bdf8',
  },
  {
    id: 'crimson',
    label: 'Velvet Spotlight',
    keyColor: '#ffe0cc',
    rimColor: '#fb7185',
    accentColor: '#e11d48',
    fogColor: '#12080d',
    swatchHex: '#f43f5e',
  },
];
