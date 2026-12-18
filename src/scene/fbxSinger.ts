import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import type { EulerAngles, SingerPose } from './types';
import type { StageTextureSet } from './textures';
import { createHandheldMicrophone } from './microphoneModel';
import type { SingerRig } from './singerModel';
import {
  applyCharacterSpaceDelta,
  computeMixamoCharacterDeltas,
} from './mixamoPose';
import { installCh06LipSyncMorphs, type LipSyncTargetInfo } from './lipSyncMorph';

interface RestBoneState {
  bone: THREE.Bone;
  restLocalPos: THREE.Vector3;
  restLocalQuat: THREE.Quaternion;
  restModelQuat: THREE.Quaternion;
  invRestModelQuat: THREE.Quaternion;
}

const TARGET_HEIGHT_METERS = 1.78;
const MODEL_URL = '/models/Ch06_nonPBR.fbx';
const ROUGHNESS_1001_URL = '/models/ch06/roughness_1001.jpg';
const ROUGHNESS_1002_URL = '/models/ch06/roughness_1002.jpg';

const _euler = new THREE.Euler();
const _deltaQ = new THREE.Quaternion();
const _scratchQ = new THREE.Quaternion();
const _qx = new THREE.Quaternion();
const _qy = new THREE.Quaternion();
const _qz = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

function setDeltaXYZ(
  out: THREE.Quaternion,
  angles: EulerAngles,
  order: 'ZYX' | 'YXZ' = 'YXZ',
): THREE.Quaternion {
  _qx.setFromAxisAngle(_axisX, angles.x);
  _qy.setFromAxisAngle(_axisY, angles.y);
  _qz.setFromAxisAngle(_axisZ, angles.z);
  if (order === 'ZYX') {
    // Apply Z first (swing arm down from T-pose), then X (pitch forward), then Y (tuck inward)
    out.copy(_qy).multiply(_qx).multiply(_qz);
  } else {
    out.copy(_qy).multiply(_qx).multiply(_qz);
  }
  return out;
}

function findBone(bones: Map<string, RestBoneState>, suffix: string): RestBoneState | undefined {
  for (const [name, state] of bones.entries()) {
    if (name === suffix || name.endsWith(':' + suffix) || name.endsWith(suffix)) {
      return state;
    }
  }
  return undefined;
}

function upgradeCharacterMaterials(
  root: THREE.Object3D,
  roughness1001: THREE.Texture | null,
  roughness1002: THREE.Texture | null,
): void {
  // First pass: find the main body diffuse/normal maps so eyelashes can share them cleanly
  let bodyDiffuseMap: THREE.Texture | null = null;
  let bodyNormalMap: THREE.Texture | null = null;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const phong = mat as THREE.MeshPhongMaterial;
      if (mat.name.includes('Ch06_body') && !mat.name.includes('body1')) {
        if (phong.map) bodyDiffuseMap = phong.map;
        if (phong.normalMap) bodyNormalMap = phong.normalMap;
      }
    }
  });

  if (bodyDiffuseMap) {
    (bodyDiffuseMap as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
  }

  root.traverse((obj) => {
    const mesh = obj as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const newMats = oldMats.map((oldMat) => {
      const phong = oldMat as THREE.MeshPhongMaterial;
      const matName = oldMat.name || '';
      const isEyelashes = /eyelash/i.test(matName);
      const isBody1 = /body1/i.test(matName);

      if (phong.map) {
        phong.map.colorSpace = THREE.SRGBColorSpace;
      }

      if (isEyelashes) {
        return new THREE.MeshStandardMaterial({
          name: matName,
          map: phong.map ?? bodyDiffuseMap,
          normalMap: phong.normalMap ?? bodyNormalMap,
          color: 0xffffff,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.72,
          metalness: 0.0,
          transparent: false,
          opacity: 1.0,
        });
      }

      // Use real inverted Mixamo glossiness maps as PBR roughness maps so the cotton
      // hoodie/joggers render soft matte while headphones & shoe accents stay crisp.
      // (Note: Mixamo exports TransparencyFactor=1.0 on opaque mats, so force opaque.)
      const roughMap = isBody1 ? roughness1002 : roughness1001;
      const stdMat = new THREE.MeshStandardMaterial({
        name: matName,
        map: phong.map ?? null,
        normalMap: phong.normalMap ?? null,
        normalScale: new THREE.Vector2(isBody1 ? 0.8 : 0.72, isBody1 ? 0.8 : 0.72),
        roughnessMap: roughMap ?? null,
        roughness: roughMap ? 1.0 : isBody1 ? 0.84 : 0.78,
        metalness: 0.0,
        envMapIntensity: isBody1 ? 0.55 : 0.52,
        color: 0xffffff,
        transparent: false,
        opacity: 1.0,
        alphaTest: 0,
      });
      return stdMat;
    });

    mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
    oldMats.forEach((m) => m.dispose());
  });
}

