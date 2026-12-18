import * as THREE from 'three';
import type { SingerPose } from './types';
import type { StageTextureSet } from './textures';
import { createHandheldMicrophone, type MicrophoneRig } from './microphoneModel';

export interface SingerRig {
  group: THREE.Group;
  micRig: MicrophoneRig;
  headWorldTarget: THREE.Object3D;
  applyPose: (pose: SingerPose, dt?: number) => void;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

export function createSingerModel(textures: StageTextureSet): SingerRig {
  const root = new THREE.Group();
  root.name = 'SingerRoot';

  // Calibrated PBR Materials (natural skin tone, rich dark blazer, varied roughness)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xc58867,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.22,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xf2a785),
    clearcoat: 0.04,
    clearcoatRoughness: 0.75,
  });

  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: 0x161c2e,
    roughness: 0.8,
    metalness: 0.04,
    bumpMap: textures.suitBump,
    bumpScale: 0.0022,
    sheen: 0.45,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0x4b5c86),
  });

  const lapelSatinMat = new THREE.MeshStandardMaterial({
    color: 0x0c0f18,
    roughness: 0.26,
    metalness: 0.16,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xe2ddd4,
    roughness: 0.78,
    metalness: 0.0,
  });

  const trouserMat = new THREE.MeshPhysicalMaterial({
    color: 0x10131b,
    roughness: 0.84,
    metalness: 0.02,
    bumpMap: textures.suitBump,
    bumpScale: 0.0018,
  });

  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x181314,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.65,
    clearcoatRoughness: 0.25,
  });

  const rubberSoleMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0d,
    roughness: 0.9,
    metalness: 0.0,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1512,
    roughness: 0.52,
    metalness: 0.04,
    sheen: 0.3,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0x523e31),
  });

  const goldAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2b354,
    metalness: 0.94,
    roughness: 0.2,
  });

  const silverAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.18,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: 0x3b0b12,
    roughness: 0.9,
    metalness: 0.0,
  });

  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xa4584c,
    roughness: 0.5,
    metalness: 0.0,
  });

  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e6,
    roughness: 0.28,
    metalness: 0.0,
  });

  // --- PELVIS ---
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, 0);
  root.add(pelvis);

  const pelvisPoints = [
    new THREE.Vector2(0.0, -0.05),
    new THREE.Vector2(0.142, -0.03),
    new THREE.Vector2(0.155, 0.02),
    new THREE.Vector2(0.145, 0.085),
    new THREE.Vector2(0.0, 0.095),
  ];
  const pelvisMesh = new THREE.Mesh(new THREE.LatheGeometry(pelvisPoints, 24), trouserMat);
  pelvisMesh.scale.set(1.06, 1, 0.72);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.151, 0.155, 0.032, 24),
    leatherMat,
  );
  belt.scale.set(1.06, 1, 0.73);
  belt.position.y = 0.068;
  pelvis.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.012), goldAccentMat);
  buckle.position.set(0, 0.068, 0.112);
  pelvis.add(buckle);

  // --- TORSO ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const waistPoints = [
    new THREE.Vector2(0.0, -0.02),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.15, 0.11),
    new THREE.Vector2(0.168, 0.22),
    new THREE.Vector2(0.0, 0.23),
  ];
  const waistJacket = new THREE.Mesh(new THREE.LatheGeometry(waistPoints, 24), jacketMat);
  waistJacket.scale.set(1.06, 1, 0.72);
  waistJacket.castShadow = true;
  torso.add(waistJacket);

  const coatTailGeo = new THREE.CylinderGeometry(
    0.152,
    0.17,
    0.17,
    24,
    1,
    true,
    Math.PI * 0.14,
    Math.PI * 1.72,
  );
  const coatTail = new THREE.Mesh(coatTailGeo, jacketMat);
  coatTail.scale.set(1.06, 1, 0.74);
  coatTail.position.y = -0.055;
  coatTail.castShadow = true;
  torso.add(coatTail);

  // Recessed dress shirt V-front (no z-fighting or boxy edge)
  const shirtWaist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.036, 0.21, 14),
    shirtMat,
  );
  shirtWaist.scale.set(1.0, 1, 0.65);
  shirtWaist.position.set(0, 0.125, 0.095);
  torso.add(shirtWaist);

  // --- CHEST ---
  const chest = new THREE.Group();
  chest.position.set(0, 0.22, 0);
  torso.add(chest);

  const chestGroup = new THREE.Group();
  chest.add(chestGroup);

  const chestPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.168, 0.0),
    new THREE.Vector2(0.205, 0.11),
    new THREE.Vector2(0.208, 0.195),
    new THREE.Vector2(0.162, 0.245),
    new THREE.Vector2(0.072, 0.258),
    new THREE.Vector2(0.0, 0.258),
  ];
  const chestMesh = new THREE.Mesh(new THREE.LatheGeometry(chestPoints, 28), jacketMat);
  chestMesh.scale.set(1.06, 1, 0.68);
  chestMesh.castShadow = true;
  chestGroup.add(chestMesh);

  const shirtChest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.048, 0.23, 14),
    shirtMat,
  );
  shirtChest.scale.set(1.0, 1, 0.58);
  shirtChest.position.set(0, 0.125, 0.106);
  chestGroup.add(shirtChest);

  // Subtle gold neck chain
  const chainTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.003, 8, 24, Math.PI * 1.15),
    goldAccentMat,
  );
  chainTorus.position.set(0, 0.224, 0.068);
  chainTorus.rotation.x = Math.PI * 0.62;
  chainTorus.rotation.z = -Math.PI * 0.075;
  chestGroup.add(chainTorus);

  // Tailored satin lapels contoured neatly along the chest front
  const lapelShape = new THREE.Shape();
  lapelShape.moveTo(0, 0);
  lapelShape.lineTo(0.046, 0.21);
  lapelShape.lineTo(0.076, 0.19);
  lapelShape.lineTo(0.036, 0.08);
  lapelShape.lineTo(0.008, -0.02);
  lapelShape.closePath();

  const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });

  const leftLapel = new THREE.Mesh(lapelGeo, lapelSatinMat);
  leftLapel.position.set(0.022, 0.02, 0.136);
  leftLapel.rotation.y = 0.22;
  leftLapel.rotation.x = -0.14;
  chestGroup.add(leftLapel);

  const rightLapel = new THREE.Mesh(lapelGeo, lapelSatinMat);
  rightLapel.scale.x = -1;
  rightLapel.position.set(-0.022, 0.02, 0.136);
  rightLapel.rotation.y = -0.22;
  rightLapel.rotation.x = -0.14;
  chestGroup.add(rightLapel);

  // Pocket square
  const pocketSquare = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.02, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xe6c88a, roughness: 0.48 }),
  );
  pocketSquare.position.set(0.105, 0.13, 0.126);
  pocketSquare.rotation.z = -0.18;
  pocketSquare.rotation.y = 0.25;
  chestGroup.add(pocketSquare);

  // Jacket buttons
  const buttonGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 14);
  for (let b = 0; b < 2; b++) {
    const btn = new THREE.Mesh(buttonGeo, lapelSatinMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.02 - b * 0.075, 0.114);
    torso.add(btn);
  }

  // --- NECK & SEAMLESS SCULPTED HEAD ---
  const neck = new THREE.Group();
  neck.position.set(0, 0.252, 0.005);
  chest.add(neck);

  const neckPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.049, 0.05),
    new THREE.Vector2(0.047, 0.105),
    new THREE.Vector2(0.0, 0.115),
  ];
  const neckMesh = new THREE.Mesh(new THREE.LatheGeometry(neckPoints, 20), skinMat);
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const collarRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.061, 0.067, 0.04, 20, 1, true, Math.PI * 0.22, Math.PI * 1.56),
    shirtMat,
  );
  collarRing.position.set(0, 0.015, 0.003);
  neck.add(collarRing);

  const head = new THREE.Group();
  head.position.set(0, 0.102, 0.01);
  neck.add(head);

  const headWorldTarget = new THREE.Object3D();
  headWorldTarget.position.set(0, 0.07, 0.05);
  head.add(headWorldTarget);

  // Sculpted cranium & cheek volume
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.098, 28, 24), skinMat);
  cranium.position.set(0, 0.076, -0.004);
  cranium.scale.set(0.86, 1.04, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Seamless upper-face cheek & maxilla bridge (blends smoothly down behind upper lip)
  const faceVolume = new THREE.Mesh(new THREE.SphereGeometry(0.076, 22, 18), skinMat);
  faceVolume.position.set(0, 0.048, 0.018);
  faceVolume.scale.set(0.95, 0.92, 0.94);
  head.add(faceVolume);

  // Sculpted nose bridge & tip
  const noseBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.011, 0.044, 10),
    skinMat,
  );
  noseBridge.position.set(0, 0.064, 0.088);
  noseBridge.rotation.x = -0.26;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10), skinMat);
  noseTip.position.set(0, 0.045, 0.096);
  noseTip.scale.set(1.05, 0.8, 0.95);
  head.add(noseTip);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.02, 12, 10);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(0.082, 0.062, -0.004);
  leftEar.scale.set(0.4, 1.05, 0.72);
  head.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(-0.082, 0.062, -0.004);
  rightEar.scale.set(0.4, 1.05, 0.72);
  head.add(rightEar);

  // Expressive eyes, irises, pupils, eyelids & natural curved eyebrows
  const eyeScleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f2ec,
    roughness: 0.14,
    clearcoat: 0.9,
  });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x452d1f, roughness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.15 });

  const leftEyelid = new THREE.Mesh(
    new THREE.SphereGeometry(0.0145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skinMat,
  );
  const rightEyelid = new THREE.Mesh(
    new THREE.SphereGeometry(0.0145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skinMat,
  );

  const makeBrow = (side: number) => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.014, 0.096, 0.082),
      new THREE.Vector3(side * 0.032, 0.101, 0.083),
      new THREE.Vector3(side * 0.049, 0.096, 0.075),
    ]);
    return new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.0042, 6, false), hairMat);
  };
  const leftEyebrow = makeBrow(1);
  const rightEyebrow = makeBrow(-1);
  head.add(leftEyebrow);
  head.add(rightEyebrow);

  [-1, 1].forEach((side) => {
    const ex = side * 0.03;
    const ey = 0.074;
    const ez = 0.074;

    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.0128, 16, 14), eyeScleraMat);
    eyeBall.position.set(ex, ey, ez);
    head.add(eyeBall);

    const iris = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.004, 14), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.set(ex, ey, ez + 0.0112);
    head.add(iris);

    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0045, 12), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(ex, ey, ez + 0.0118);
    head.add(pupil);

    const lid = side === 1 ? leftEyelid : rightEyelid;
    lid.position.set(ex, ey, ez);
    lid.rotation.x = -0.82;
    head.add(lid);
  });

  // Mouth cavity, upper teeth & upper lip
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 12), mouthInnerMat);
  mouthCavity.position.set(0, 0.02, 0.064);
  mouthCavity.scale.set(1.18, 0.65, 0.68);
  head.add(mouthCavity);

  const upperTeeth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.006, 14, 1, false, -0.75, 1.5),
    teethMat,
  );
  upperTeeth.position.set(0, 0.026, 0.066);
  head.add(upperTeeth);

  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, 0.024, 0.079),
    new THREE.Vector3(-0.009, 0.029, 0.088),
    new THREE.Vector3(0, 0.028, 0.09),
    new THREE.Vector3(0.009, 0.029, 0.088),
    new THREE.Vector3(0.022, 0.024, 0.079),
  ]);
  const upperLip = new THREE.Mesh(
    new THREE.TubeGeometry(upperLipCurve, 14, 0.0042, 8, false),
    lipMat,
  );
  head.add(upperLip);

  // --- ARTICULATED JAW GROUP (Seamless connection to cheeks/ears) ---
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, 0.036, 0.006);
  head.add(jawGroup);

  // Back jaw bridge so opening the mouth never leaves an empty gap under the ears
  const jawBridge = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), skinMat);
  jawBridge.position.set(0, -0.016, 0.012);
  jawBridge.scale.set(0.95, 0.72, 1.05);
  jawGroup.add(jawBridge);

  const chinMesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 16), skinMat);
  chinMesh.position.set(0, -0.028, 0.042);
  chinMesh.scale.set(1.02, 0.76, 1.04);
  chinMesh.castShadow = true;
  jawGroup.add(chinMesh);

  const lowerTeeth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.0055, 14, 1, false, -0.7, 1.4),
    teethMat,
  );
  lowerTeeth.position.set(0, -0.013, 0.056);
  jawGroup.add(lowerTeeth);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), lipMat);
  tongue.position.set(0, -0.015, 0.051);
  tongue.scale.set(1.05, 0.45, 1.2);
  jawGroup.add(tongue);

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.021, -0.011, 0.072),
    new THREE.Vector3(-0.009, -0.015, 0.08),
    new THREE.Vector3(0, -0.016, 0.081),
    new THREE.Vector3(0.009, -0.015, 0.08),
    new THREE.Vector3(0.021, -0.011, 0.072),
  ]);
  const lowerLip = new THREE.Mesh(
    new THREE.TubeGeometry(lowerLipCurve, 14, 0.0044, 8, false),
    lipMat,
  );
  jawGroup.add(lowerLip);

  // --- ORGANIC SCULPTED SWEPT-BACK HAIRSTYLE (Natural hairline above forehead) ---
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.098, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat,
  );
  hairCrown.position.set(0, 0.096, -0.014);
  hairCrown.scale.set(0.89, 1.02, 1.0);
  hairCrown.rotation.x = -0.44;
  hairCrown.castShadow = true;
  head.add(hairCrown);

  // Smooth sculpted pompadour wave swept back over crown
  const pompWave = new THREE.Mesh(new THREE.SphereGeometry(0.066, 20, 16), hairMat);
  pompWave.position.set(0, 0.152, 0.006);
  pompWave.scale.set(0.95, 0.58, 1.25);
  pompWave.rotation.x = -0.28;
  pompWave.castShadow = true;
  head.add(pompWave);

  const frontLock = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), hairMat);
  frontLock.position.set(0.014, 0.152, 0.046);
  frontLock.scale.set(1.02, 0.52, 0.92);
  frontLock.rotation.x = -0.34;
  head.add(frontLock);

  [-1, 1].forEach((side) => {
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), hairMat);
    sideHair.position.set(side * 0.068, 0.102, -0.02);
    sideHair.scale.set(0.5, 1.05, 1.48);
    head.add(sideHair);
  });

  // --- HELPER: ARTICULATED ARM BUILDER (Tucked organic blazer shoulders) ---
  function buildArm(isRight: boolean) {
    const sideSign = isRight ? -1 : 1; // Right = -X, Left = +X
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.188, 0.198, 0.0);
    chest.add(shoulder);

    // Compact tucked shoulder cap blended smoothly into blazer torso
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 14), jacketMat);
    shoulderCap.scale.set(0.92, 0.98, 0.92);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperSleevePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.048, 0.0),
      new THREE.Vector2(0.043, -0.14),
      new THREE.Vector2(0.039, -0.28),
      new THREE.Vector2(0.0, -0.28),
    ];
    const upperSleeve = new THREE.Mesh(new THREE.LatheGeometry(upperSleevePoints, 16), jacketMat);
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.039, 14, 12), jacketMat);
    elbow.add(elbowJoint);

    const forearmPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.039, 0.0),
      new THREE.Vector2(0.034, -0.13),
      new THREE.Vector2(0.031, -0.24),
      new THREE.Vector2(0.0, -0.24),
    ];
    const forearm = new THREE.Mesh(new THREE.LatheGeometry(forearmPoints, 16), jacketMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.027, 0.026, 16), shirtMat);
    cuff.position.y = -0.246;
    elbow.add(cuff);

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.265, 0);
    elbow.add(wrist);

    if (!isRight) {
      const watchBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.014, 16),
        silverAccentMat,
      );
      watchBand.position.y = -0.002;
      wrist.add(watchBand);
    }

    const palmShape = makeRoundedRectShape(0.054, 0.066, 0.014);
    const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    palmGeo.center();
    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.position.set(0, -0.038, 0);
    palm.rotation.y = Math.PI / 2;
    palm.castShadow = true;
    wrist.add(palm);

    const fingerXOffsets = [-0.017, -0.006, 0.006, 0.017];
    const fingerLengths = [0.05, 0.056, 0.052, 0.042];

    for (let f = 0; f < 4; f++) {
      const knuckle = new THREE.Group();
      knuckle.position.set(0, -0.068, fingerXOffsets[f] * sideSign);
      wrist.add(knuckle);

      const seg1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0056, 0.005, fingerLengths[f] * 0.55, 8),
        skinMat,
      );
      seg1.position.y = -fingerLengths[f] * 0.275;
      knuckle.add(seg1);

      const midJoint = new THREE.Group();
      midJoint.position.y = -fingerLengths[f] * 0.55;
      knuckle.add(midJoint);

      const seg2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.004, fingerLengths[f] * 0.45, 8),
        skinMat,
      );
      seg2.position.y = -fingerLengths[f] * 0.225;
      midJoint.add(seg2);

      if (isRight) {
        // Curled around the mic barrel!
        knuckle.rotation.z = -1.2;
        midJoint.rotation.z = -1.1;
      } else {
        knuckle.rotation.z = 0.25 + f * 0.06;
        midJoint.rotation.z = 0.35 + f * 0.05;
      }
    }

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(sideSign * -0.012, -0.024, 0.022);
    wrist.add(thumbPivot);
    const thumbMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0066, 0.0056, 0.04, 8),
      skinMat,
    );
    thumbMesh.position.y = -0.02;
    thumbPivot.add(thumbMesh);

    if (isRight) {
      thumbPivot.rotation.z = 0.85;
      thumbPivot.rotation.x = -0.55;
    } else {
      thumbPivot.rotation.z = -0.45;
      thumbPivot.rotation.x = -0.25;
    }

    return { shoulder, elbow, wrist };
  }

  const rightArm = buildArm(true);
  const leftArm = buildArm(false);

  // Mount the microphone so the +Y ball grille points UP & BACK directly toward his mouth!
  // In rightArm.wrist space, -Y points up-forward along the forearm toward the face.
  // Rotating X by ~2.55 rad (~146°) flips +Y to point up-back toward the singer's lips!
  const micRig = createHandheldMicrophone(textures);
  micRig.group.position.set(0.018, -0.05, 0.004);
  micRig.group.rotation.set(2.08, 0.0, -0.18);
  rightArm.wrist.add(micRig.group);

  // --- ARTICULATED LEGS & CHELSEA BOOTS ---
  function buildLeg(isRight: boolean) {
    const sideSign = isRight ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.105, -0.02, 0);
    pelvis.add(hip);

    const thighPoints = [
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(0.086, 0.0),
      new THREE.Vector2(0.08, -0.2),
      new THREE.Vector2(0.062, -0.43),
      new THREE.Vector2(0.0, -0.43),
    ];
    const thigh = new THREE.Mesh(new THREE.LatheGeometry(thighPoints, 18), trouserMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), trouserMat);
    knee.add(kneeJoint);

    const shinPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.06, 0.0),
      new THREE.Vector2(0.058, -0.18),
      new THREE.Vector2(0.045, -0.41),
      new THREE.Vector2(0.0, -0.41),
    ];
    const shin = new THREE.Mesh(new THREE.LatheGeometry(shinPoints, 18), trouserMat);
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.41, 0);
    knee.add(ankle);

    const bootShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.047, 0.075, 16),
      leatherMat,
    );
    bootShaft.position.set(0, -0.022, 0.004);
    bootShaft.castShadow = true;
    ankle.add(bootShaft);

    const bootVamp = new THREE.Mesh(new THREE.SphereGeometry(0.047, 16, 12), leatherMat);
    bootVamp.position.set(0, -0.055, 0.055);
    bootVamp.scale.set(0.92, 0.62, 1.85);
    bootVamp.castShadow = true;
    ankle.add(bootVamp);

    const soleShape = makeRoundedRectShape(0.09, 0.22, 0.036);
    const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    soleGeo.rotateX(Math.PI / 2);
    const sole = new THREE.Mesh(soleGeo, rubberSoleMat);
    sole.position.set(0, -0.066, 0.045);
    sole.castShadow = true;
    ankle.add(sole);

    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.024, 0.062), rubberSoleMat);
    heel.position.set(0, -0.074, -0.018);
    ankle.add(heel);

    return { hip, knee, ankle };
  }

  const leftLeg = buildLeg(false);
  const rightLeg = buildLeg(true);

  function applyPose(pose: SingerPose): void {
    pelvis.position.set(pose.pelvisPos.x, pose.pelvisPos.y, pose.pelvisPos.z);
    pelvis.rotation.set(pose.pelvisRot.x, pose.pelvisRot.y, pose.pelvisRot.z);

    torso.rotation.set(pose.torsoRot.x, pose.torsoRot.y, pose.torsoRot.z);
    chest.rotation.set(pose.chestRot.x, pose.chestRot.y, pose.chestRot.z);
    chestGroup.scale.set(pose.chestBreathScale, 1, pose.chestBreathScale);

    neck.rotation.set(pose.neckRot.x, pose.neckRot.y, pose.neckRot.z);
    head.rotation.set(pose.headRot.x, pose.headRot.y, pose.headRot.z);

    jawGroup.rotation.x = pose.jawOpen;
    mouthCavity.scale.y = 0.38 + pose.jawOpen * 2.1;
    upperLip.scale.x = 1 + pose.lipSpread * 0.14;
    lowerLip.scale.x = 1 + pose.lipSpread * 0.14;

    const lidAngle = -0.82 + pose.blinkAmount * 0.98;
    leftEyelid.rotation.x = lidAngle;
    rightEyelid.rotation.x = lidAngle;
    leftEyebrow.position.y = pose.eyebrowLift * 0.007;
    rightEyebrow.position.y = pose.eyebrowLift * 0.007;

    rightArm.shoulder.rotation.set(
      pose.rightShoulderRot.x,
      pose.rightShoulderRot.y,
      pose.rightShoulderRot.z,
    );
    rightArm.elbow.rotation.set(
      pose.rightElbowRot.x,
      pose.rightElbowRot.y,
      pose.rightElbowRot.z,
    );
    rightArm.wrist.rotation.set(
      pose.rightWristRot.x,
      pose.rightWristRot.y,
      pose.rightWristRot.z,
    );

    leftArm.shoulder.rotation.set(
      pose.leftShoulderRot.x,
      pose.leftShoulderRot.y,
      pose.leftShoulderRot.z,
    );
    leftArm.elbow.rotation.set(
      pose.leftElbowRot.x,
      pose.leftElbowRot.y,
      pose.leftElbowRot.z,
    );
    leftArm.wrist.rotation.set(
      pose.leftWristRot.x,
      pose.leftWristRot.y,
      pose.leftWristRot.z,
    );

    leftLeg.hip.rotation.set(pose.leftHipRot.x, pose.leftHipRot.y, pose.leftHipRot.z);
    leftLeg.knee.rotation.x = pose.leftKneeBend;
    leftLeg.ankle.rotation.x = pose.leftAnkleRotX;

    rightLeg.hip.rotation.set(pose.rightHipRot.x, pose.rightHipRot.y, pose.rightHipRot.z);
    rightLeg.knee.rotation.x = pose.rightKneeBend;
    rightLeg.ankle.rotation.x = pose.rightAnkleRotX;
  }

  return {
    group: root,
    micRig,
    headWorldTarget,
    applyPose,
  };
}
