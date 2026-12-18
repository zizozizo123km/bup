import * as THREE from 'three';

export interface StageTextureSet {
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  suitBump: THREE.CanvasTexture;
  micGrilleMap: THREE.CanvasTexture;
  micGrilleBump: THREE.CanvasTexture;
  speakerGrilleMap: THREE.CanvasTexture;
  curtainMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  lightBeamMap: THREE.CanvasTexture;
  dustParticleMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createStageTextures(maxAnisotropy: number): StageTextureSet {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Stage dark walnut planks (albedo + bump)
  const [woodC, wCtx] = makeCanvas(512, 512);
  const [woodBC, wbCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#181312';
  wCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const shade = 18 + ((i * 17) % 12);
    wCtx.fillStyle = `rgb(${shade + 7}, ${shade + 2}, ${shade})`;
    wCtx.fillRect(0, y + 2, 512, plankH - 3);

    for (let g = 0; g < 18; g++) {
      const gy = y + 4 + ((g * 7 + i * 11) % (plankH - 8));
      wCtx.fillStyle = g % 2 === 0 ? 'rgba(255,220,185,0.035)' : 'rgba(0,0,0,0.22)';
      wCtx.fillRect(0, gy, 512, 1.5);
      wbCtx.fillStyle = g % 2 === 0 ? '#969696' : '#6c6c6c';
      wbCtx.fillRect(0, gy, 512, 1.5);
    }

    wCtx.fillStyle = '#090707';
    wCtx.fillRect(0, y, 512, 2);
    wbCtx.fillStyle = '#202020';
    wbCtx.fillRect(0, y, 512, 2);

    const jointX = ((i * 173 + 90) % 440) + 36;
    wCtx.fillRect(jointX, y, 2, plankH);
    wbCtx.fillRect(jointX, y, 2, plankH);
  }

  const woodMap = new THREE.CanvasTexture(woodC);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.repeat.set(4, 3);
  woodMap.anisotropy = aniso;

  const woodBump = new THREE.CanvasTexture(woodBC);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.repeat.set(4, 3);
  woodBump.anisotropy = aniso;

  // 2. Suit fabric twill bump
  const [suitBC, sbCtx] = makeCanvas(128, 128);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const diag = (x + y) % 4 === 0 ? 150 : 108;
      sbCtx.fillStyle = `rgb(${diag},${diag},${diag})`;
      sbCtx.fillRect(x, y, 2, 2);
    }
  }
  const suitBump = new THREE.CanvasTexture(suitBC);
  suitBump.wrapS = suitBump.wrapT = THREE.RepeatWrapping;
  suitBump.repeat.set(10, 10);
  suitBump.anisotropy = aniso;

  // 3. Microphone woven wire mesh grille (albedo + bump)
  const [micC, mCtx] = makeCanvas(256, 256);
  const [micBC, mbCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#252930';
  mCtx.fillRect(0, 0, 256, 256);
  mbCtx.fillStyle = '#303030';
  mbCtx.fillRect(0, 0, 256, 256);

  mCtx.strokeStyle = '#c8d0da';
  mCtx.lineWidth = 3.2;
  mbCtx.strokeStyle = '#ececec';
  mbCtx.lineWidth = 3.4;
  const step = 16;
  for (let i = -256; i < 512; i += step) {
    mCtx.beginPath();
    mCtx.moveTo(i, 0);
    mCtx.lineTo(i + 256, 256);
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.moveTo(i + 256, 0);
    mCtx.lineTo(i, 256);
    mCtx.stroke();

    mbCtx.beginPath();
    mbCtx.moveTo(i, 0);
    mbCtx.lineTo(i + 256, 256);
    mbCtx.stroke();
    mbCtx.beginPath();
    mbCtx.moveTo(i + 256, 0);
    mbCtx.lineTo(i, 256);
    mbCtx.stroke();
  }

  const micGrilleMap = new THREE.CanvasTexture(micC);
  micGrilleMap.colorSpace = THREE.SRGBColorSpace;
  micGrilleMap.wrapS = micGrilleMap.wrapT = THREE.RepeatWrapping;
  micGrilleMap.repeat.set(3, 2);
  micGrilleMap.anisotropy = aniso;

  const micGrilleBump = new THREE.CanvasTexture(micBC);
  micGrilleBump.wrapS = micGrilleBump.wrapT = THREE.RepeatWrapping;
  micGrilleBump.repeat.set(3, 2);
  micGrilleBump.anisotropy = aniso;

  // 4. Speaker perforated grille
  const [spkC, spkCtx] = makeCanvas(128, 128);
  spkCtx.fillStyle = '#14161b';
  spkCtx.fillRect(0, 0, 128, 128);
  spkCtx.fillStyle = '#060709';
  for (let y = 4; y < 128; y += 8) {
    const offset = ((y / 8) % 2) * 4;
    for (let x = 4; x < 128; x += 8) {
      spkCtx.beginPath();
      spkCtx.arc((x + offset) % 128, y, 2.3, 0, Math.PI * 2);
      spkCtx.fill();
    }
  }
  const speakerGrilleMap = new THREE.CanvasTexture(spkC);
  speakerGrilleMap.colorSpace = THREE.SRGBColorSpace;
  speakerGrilleMap.wrapS = speakerGrilleMap.wrapT = THREE.RepeatWrapping;
  speakerGrilleMap.repeat.set(6, 4);
  speakerGrilleMap.anisotropy = aniso;

  // 5. Velvet backdrop curtain pleats
  const [curtC, cCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x++) {
    const pleat = 0.5 + 0.5 * Math.sin((x / 256) * Math.PI * 16);
    const v = Math.round(9 + pleat * 18);
    cCtx.fillStyle = `rgb(${v}, ${Math.round(v * 0.88)}, ${Math.round(v * 1.15)})`;
    cCtx.fillRect(x, 0, 1, 256);
  }
  const curtainMap = new THREE.CanvasTexture(curtC);
  curtainMap.colorSpace = THREE.SRGBColorSpace;
  curtainMap.wrapS = curtainMap.wrapT = THREE.RepeatWrapping;
  curtainMap.repeat.set(6, 1);

  // 6. Soft radial contact shadow
  const [shadC, shCtx] = makeCanvas(256, 256);
  const rad = shCtx.createRadialGradient(128, 128, 10, 128, 128, 124);
  rad.addColorStop(0, 'rgba(0,0,0,0.88)');
  rad.addColorStop(0.5, 'rgba(0,0,0,0.38)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shadC);

  // 7. Smooth feathered volumetric beam alpha texture (zero hard cone edges)
  const [beamC, bCtx] = makeCanvas(128, 256);
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  bGrad.addColorStop(0, 'rgb(220,220,220)');
  bGrad.addColorStop(0.25, 'rgb(130,130,130)');
  bGrad.addColorStop(0.65, 'rgb(45,45,45)');
  bGrad.addColorStop(1, 'rgb(0,0,0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 128, 256);
  const lightBeamMap = new THREE.CanvasTexture(beamC);

  // 8. Soft circular stage dust mote particle texture
  const [dustC, dCtx] = makeCanvas(64, 64);
  const dGrad = dCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
  dGrad.addColorStop(0, 'rgba(255,255,255,1)');
  dGrad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  dGrad.addColorStop(1, 'rgba(255,255,255,0)');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 64, 64);
  const dustParticleMap = new THREE.CanvasTexture(dustC);

  return {
    woodMap,
    woodBump,
    suitBump,
    micGrilleMap,
    micGrilleBump,
    speakerGrilleMap,
    curtainMap,
    contactShadowMap,
    lightBeamMap,
    dustParticleMap,
    dispose: () => {
      woodMap.dispose();
      woodBump.dispose();
      suitBump.dispose();
      micGrilleMap.dispose();
      micGrilleBump.dispose();
      speakerGrilleMap.dispose();
      curtainMap.dispose();
      contactShadowMap.dispose();
      lightBeamMap.dispose();
      dustParticleMap.dispose();
    },
  };
}