function curlFingersForGrip(
  bones: Map<string, RestBoneState>,
  side: 'Right' | 'Left',
): void {
  const fingers = ['Index', 'Middle', 'Ring', 'Pinky'];
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const curls = side === 'Right' ? [1.32, 1.44, 1.1] : [0.34 + i * 0.06, 0.38 + i * 0.05, 0.24];
    for (let seg = 1; seg <= 3; seg++) {
      const b = findBone(bones, `${side}Hand${f}${seg}`);
      if (!b) continue;
      // Right hand in T-pose: fingers extend -X, palm faces -Y -> +Z curls down into palm.
      // Left hand in T-pose: fingers extend +X, palm faces -Y -> -Z curls down into palm.
      const sign = side === 'Right' ? 1 : -1;
      _deltaQ.setFromAxisAngle(_axisZ, sign * curls[seg - 1]);
      applyCharacterSpaceDelta(
        b.bone,
        b.restLocalQuat,
        b.restModelQuat,
        b.invRestModelQuat,
        _deltaQ,
        _scratchQ,
      );
    }
  }

  // Wrap right thumb snugly inward (+ry toward palm/shoulder, +rz down into grip) around mic barrel
  if (side === 'Right') {
    const thumbAngles: Array<[string, number, number, number]> = [
      ['RightHandThumb1', 0.08, 0.55, 0.85],
      ['RightHandThumb2', 0.0, 0.28, 0.72],
      ['RightHandThumb3', 0.0, 0.14, 0.55],
    ];
    for (const [nm, rx, ry, rz] of thumbAngles) {
      const b = findBone(bones, nm);
      if (!b) continue;
      _euler.set(rx, ry, rz, 'YXZ');
      _deltaQ.setFromEuler(_euler);
      applyCharacterSpaceDelta(
        b.bone,
        b.restLocalQuat,
        b.restModelQuat,
        b.invRestModelQuat,
        _deltaQ,
        _scratchQ,
      );
    }
  } else {
    const thumbAngles: Array<[string, number, number, number]> = [
      ['LeftHandThumb1', 0.1, -0.18, -0.32],
      ['LeftHandThumb2', 0.0, 0.0, -0.22],
    ];
    for (const [nm, rx, ry, rz] of thumbAngles) {
      const b = findBone(bones, nm);
      if (!b) continue;
      _euler.set(rx, ry, rz, 'YXZ');
      _deltaQ.setFromEuler(_euler);
      applyCharacterSpaceDelta(
        b.bone,
        b.restLocalQuat,
        b.restModelQuat,
        b.invRestModelQuat,
        _deltaQ,
        _scratchQ,
      );
    }
  }
}

