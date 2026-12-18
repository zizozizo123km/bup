import * as THREE from 'three';

export interface MouthBounds {
  centerX: number;
  seamY: number;
  frontZ: number;
  jawHingeY: number;
  jawHingeZ: number;
  halfWidth: number;
}

export const CH06_MOUTH_BOUNDS: MouthBounds = {
  centerX: 0,
  seamY: 162.72,
  frontZ: 12.35,
  // Anatomical TMJ hinge behind the ears so opening pivots naturally down & slightly back
  jawHingeY: 166.2,
  jawHingeZ: 2.8,
  halfWidth: 4.8,
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a realistic vertex displacement for a single point in FBX geometry space (cm)
 * for two facial lip-sync morph targets:
 *   1. `jawOpen`  — rotates the lower lip, chin, and lower jaw smoothly around the TMJ hinge
 *                   while gently lifting the upper lip on belted notes.
 *   2. `lipWide`  — pulls mouth corners slightly outward for "ee"/"ah" vowel articulation.
 */
export function computeMouthMorphOffsets(
  x: number,
  y: number,
  z: number,
  bounds: MouthBounds = CH06_MOUTH_BOUNDS,
): { jawDx: number; jawDy: number; jawDz: number; wideDx: number; wideDy: number; wideDz: number } {
  const ax = Math.abs(x - bounds.centerX);

  // Quick reject outside the lower face bounding region
  if (ax > 6.4 || y < 154.0 || y > 165.4 || z < 6.0) {
    return { jawDx: 0, jawDy: 0, jawDz: 0, wideDx: 0, wideDy: 0, wideDz: 0 };
  }

  // Smooth lateral falloff so cheeks blend naturally with zero hard seam
  const xFalloff = 1 - smoothstep(1.9, 5.9, ax);
  // Front-to-back falloff so ears/back of skull never move
  const zFalloff = smoothstep(6.2, 10.6, z);

  let jawDx = 0;
  let jawDy = 0;
  let jawDz = 0;

  if (y < bounds.seamY + 0.06) {
    // Lower jaw + lower lip + chin: rotate downward around TMJ hinge
    const chinBottomFade = smoothstep(154.5, 158.0, y);
    // Keep mouth corners (|x| > 2.0) slightly restrained so lips stay joined smoothly
    const cornerBlend = 1 - 0.58 * smoothstep(1.4, 3.3, ax);
    // Keep outer cheek/jawline moving gently, lower lip moving full amount
    const lipBoost = y >= 161.2 ? 1.0 : 0.72 + 0.28 * smoothstep(158.0, 161.2, y);
    const weight = xFalloff * zFalloff * chinBottomFade * cornerBlend * lipBoost;

    if (weight > 0.001) {
      // Max ~12.5 deg jaw drop (~2.1 cm vertical opening at the lower lip)
      const angle = 0.215 * weight;
      const dy = y - bounds.jawHingeY;
      const dz = z - bounds.jawHingeZ;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      // Right-handed +X rotation sends (0, -r, 0) downward & slightly back (-Z)
      const ny = dy * cos - dz * sin + bounds.jawHingeY;
      const nz = dy * sin + dz * cos + bounds.jawHingeZ;
      jawDy = ny - y;
      jawDz = nz - z;
      // Slight downward pull enhancement right on the front lower lip crease
      if (z > 11.8 && y > 161.2) {
        jawDy -= 0.42 * smoothstep(11.8, 13.0, z) * (1 - smoothstep(1.4, 2.9, ax));
      }
    }
  } else if (y <= 164.7 && z > 11.0 && ax < 3.4) {
    // Gentle expressive upper lip lift when singing loudly (never moves the nose bridge!)
    const upperX = 1 - smoothstep(1.1, 3.2, ax);
    const upperY = 1 - smoothstep(163.3, 164.65, y);
    const upperZ = smoothstep(11.2, 12.6, z);
    jawDy = 0.42 * upperX * upperY * upperZ;
    jawDz = 0.08 * upperX * upperY * upperZ;
  }

  // Vowel spread morph (`lipWide`): subtle outward corner stretch around mouth seam
  let wideDx = 0;
  let wideDy = 0;
  let wideDz = 0;
  if (z > 10.8 && y >= 161.2 && y <= 164.2 && ax > 0.6 && ax < 4.2) {
    const wy = 1 - smoothstep(0.65, 1.45, Math.abs(y - bounds.seamY));
    const wx = smoothstep(0.7, 2.0, ax) * (1 - smoothstep(2.6, 4.1, ax));
    const wz = smoothstep(11.0, 12.5, z);
    const sign = x >= bounds.centerX ? 1 : -1;
    const w = wy * wx * wz;
    wideDx = sign * 0.48 * w;
    wideDy = 0.1 * w;
    wideDz = -0.14 * w;
  }

  return { jawDx, jawDy, jawDz, wideDx, wideDy, wideDz };
}

export interface LipSyncTargetInfo {
  mesh: THREE.SkinnedMesh;
  jawOpenIndex: number;
  lipWideIndex: number;
  oralCavityGroup: THREE.Group | null;
}

/**
 * Adds procedural `jawOpen` and `lipWide` morph targets directly onto Ch06's SkinnedMesh
 * geometry, and attaches a subtle dark oral cavity + upper teeth arc behind the lips
 * so open singing syllables look crisp and natural up close.
 */
export function installCh06LipSyncMorphs(
  mesh: THREE.SkinnedMesh,
  headBone?: THREE.Bone,
): LipSyncTargetInfo | null {
  const geom = mesh.geometry;
  const posAttr = geom.attributes.position as THREE.BufferAttribute | undefined;
  if (!posAttr) return null;

  const count = posAttr.count;
  const jawPositions = new Float32Array(count * 3);
  const widePositions = new Float32Array(count * 3);

  let affectedJaw = 0;
  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);

    const off = computeMouthMorphOffsets(x, y, z, CH06_MOUTH_BOUNDS);
    jawPositions[i * 3] = x + off.jawDx;
    jawPositions[i * 3 + 1] = y + off.jawDy;
    jawPositions[i * 3 + 2] = z + off.jawDz;

    widePositions[i * 3] = x + off.wideDx;
    widePositions[i * 3 + 1] = y + off.wideDy;
    widePositions[i * 3 + 2] = z + off.wideDz;

    if (Math.abs(off.jawDy) > 0.05) {
      affectedJaw++;
    }
  }

  if (affectedJaw < 10) {
    return null;
  }

  geom.morphAttributes.position = [
    new THREE.Float32BufferAttribute(jawPositions, 3),
    new THREE.Float32BufferAttribute(widePositions, 3),
  ];
  geom.morphTargetsRelative = false;

  mesh.morphTargetDictionary = { jawOpen: 0, lipWide: 1 };
  mesh.morphTargetInfluences = [0, 0];

  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach((m) => {
    if (m) m.needsUpdate = true;
  });

  // Add dark oral cavity & subtle upper teeth strip right behind the mouth seam
  // so wide-open singing notes show realistic depth instead of hollow backfaces.
  let oralCavityGroup: THREE.Group | null = null;
  if (headBone) {
    oralCavityGroup = new THREE.Group();
    oralCavityGroup.name = 'OralCavityRig';
    oralCavityGroup.visible = false;

    mesh.updateMatrixWorld(true);
    headBone.updateMatrixWorld(true);
    const seamWorld = new THREE.Vector3(0, CH06_MOUTH_BOUNDS.seamY, 11.45).applyMatrix4(
      mesh.matrixWorld,
    );
    const localPos = headBone.worldToLocal(seamWorld);
    oralCavityGroup.position.copy(localPos);

    const cavityMat = new THREE.MeshStandardMaterial({
      color: 0x24070b,
      roughness: 0.95,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const cavity = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 12), cavityMat);
    cavity.scale.set(1.25, 0.85, 0.68);
    oralCavityGroup.add(cavity);

    const teethMat = new THREE.MeshStandardMaterial({
      color: 0xd6cbb8,
      roughness: 0.42,
      metalness: 0,
    });
    const upperTeeth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.28, 1.24, 0.38, 14, 1, false, -0.78, 1.56),
      teethMat,
    );
    upperTeeth.position.set(0, 0.42, 0.36);
    oralCavityGroup.add(upperTeeth);

    headBone.add(oralCavityGroup);
  }

  return {
    mesh,
    jawOpenIndex: 0,
    lipWideIndex: 1,
    oralCavityGroup,
  };
}
