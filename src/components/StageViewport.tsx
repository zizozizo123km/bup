import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeSingerPose } from '../scene/kinematics';
import { loadFbxSingerModel } from '../scene/fbxSinger';
import type { SingerRig } from '../scene/singerModel';
import { createStageEnvironment } from '../scene/stageEnvironment';
import { createStageTextures } from '../scene/textures';
import {
  CAMERA_PRESETS,
  STAGE_MOODS,
  type CameraPresetId,
  type PerformanceStyle,
  type StageMoodId,
} from '../scene/types';
import type { ProceduralStageAudio } from '../audio/vocalSynth';

interface StageViewportProps {
  style: PerformanceStyle;
  intensity: number;
  isPlaying: boolean;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  moodId: StageMoodId;
  backingEnabled: boolean;
  audioRef: MutableRefObject<ProceduralStageAudio | null>;
  onVocalProgress?: (ratio: number, isSingingLive: boolean) => void;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function StageViewport(props: StageViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [characterStatus, setCharacterStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [loadPercent, setLoadPercent] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const stateRef = useRef(props);
  stateRef.current = props;

  const cameraTransitionRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(0.35, 1.55, 3.65),
    targetLook: new THREE.Vector3(0, 1.15, 0.3),
  });

  useEffect(() => {
    const preset = CAMERA_PRESETS.find((c) => c.id === props.cameraPreset) ?? CAMERA_PRESETS[0];
    cameraTransitionRef.current.targetPos.set(...preset.position);
    cameraTransitionRef.current.targetLook.set(...preset.target);
    cameraTransitionRef.current.active = true;
  }, [props.cameraPreset, props.cameraTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'stage-canvas');
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const initialMood = STAGE_MOODS[0];
    scene.background = new THREE.Color(initialMood.fogColor);
    scene.fog = new THREE.FogExp2(initialMood.fogColor, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    const initPreset = CAMERA_PRESETS[0];
    camera.position.set(...initPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.1;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minAzimuthAngle = -Math.PI * 0.72;
    controls.maxAzimuthAngle = Math.PI * 0.72;
    controls.update();

    const onControlStart = () => {
      cameraTransitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    const textures = createStageTextures(renderer.capabilities.getMaxAnisotropy());
    const stageRig = createStageEnvironment(textures, isSoftwareGl);
    scene.add(stageRig.group);

    let singerRig: SingerRig | null = null;
    const abortController = new AbortController();
    document.body.dataset.character = 'loading';
    setCharacterStatus('loading');
    setLoadPercent(0);
    setLoadError(null);

    const initialPose = computeSingerPose(
      0,
      stateRef.current.style,
      stateRef.current.intensity,
      stateRef.current.isPlaying,
    );
    stageRig.applyMood(initialMood, initialPose.vocalEnvelope, 0);

    loadFbxSingerModel(
      textures,
      (pct) => {
        if (!abortController.signal.aborted) setLoadPercent(pct);
      },
      abortController.signal,
    )
      .then((rig) => {
        if (disposed || abortController.signal.aborted) {
          rig.group.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (!m.isMesh) return;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => mat.dispose());
          });
          return;
        }
        rig.group.position.set(0, 0, 0.3);
        const poseNow = computeSingerPose(
          perfTime,
          stateRef.current.style,
          stateRef.current.intensity,
          stateRef.current.isPlaying,
        );
        rig.applyPose(poseNow);
        scene.add(rig.group);
        singerRig = rig;
        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
        document.body.dataset.character = 'loaded';
        setCharacterStatus('loaded');
      })
      .catch((err) => {
        if (disposed || abortController.signal.aborted) return;
        console.error('Failed to load Ch06_nonPBR.fbx:', err);
        document.body.dataset.character = 'error';
        setLoadError(err instanceof Error ? err.message : 'Unable to load character model.');
        setCharacterStatus('error');
      });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let disposed = false;
    let frameId = 0;
    let perfTime = 0;
    let wallTime = 0;
    let lastTimestamp = performance.now();
    let lastProgressReport = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.1);

      const s = stateRef.current;
      if (s.isPlaying) {
        wallTime += dt;
        perfTime += dt;
      }

      const audioPlayer = s.audioRef.current;
      audioPlayer?.setBackingEnabled(s.backingEnabled, s.style);

      // Drive jaw & expression directly from real Gemini TTS audio when singing live
      const liveVocalEnv = audioPlayer?.sampleVocalEnvelope() ?? null;
      const pose = computeSingerPose(
        perfTime,
        s.style,
        s.intensity,
        s.isPlaying,
        liveVocalEnv,
      );
      singerRig?.applyPose(pose, dt);

      // Report throttled playback progress (~6Hz) for live lyric captions
      if (audioPlayer && now - lastProgressReport > 160) {
        lastProgressReport = now;
        const prog = audioPlayer.getProgress();
        s.onVocalProgress?.(prog.ratio, audioPlayer.isSingingLive());
      }

      const mood = STAGE_MOODS.find((m) => m.id === s.moodId) ?? STAGE_MOODS[0];
      if (scene.background instanceof THREE.Color) {
        scene.background.set(mood.fogColor);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(mood.fogColor);
      }
      stageRig.applyMood(mood, pose.vocalEnvelope, wallTime);

      const camTrans = cameraTransitionRef.current;
      if (camTrans.active) {
        _desiredPos.copy(camTrans.targetPos);
        _desiredTarget.copy(camTrans.targetLook);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 5.5, dt);

        if (
          camera.position.distanceToSquared(_desiredPos) < 0.0004 &&
          controls.target.distanceToSquared(_desiredTarget) < 0.0004
        ) {
          camera.position.copy(_desiredPos);
          controls.target.copy(_desiredTarget);
          camTrans.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      abortController.abort();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      textures.dispose();
      envTex.dispose();

      const disposedTextures = new Set<THREE.Texture>();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (!mat) return;
            const std = mat as THREE.MeshStandardMaterial;
            [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.bumpMap].forEach(
              (tex) => {
                if (tex && !disposedTextures.has(tex)) {
                  disposedTextures.add(tex);
                  tex.dispose();
                }
              },
            );
            mat.dispose();
          });
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#09090d]">
      <div ref={mountRef} className="w-full h-full" />
      {characterStatus === 'loading' && !contextLost && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0e1017]/90 px-4 py-2 text-center shadow-lg"
        >
          <p className="text-xs font-medium tracking-wide text-stone-200">
            Loading singer model{loadPercent > 0 ? ` · ${loadPercent}%` : '…'}
          </p>
          <div className="mt-1.5 h-1 w-40 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-150"
              style={{ width: `${Math.max(12, loadPercent)}%` }}
            />
          </div>
        </div>
      )}
      {characterStatus === 'error' && !contextLost && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-[#09090d]/85 p-6 text-center"
        >
          <div className="max-w-md rounded-xl border border-white/15 bg-[#12131a] p-6">
            <h2 className="font-display text-lg font-semibold text-stone-100">
              Unable to Load Character Model
            </h2>
            <p className="mt-2 text-sm text-stone-400">
              {loadError ?? 'The 3D character file could not be loaded. Reload the page to try again.'}
            </p>
          </div>
        </div>
      )}
      {contextLost && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-[#09090d]/95 p-6 text-center"
        >
          <div className="max-w-md border border-white/15 bg-[#12131a] p-6 rounded-xl">
            <h2 className="font-display text-lg font-semibold text-stone-100">
              3D Stage Context Interrupted
            </h2>
            <p className="mt-2 text-sm text-stone-400">
              WebGL rendering was paused or unavailable in this browser session. Reload the page to restore the live 3D concert stage.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
