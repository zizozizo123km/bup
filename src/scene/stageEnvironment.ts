import * as THREE from 'three';
import type { StageMood } from './types';
import type { StageTextureSet } from './textures';
import { createStageMicStand } from './microphoneModel';

export interface StageEnvironmentRig {
  group: THREE.Group;
  keyLight: THREE.SpotLight;
  rimLight: THREE.SpotLight;
  footLight: THREE.PointLight;
  hemiLight: THREE.HemisphereLight;
  lightBeams: THREE.Mesh[];
  parLenses: THREE.MeshStandardMaterial[];
  dustPoints: THREE.Points;
  stageEdgeLedMat: THREE.MeshStandardMaterial;
  applyMood: (mood: StageMood, vocalPulse: number, elapsed: number) => void;
}

function createWedgeMonitor(textures: StageTextureSet): THREE.Group {
  const monitor = new THREE.Group();

  const cabMat = new THREE.MeshStandardMaterial({
    color: 0x17191f,
    roughness: 0.78,
    metalness: 0.12,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.speakerGrilleMap,
    roughness: 0.48,
    metalness: 0.55,
  });
  const metalCornerMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.3,
    metalness: 0.85,
  });

  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0);
  shape.lineTo(0.22, 0);
  shape.lineTo(0.18, 0.24);
  shape.lineTo(-0.08, 0.34);
  shape.lineTo(-0.22, 0.18);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.31);
  bodyGeo.rotateY(Math.PI / 2);

  const body = new THREE.Mesh(bodyGeo, cabMat);
  body.castShadow = true;
  body.receiveShadow = true;
  monitor.add(body);

  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.28), grilleMat);
  grille.position.set(0, 0.2, 0.075);
  grille.rotation.x = -0.92;
  monitor.add(grille);

  [-1, 1].forEach((side) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.12), metalCornerMat);
    handle.position.set(side * 0.32, 0.13, 0);
    monitor.add(handle);
  });

  return monitor;
}

function createAmpStack(textures: StageTextureSet): THREE.Group {
  const stack = new THREE.Group();
  const tolexMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.82,
    metalness: 0.05,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.speakerGrilleMap,
    roughness: 0.55,
    metalness: 0.45,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2d0,
    roughness: 0.24,
    metalness: 0.88,
  });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.86, 0.46), tolexMat);
  cab.position.y = 0.43;
  cab.castShadow = true;
  cab.receiveShadow = true;
  stack.add(cab);

  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), grilleMat);
  grille.position.set(0, 0.43, 0.232);
  stack.add(grille);

  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.28, 0.38), tolexMat);
  headBox.position.y = 1.0;
  headBox.castShadow = true;
  stack.add(headBox);

  const faceplate = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.12), chromeMat);
  faceplate.position.set(0, 0.97, 0.192);
  stack.add(faceplate);

  const knobGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.016, 10);
  knobGeo.rotateX(Math.PI / 2);
  for (let k = 0; k < 6; k++) {
    const knob = new THREE.Mesh(knobGeo, chromeMat);
    knob.position.set(-0.22 + k * 0.075, 0.97, 0.2);
    stack.add(knob);
  }

  return stack;
}

