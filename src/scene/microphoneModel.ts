import * as THREE from 'three';
import type { StageTextureSet } from './textures';

export interface MicrophoneRig {
  group: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  cableTail: THREE.Mesh;
}

/**
 * Builds a multi-part pro wireless handheld stage condenser microphone:
 * - Lathe-sculpted ergonomic tapered body
 * - Brushed gold signature ring + chrome neck collar
 * - Recessed switch housing with illuminated power ring
 * - Inner foam wind-screen + outer woven metal wire-mesh ball grille + equator band
 * - Wireless transmitter antenna cap & subtle coiled cord stub at base
 */
export function createHandheldMicrophone(textures: StageTextureSet): MicrophoneRig {
  const group = new THREE.Group();
  group.name = 'HandheldMicrophone';

  // 1. Ergonomic tapered barrel along +Y (handle grip centered around y = 0)
  const barrelPoints = [
    new THREE.Vector2(0.012, -0.105),
    new THREE.Vector2(0.0145, -0.095),
    new THREE.Vector2(0.0155, -0.04),
    new THREE.Vector2(0.018, 0.02),
    new THREE.Vector2(0.0205, 0.068),
    new THREE.Vector2(0.0225, 0.084),
    new THREE.Vector2(0.018, 0.09),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPoints, 24);
  const barrelMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1d24,
    roughness: 0.42,
    metalness: 0.65,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
  });
  const barrel = new THREE.Mesh(barrelGeo, barrelMat);
  barrel.castShadow = true;
  group.add(barrel);

  // 2. Brushed gold signature trim ring
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a441,
    metalness: 0.94,
    roughness: 0.18,
    anisotropy: 0.7,
  });
  const goldRingGeo = new THREE.CylinderGeometry(0.0215, 0.0208, 0.011, 24);
  const goldRing = new THREE.Mesh(goldRingGeo, goldMat);
  goldRing.position.y = 0.072;
  group.add(goldRing);

  // 3. Chrome lower wireless battery collar & transmitter endcap
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    metalness: 0.95,
    roughness: 0.16,
  });
  const xlrCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0135, 0.012, 0.022, 20),
    chromeMat,
  );
  xlrCollar.position.y = -0.114;
  group.add(xlrCollar);

  // Subtle wireless antenna nub at bottom (replaces rigid sticking-out wire)
  const antennaStub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0038, 0.042, 10),
    new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.5, metalness: 0.2 }),
  );
  antennaStub.position.y = -0.144;
  group.add(antennaStub);

  // 4. Recessed switch housing & glowing LED ring
  const switchBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.026, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.6, metalness: 0.2 }),
  );
  switchBody.position.set(0, 0.028, 0.0175);
  group.add(switchBody);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.0014, 8, 24), ledMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = -0.025;
  group.add(ledRing);

  // 5. Inner dark acoustic foam core inside grille
  const foamCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.0255, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.95, metalness: 0 }),
  );
  foamCore.position.y = 0.116;
  group.add(foamCore);

  // 6. Outer woven wire-mesh ball grille + chrome equator band
  const grilleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.micGrilleMap,
    bumpMap: textures.micGrilleBump,
    bumpScale: 0.0035,
    metalness: 0.88,
    roughness: 0.28,
    clearcoat: 0.2,
  });
  const grille = new THREE.Mesh(new THREE.SphereGeometry(0.0305, 28, 22), grilleMat);
  grille.position.y = 0.116;
  grille.scale.set(1, 1.08, 1);
  grille.castShadow = true;
  group.add(grille);

  const equatorBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.0308, 0.0022, 10, 28),
    chromeMat,
  );
  equatorBand.rotation.x = Math.PI / 2;
  equatorBand.position.y = 0.116;
  group.add(equatorBand);

  return { group, ledMat, cableTail: antennaStub };
}

/**
 * Builds a sleek chrome & matte-black concert mic stand for stage depth.
 */
export function createStageMicStand(): THREE.Group {
  const stand = new THREE.Group();
  stand.name = 'StageMicStand';

  const blackMetal = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.48,
    metalness: 0.65,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.94,
  });

  const basePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.155, 0.018),
    new THREE.Vector2(0.08, 0.034),
    new THREE.Vector2(0.024, 0.045),
    new THREE.Vector2(0.024, 0.06),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(basePoints, 28), blackMetal);
  base.castShadow = true;
  base.receiveShadow = true;
  stand.add(base);

  const lowerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.85, 16), blackMetal);
  lowerPole.position.y = 0.46;
  lowerPole.castShadow = true;
  stand.add(lowerPole);

  const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 16), chrome);
  clutch.position.y = 0.89;
  stand.add(clutch);

  const upperPole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.56, 16), chrome);
  upperPole.position.y = 1.18;
  upperPole.castShadow = true;
  stand.add(upperPole);

  const swivel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.035, 12), blackMetal);
  swivel.rotation.z = Math.PI / 2;
  swivel.position.y = 1.47;
  stand.add(swivel);

  const clipU = new THREE.Mesh(
    new THREE.TorusGeometry(0.019, 0.0045, 8, 16, Math.PI * 1.45),
    blackMetal,
  );
  clipU.position.set(0, 1.49, 0.01);
  clipU.rotation.x = Math.PI / 2 - 0.35;
  clipU.rotation.z = -Math.PI * 0.22;
  stand.add(clipU);

  return stand;
}