export async function loadFbxSingerModel(
  textures: StageTextureSet,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<SingerRig> {
  const loader = new FBXLoader();

  const fbxPromise = new Promise<THREE.Group>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });

    loader.load(
      MODEL_URL,
      (obj) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(obj);
      },
      (evt) => {
        if (evt.total > 0 && onProgress) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => {
        signal?.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });

  const texLoader = new THREE.TextureLoader();
  const loadLinearTex = (url: string) =>
    new Promise<THREE.Texture | null>((resolve) => {
      texLoader.load(
        url,
        (t) => {
          t.colorSpace = THREE.NoColorSpace;
          t.flipY = true;
          t.needsUpdate = true;
          resolve(t);
        },
        undefined,
        () => resolve(null),
      );
    });

  const [fbx, roughness1001, roughness1002] = await Promise.all([
    fbxPromise,
    loadLinearTex(ROUGHNESS_1001_URL),
    loadLinearTex(ROUGHNESS_1002_URL),
  ]);

  if (signal?.aborted) {
    roughness1001?.dispose();
    roughness1002?.dispose();
    throw new DOMException('Aborted', 'AbortError');
  }

  upgradeCharacterMaterials(fbx, roughness1001, roughness1002);

  // Measure rest-pose bounds & normalize cleanly to ~1.78m tall, feet flush on stage y = 0
  fbx.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(fbx);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const scale = rawSize.y > 0.001 ? TARGET_HEIGHT_METERS / rawSize.y : 0.01;
  fbx.scale.setScalar(scale);
  fbx.position.set(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale);

  const root = new THREE.Group();
  root.name = 'SingerRoot';
  root.add(fbx);
  root.updateMatrixWorld(true);

  // Record every bone's exact rest-pose local & character-space transforms
  const invRootQuat = new THREE.Quaternion();
  root.getWorldQuaternion(invRootQuat).invert();

  const boneMap = new Map<string, RestBoneState>();
  const worldQ = new THREE.Quaternion();
  fbx.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const bone = obj as THREE.Bone;
      bone.getWorldQuaternion(worldQ);
      const restModelQuat = invRootQuat.clone().multiply(worldQ);
      boneMap.set(bone.name, {
        bone,
        restLocalPos: bone.position.clone(),
        restLocalQuat: bone.quaternion.clone(),
        restModelQuat,
        invRestModelQuat: restModelQuat.clone().invert(),
      });
    }
  });

  const hips = findBone(boneMap, 'Hips');
  const spine = findBone(boneMap, 'Spine');
  const spine1 = findBone(boneMap, 'Spine1');
  const spine2 = findBone(boneMap, 'Spine2');
  const neck = findBone(boneMap, 'Neck');
  const head = findBone(boneMap, 'Head');
  const rightShoulder = findBone(boneMap, 'RightShoulder');
  const rightArm = findBone(boneMap, 'RightArm');
  const rightForeArm = findBone(boneMap, 'RightForeArm');
  const rightHand = findBone(boneMap, 'RightHand');
  const leftShoulder = findBone(boneMap, 'LeftShoulder');
  const leftArm = findBone(boneMap, 'LeftArm');
  const leftForeArm = findBone(boneMap, 'LeftForeArm');
  const leftHand = findBone(boneMap, 'LeftHand');
  const leftUpLeg = findBone(boneMap, 'LeftUpLeg');
  const leftLeg = findBone(boneMap, 'LeftLeg');
  const leftFoot = findBone(boneMap, 'LeftFoot');
  const rightUpLeg = findBone(boneMap, 'RightUpLeg');
  const rightLeg = findBone(boneMap, 'RightLeg');
  const rightFoot = findBone(boneMap, 'RightFoot');

  const headWorldTarget = new THREE.Object3D();
  headWorldTarget.position.set(0, 1.56, 0.08);
  if (head) {
    head.bone.add(headWorldTarget);
    headWorldTarget.position.set(0, 0.08 / scale, 0.05 / scale);
  } else {
    root.add(headWorldTarget);
  }

  // Install real procedural 3D lip-sync morph targets (`jawOpen` + `lipWide`) onto Ch06 mesh
  let lipSync: LipSyncTargetInfo | null = null;
  fbx.traverse((obj) => {
    if (!lipSync && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      lipSync = installCh06LipSyncMorphs(obj as THREE.SkinnedMesh, head?.bone);
    }
  });

  // Curl fingers naturally before placing the mic inside the gripped right palm
  curlFingersForGrip(boneMap, 'Right');
  curlFingersForGrip(boneMap, 'Left');

  // Build wireless handheld mic & attach cleanly inside the right hand palm
  // in intuitive character-space coordinates (compensating for FBX cm->m scale).
  const micRig = createHandheldMicrophone(textures);
  const micMount = new THREE.Group();
  micMount.name = 'MicHandMount';
  micMount.add(micRig.group);

  if (rightHand) {
    const rightMiddle1 = findBone(boneMap, 'RightHandMiddle1');
    // Compute exact palm center in root/character space
    const handWorldPos = new THREE.Vector3();
    const midWorldPos = new THREE.Vector3();
    rightHand.bone.getWorldPosition(handWorldPos);
    if (rightMiddle1) {
      rightMiddle1.bone.getWorldPosition(midWorldPos);
    } else {
      midWorldPos.copy(handWorldPos).add(new THREE.Vector3(-0.08, 0, 0));
    }

    const palmCenterWorld = handWorldPos.clone().lerp(midWorldPos, 0.52);
    // Drop slightly down into the palm hollow (-Y in T-pose) so barrel rests inside curled fingers
    palmCenterWorld.y -= 0.026;
    palmCenterWorld.z += 0.008;

    rightHand.bone.updateMatrixWorld(true);
    const localPalmPos = rightHand.bone.worldToLocal(palmCenterWorld.clone());
    micMount.position.copy(localPalmPos);

    // Orient mic in rightHand rest-pose character space so grille aims squarely toward the lips
    const desiredCharMicQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.PI * 0.52, 0.05, 0.22, 'YXZ'),
    );
    micMount.quaternion
      .copy(rightHand.invRestModelQuat)
      .multiply(desiredCharMicQuat);

    // Compensate for the FBX scale (~0.00974) so mic renders at realistic ~24 cm length
    micRig.group.scale.setScalar(1 / scale);
    rightHand.bone.add(micMount);
  } else {
    root.add(micMount);
  }

  // Cache foot/toe anchors for exact real-time stage floor grounding (zero float/sink)
  const footAnchors: THREE.Bone[] = [];
  for (const nm of ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) {
    const b = findBone(boneMap, nm);
    if (b) footAnchors.push(b.bone);
  }
  root.updateMatrixWorld(true);
  const _tmpFootPos = new THREE.Vector3();
  let baseLowestFootY = Infinity;
  for (const fb of footAnchors) {
    fb.getWorldPosition(_tmpFootPos);
    if (_tmpFootPos.y < baseLowestFootY) baseLowestFootY = _tmpFootPos.y;
  }
  if (!Number.isFinite(baseLowestFootY)) baseLowestFootY = 0;

  // Cache left-hand finger bones for expressive live curl/open phrasing
  interface FingerJointRef {
    state: RestBoneState;
    baseCurl: number;
    openCurl: number;
  }
  const leftFingerJoints: FingerJointRef[] = [];
  const fingerNames = ['Index', 'Middle', 'Ring', 'Pinky'];
  for (let i = 0; i < fingerNames.length; i++) {
    const f = fingerNames[i];
    const baseCurls = [0.46 + i * 0.08, 0.52 + i * 0.07, 0.36 + i * 0.04];
    const openCurls = [0.06 + i * 0.04, 0.1 + i * 0.04, 0.05 + i * 0.03];
    for (let seg = 1; seg <= 3; seg++) {
      const st = findBone(boneMap, `LeftHand${f}${seg}`);
      if (st) {
        leftFingerJoints.push({
          state: st,
          baseCurl: baseCurls[seg - 1],
          openCurl: openCurls[seg - 1],
        });
      }
    }
  }

  // Track base hip height offset in bone local units (cm -> m)
  const hipsScaleFactor = scale;
  const spine2BaseScale = spine2 ? spine2.bone.scale.clone() : new THREE.Vector3(1, 1, 1);

  // Per-channel inertial smoother so live transitions feel weighty and organic while
  // pausing/stopping snaps immediately to the exact neutral closed-mouth pose.
  let smoothedDeltas: ReturnType<typeof computeMixamoCharacterDeltas> | null = null;
  let smoothedJaw = 0;
  let smoothedWide = 0;

  function dampNum(current: number, target: number, rate: number, dt: number): number {
    return current + (target - current) * (1 - Math.exp(-rate * dt));
  }

  function dampAngles(current: EulerAngles, target: EulerAngles, rate: number, dt: number): void {
    current.x = dampNum(current.x, target.x, rate, dt);
    current.y = dampNum(current.y, target.y, rate, dt);
    current.z = dampNum(current.z, target.z, rate, dt);
  }

  function cloneAngles(a: EulerAngles): EulerAngles {
    return { x: a.x, y: a.y, z: a.z };
  }

  function applyBone(
    state: RestBoneState | undefined,
    angles: EulerAngles,
    order: 'ZYX' | 'YXZ' = 'YXZ',
  ) {
    if (!state) return;
    setDeltaXYZ(_deltaQ, angles, order);
    applyCharacterSpaceDelta(
      state.bone,
      state.restLocalQuat,
      state.restModelQuat,
      state.invRestModelQuat,
      _deltaQ,
      _scratchQ,
    );
  }

  function applyPose(pose: SingerPose, dt?: number): void {
    const target = computeMixamoCharacterDeltas(pose);
    const targetJaw = Math.max(0, Math.min(1, pose.jawOpen / 0.34));
    const targetWide = Math.max(0, Math.min(1, pose.lipSpread * 1.15)) * targetJaw;

    let d = target;
    let jawWeight = targetJaw;
    let wideWeight = targetWide;

    if (!pose.isPlaying || !smoothedDeltas || !dt || dt <= 0) {
      // Snap cleanly on stop/pause (instant exact freeze!) or initial frame
      smoothedDeltas = {
        hipsOffset: { ...target.hipsOffset },
        hips: cloneAngles(target.hips),
        spine: cloneAngles(target.spine),
        spine1: cloneAngles(target.spine1),
        spine2: cloneAngles(target.spine2),
        neck: cloneAngles(target.neck),
        head: cloneAngles(target.head),
        rightShoulder: cloneAngles(target.rightShoulder),
        rightArm: cloneAngles(target.rightArm),
        rightForeArm: cloneAngles(target.rightForeArm),
        rightHand: cloneAngles(target.rightHand),
        leftShoulder: cloneAngles(target.leftShoulder),
        leftArm: cloneAngles(target.leftArm),
        leftForeArm: cloneAngles(target.leftForeArm),
        leftHand: cloneAngles(target.leftHand),
        leftUpLeg: cloneAngles(target.leftUpLeg),
        leftLeg: cloneAngles(target.leftLeg),
        leftFoot: cloneAngles(target.leftFoot),
        rightUpLeg: cloneAngles(target.rightUpLeg),
        rightLeg: cloneAngles(target.rightLeg),
        rightFoot: cloneAngles(target.rightFoot),
        chestBreathScale: target.chestBreathScale,
        leftFingerSpread: target.leftFingerSpread,
      };
      smoothedJaw = targetJaw;
      smoothedWide = targetWide;
      d = smoothedDeltas;
    } else {
      const s = smoothedDeltas;
      const safeDt = Math.min(dt, 0.08);
      s.hipsOffset.x = dampNum(s.hipsOffset.x, target.hipsOffset.x, 7.5, safeDt);
      s.hipsOffset.y = dampNum(s.hipsOffset.y, target.hipsOffset.y, 11.0, safeDt);
      s.hipsOffset.z = dampNum(s.hipsOffset.z, target.hipsOffset.z, 7.5, safeDt);
      dampAngles(s.hips, target.hips, 8.0, safeDt);
      dampAngles(s.spine, target.spine, 8.5, safeDt);
      dampAngles(s.spine1, target.spine1, 9.0, safeDt);
      dampAngles(s.spine2, target.spine2, 9.5, safeDt);
      dampAngles(s.neck, target.neck, 10.5, safeDt);
      dampAngles(s.head, target.head, 11.0, safeDt);
      dampAngles(s.rightShoulder, target.rightShoulder, 10.0, safeDt);
      dampAngles(s.rightArm, target.rightArm, 10.5, safeDt);
      dampAngles(s.rightForeArm, target.rightForeArm, 12.0, safeDt);
      dampAngles(s.rightHand, target.rightHand, 13.0, safeDt);
      dampAngles(s.leftShoulder, target.leftShoulder, 9.5, safeDt);
      dampAngles(s.leftArm, target.leftArm, 9.0, safeDt);
      dampAngles(s.leftForeArm, target.leftForeArm, 10.5, safeDt);
      dampAngles(s.leftHand, target.leftHand, 12.5, safeDt);
      dampAngles(s.leftUpLeg, target.leftUpLeg, 9.5, safeDt);
      dampAngles(s.leftLeg, target.leftLeg, 11.0, safeDt);
      dampAngles(s.leftFoot, target.leftFoot, 12.0, safeDt);
      dampAngles(s.rightUpLeg, target.rightUpLeg, 9.5, safeDt);
      dampAngles(s.rightLeg, target.rightLeg, 11.0, safeDt);
      dampAngles(s.rightFoot, target.rightFoot, 12.0, safeDt);
      s.chestBreathScale = dampNum(s.chestBreathScale, target.chestBreathScale, 8.0, safeDt);
      s.leftFingerSpread = dampNum(s.leftFingerSpread, target.leftFingerSpread, 10.0, safeDt);
      smoothedJaw = dampNum(smoothedJaw, targetJaw, 26.0, safeDt);
      smoothedWide = dampNum(smoothedWide, targetWide, 20.0, safeDt);
      d = s;
      jawWeight = smoothedJaw;
      wideWeight = smoothedWide;
    }

    if (hips) {
      // Hips moves in character meters; divide by FBX scale to convert into bone-local cm units
      hips.bone.position.set(
        hips.restLocalPos.x + d.hipsOffset.x / hipsScaleFactor,
        hips.restLocalPos.y + d.hipsOffset.y / hipsScaleFactor,
        hips.restLocalPos.z + d.hipsOffset.z / hipsScaleFactor,
      );
      applyBone(hips, d.hips);
    }

    applyBone(spine, d.spine);
    applyBone(spine1, d.spine1);
    applyBone(spine2, d.spine2);
    if (spine2) {
      spine2.bone.scale.set(
        spine2BaseScale.x * d.chestBreathScale,
        spine2BaseScale.y,
        spine2BaseScale.z * d.chestBreathScale,
      );
    }

    applyBone(neck, d.neck);
    applyBone(head, d.head);

    applyBone(rightShoulder, d.rightShoulder, 'ZYX');
    applyBone(rightArm, d.rightArm, 'ZYX');
    applyBone(rightForeArm, d.rightForeArm);
    applyBone(rightHand, d.rightHand);

    applyBone(leftShoulder, d.leftShoulder, 'ZYX');
    applyBone(leftArm, d.leftArm, 'ZYX');
    applyBone(leftForeArm, d.leftForeArm);
    applyBone(leftHand, d.leftHand);

    // Dynamic left-hand fingers: softly curled near chest, gracefully open on expressive reaches
    const spread = Math.max(0, Math.min(1, d.leftFingerSpread));
    for (let i = 0; i < leftFingerJoints.length; i++) {
      const fj = leftFingerJoints[i];
      const curl = fj.baseCurl + (fj.openCurl - fj.baseCurl) * spread;
      _deltaQ.setFromAxisAngle(_axisZ, -curl);
      applyCharacterSpaceDelta(
        fj.state.bone,
        fj.state.restLocalQuat,
        fj.state.restModelQuat,
        fj.state.invRestModelQuat,
        _deltaQ,
        _scratchQ,
      );
    }

    applyBone(leftUpLeg, d.leftUpLeg);
    applyBone(leftLeg, d.leftLeg);
    applyBone(leftFoot, d.leftFoot);

    applyBone(rightUpLeg, d.rightUpLeg);
    applyBone(rightLeg, d.rightLeg);
    applyBone(rightFoot, d.rightFoot);

    // Real-time exact foot grounding: keep the lowest planted sneaker strictly flush on y=0
    if (hips && footAnchors.length > 0) {
      hips.bone.updateMatrixWorld(true);
      let lowestY = Infinity;
      for (let i = 0; i < footAnchors.length; i++) {
        footAnchors[i].getWorldPosition(_tmpFootPos);
        if (_tmpFootPos.y < lowestY) lowestY = _tmpFootPos.y;
      }
      if (Number.isFinite(lowestY)) {
        const yCorrection = baseLowestFootY - lowestY;
        hips.bone.position.y += yCorrection / hipsScaleFactor;
      }
    }

    // Real 3D lip-sync morphs driven by Gemini TTS audio RMS (or preview envelope)
    if (lipSync && lipSync.mesh.morphTargetInfluences) {
      lipSync.mesh.morphTargetInfluences[lipSync.jawOpenIndex] = jawWeight;
      lipSync.mesh.morphTargetInfluences[lipSync.lipWideIndex] = wideWeight;
      if (lipSync.oralCavityGroup) {
        lipSync.oralCavityGroup.visible = jawWeight > 0.04;
      }
    }
  }

  return {
    group: root,
    micRig,
    headWorldTarget,
    applyPose,
  };
}