function createStageTrussRig(textures: StageTextureSet): {
  trussGroup: THREE.Group;
  lightBeams: THREE.Mesh[];
  parLenses: THREE.MeshStandardMaterial[];
} {
  const trussGroup = new THREE.Group();
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0x8a95a5,
    metalness: 0.88,
    roughness: 0.3,
  });
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    metalness: 0.6,
    roughness: 0.4,
  });

  const chordGeo = new THREE.CylinderGeometry(0.025, 0.025, 4.6, 8);
  const towerXs = [-4.8, 4.8];
  towerXs.forEach((tx) => {
    const tower = new THREE.Group();
    tower.position.set(tx, 2.3, -2.5);
    [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ].forEach(([ox, oz]) => {
      const pole = new THREE.Mesh(chordGeo, aluMat);
      pole.position.set(ox, 0, oz);
      tower.add(pole);
    });
    trussGroup.add(tower);
  });

  const spanGeo = new THREE.CylinderGeometry(0.026, 0.026, 10.0, 8);
  spanGeo.rotateZ(Math.PI / 2);
  [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ].forEach(([oy, oz]) => {
    const rail = new THREE.Mesh(spanGeo, aluMat);
    rail.position.set(0, 4.45 + oy, -2.5 + oz);
    trussGroup.add(rail);
  });

  const braceGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.56, 6);
  const braceCount = 40;
  const braces = new THREE.InstancedMesh(braceGeo, aluMat, braceCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const x = -4.75 + i * 0.5;
    dummy.position.set(x, 4.45, -2.32);
    dummy.rotation.set(0, 0, i % 2 === 0 ? 0.65 : -0.65);
    dummy.updateMatrix();
    braces.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(x, 4.45, -2.68);
    dummy.rotation.set(0, 0, i % 2 === 0 ? -0.65 : 0.65);
    dummy.updateMatrix();
    braces.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  braces.instanceMatrix.needsUpdate = true;
  braces.computeBoundingSphere();
  trussGroup.add(braces);

  const lightBeams: THREE.Mesh[] = [];
  const parLenses: THREE.MeshStandardMaterial[] = [];
  const parXs = [-3.2, -1.6, 0, 1.6, 3.2];

  parXs.forEach((px, idx) => {
    const par = new THREE.Group();
    par.position.set(px, 4.18, -2.35);
    par.lookAt(px * 0.45, 0.4, -0.4);

    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.26, 16), housingMat);
    can.rotation.x = Math.PI / 2;
    par.add(can);

    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: idx === 2 ? 0xffd29d : 0x4fa8ff,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    parLenses.push(lensMat);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.098, 16), lensMat);
    lens.position.z = 0.132;
    par.add(lens);

    // Subtle feathered atmospheric beam (narrow, low opacity so it frames without washing out the singer)
    const beamMat = new THREE.MeshBasicMaterial({
      color: idx === 2 ? 0xffd29d : 0x4fa8ff,
      alphaMap: textures.lightBeamMap,
      transparent: true,
      opacity: idx === 2 ? 0.08 : 0.055,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.CylinderGeometry(0.09, 0.56, 4.4, 18, 1, true);
    beamGeo.translate(0, -2.2, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.z = 0.14;
    par.add(beam);
    lightBeams.push(beam);

    trussGroup.add(par);
  });

  return { trussGroup, lightBeams, parLenses };
}

export function createStageEnvironment(
  textures: StageTextureSet,
  isSoftwareGl: boolean,
): StageEnvironmentRig {
  const group = new THREE.Group();
  group.name = 'ConcertStage';

  // --- 1. MAIN STAGE DECK ---
  const stageW = 14.0;
  const stageD = 8.4;
  const stageH = 0.85;

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.008,
    roughness: 0.48,
    metalness: 0.06,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(stageW, stageH, stageD), deckMat);
  deck.position.set(0, -stageH / 2, -0.4);
  deck.receiveShadow = true;
  group.add(deck);

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.88,
    roughness: 0.28,
  });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(stageW + 0.04, 0.06, 0.06), trimMat);
  frontTrim.position.set(0, -0.025, 3.81);
  group.add(frontTrim);

  const stageEdgeLedMat = new THREE.MeshStandardMaterial({
    color: 0xffb36b,
    emissive: 0xff9642,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  });
  const frontLed = new THREE.Mesh(new THREE.BoxGeometry(stageW - 0.3, 0.018, 0.02), stageEdgeLedMat);
  frontLed.position.set(0, -0.065, 3.815);
  group.add(frontLed);

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(stageW - 0.04, stageH - 0.06, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9 }),
  );
  fascia.position.set(0, -stageH / 2 - 0.03, 3.77);
  group.add(fascia);

  const venueFloor = new THREE.Mesh(
    new THREE.CircleGeometry(32, 48),
    new THREE.MeshStandardMaterial({ color: 0x09090d, roughness: 0.88, metalness: 0.05 }),
  );
  venueFloor.rotation.x = -Math.PI / 2;
  venueFloor.position.y = -stageH;
  venueFloor.receiveShadow = true;
  group.add(venueFloor);

  // Center performance rug & contact shadow
  const centerMat = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.38, 0.012, 40),
    new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 0.94, metalness: 0.02 }),
  );
  centerMat.position.set(0, 0.006, 0.3);
  centerMat.receiveShadow = true;
  group.add(centerMat);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.016, 0.3);
  group.add(contactShadow);

  // --- 2. WIDE CURVED VELVET STAGE BACKDROP DRAPE ---
  const curtainGeo = new THREE.CylinderGeometry(
    7.2,
    7.2,
    5.6,
    44,
    1,
    true,
    Math.PI * 0.55,
    Math.PI * 0.9,
  );
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curtainMap,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const curtain = new THREE.Mesh(curtainGeo, curtainMat);
  curtain.position.set(0, 2.7, 2.5);
  group.add(curtain);

  // --- 3. STAGE MONITORS, AMP STACKS & MIC STAND ---
  const leftWedge = createWedgeMonitor(textures);
  leftWedge.position.set(-0.95, 0, 1.95);
  leftWedge.rotation.y = Math.PI - 0.36;
  group.add(leftWedge);

  const rightWedge = createWedgeMonitor(textures);
  rightWedge.position.set(0.95, 0, 1.95);
  rightWedge.rotation.y = Math.PI + 0.36;
  group.add(rightWedge);

  const leftStack = createAmpStack(textures);
  leftStack.position.set(-3.1, 0, -1.7);
  leftStack.rotation.y = 0.35;
  group.add(leftStack);

  const rightStack = createAmpStack(textures);
  rightStack.position.set(3.1, 0, -1.7);
  rightStack.rotation.y = -0.35;
  group.add(rightStack);

  const spareStand = createStageMicStand();
  spareStand.position.set(1.25, 0, -0.35);
  group.add(spareStand);

  // --- 4. OVERHEAD TRUSS & SOFT LIGHT CONES ---
  const { trussGroup, lightBeams, parLenses } = createStageTrussRig(textures);
  group.add(trussGroup);

  // --- 5. SOFT CIRCULAR FLOATING STAGE DUST MOTES ---
  const dustCount = 95;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 7.5;
    dustPositions[i * 3 + 1] = 0.4 + Math.random() * 3.6;
    dustPositions[i * 3 + 2] = -2.0 + Math.random() * 4.2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffdfba,
    map: textures.dustParticleMap,
    size: 0.055,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // --- 6. BALANCED THREE-POINT STAGE LIGHTING (Rich contrast, zero blowout) ---
  const hemiLight = new THREE.HemisphereLight(0x8bb8ff, 0x241812, 0.46);
  group.add(hemiLight);

  const keyLight = new THREE.SpotLight(0xffd29d, 16, 16, Math.PI * 0.25, 0.6, 1.5);
  keyLight.position.set(1.7, 4.1, 3.4);
  keyLight.target.position.set(0, 1.15, 0.3);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 11.0;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);
  group.add(keyLight.target);

  const rimLight = new THREE.SpotLight(0x4fa8ff, 22, 16, Math.PI * 0.34, 0.65, 1.4);
  rimLight.position.set(-1.6, 3.8, -2.4);
  rimLight.target.position.set(0, 1.25, 0.3);
  group.add(rimLight);
  group.add(rimLight.target);

  const footLight = new THREE.PointLight(0xffcca8, 1.35, 7.5, 1.5);
  footLight.position.set(0, 0.6, 1.95);
  group.add(footLight);

  const _keyCol = new THREE.Color();
  const _rimCol = new THREE.Color();
  const _accCol = new THREE.Color();

  function applyMood(mood: StageMood, vocalPulse: number, elapsed: number): void {
    _keyCol.set(mood.keyColor);
    _rimCol.set(mood.rimColor);
    _accCol.set(mood.accentColor);

    keyLight.color.copy(_keyCol);
    rimLight.color.copy(_rimCol);
    keyLight.intensity = 15 + vocalPulse * 4.5;
    rimLight.intensity = 20 + vocalPulse * 7.0;
    footLight.intensity = 1.2 + vocalPulse * 0.45;

    stageEdgeLedMat.emissive.copy(_accCol);
    stageEdgeLedMat.color.copy(_accCol);

    parLenses.forEach((mat, i) => {
      const c = i === 2 ? _keyCol : i % 2 === 0 ? _accCol : _rimCol;
      mat.emissive.copy(c);
      mat.emissiveIntensity = 1.3 + vocalPulse * 0.6;
    });

    lightBeams.forEach((beam, i) => {
      const mat = beam.material as THREE.MeshBasicMaterial;
      const c = i === 2 ? _keyCol : i % 2 === 0 ? _accCol : _rimCol;
      mat.color.copy(c);
      mat.opacity = (i === 2 ? 0.075 : 0.05) + vocalPulse * 0.03;
      if (i !== 2) {
        beam.parent!.rotation.y = Math.sin(elapsed * 0.45 + i) * 0.07 + (i - 2) * -0.07;
      }
    });

    dustMat.color.copy(_keyCol).lerp(_rimCol, 0.3);
    dustPoints.rotation.y = elapsed * 0.015;
  }

  return {
    group,
    keyLight,
    rimLight,
    footLight,
    hemiLight,
    lightBeams,
    parLenses,
    dustPoints,
    stageEdgeLedMat,
    applyMood,
  };
}
