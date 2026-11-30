import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  VRM,
  VRMExpressionPresetName,
  VRMHumanBoneName,
  VRMLoaderPlugin,
  VRMUtils,
} from "@pixiv/three-vrm";
import { Hand, Music, RotateCcw, Upload } from "lucide-react";
import { AvatarAction, AvatarConfig, AvatarEmotion } from "../types/ira";
import {
  animateProceduralAvatar,
  buildDefaultCompanionAvatar,
  buildRoomEnvironment,
  ProceduralAvatarRig,
  RoomThemeResult,
} from "../lib/proceduralAvatar";
import { loadVRMFile } from "../lib/idb";

interface AvatarCanvasProps {
  config: AvatarConfig;
  emotion: AvatarEmotion;
  action: AvatarAction;
  isSpeaking: boolean;
  onTriggerAction: (action: AvatarAction) => void;
  onUploadVRMFile: (file: File) => void;
  compact?: boolean;
}

export const AvatarCanvas: React.FC<AvatarCanvasProps> = ({
  config,
  emotion,
  action,
  isSpeaking,
  onTriggerAction,
  onUploadVRMFile,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const configRef = useRef(config);
  const emotionRef = useRef(emotion);
  const actionRef = useRef(action);
  const speakingRef = useRef(isSpeaking);
  const pointerRef = useRef({ x: 0, y: 0 });

  const sceneRef = useRef<THREE.Scene | null>(null);
  const avatarGroupRef = useRef<THREE.Group | null>(null);
  const proceduralRigRef = useRef<ProceduralAvatarRig | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const isVrm0Ref = useRef<boolean>(false);
  const vrmBaseScaleRef = useRef<number>(1);
  const lookAtTargetRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const roomRef = useRef<RoomThemeResult | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const [webglError, setWebglError] = useState(false);
  const [loadingVrm, setLoadingVrm] = useState(false);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    emotionRef.current = emotion;
  }, [emotion]);

  useEffect(() => {
    actionRef.current = action;
  }, [action]);

  useEffect(() => {
    speakingRef.current = isSpeaking;
  }, [isSpeaking]);

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement("canvas").getContext("webgl2");
        if (!probe) return true;
        const ext = probe.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    renderer.setSize(width, height, false);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // LookAt target for VRM eye tracking
    const lookTarget = lookAtTargetRef.current;
    lookTarget.position.set(0, 1.38, 2.2);
    scene.add(lookTarget);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0, 1.38, 2.75);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.12, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.4;
    controls.maxDistance = 5.2;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.update();
    controlsRef.current = controls;

    // 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xc7d2fe, 0x1e293b, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.85);
    keyLight.position.set(2.4, 3.6, 2.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.5;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    rimLight.position.set(-2.5, 2.2, -2.5);
    scene.add(rimLight);

    // Avatar container
    const avatarHolder = new THREE.Group();
    scene.add(avatarHolder);
    avatarGroupRef.current = avatarHolder;

    // Default Procedural Avatar
    const rig = buildDefaultCompanionAvatar(
      configRef.current.outfitColor,
      configRef.current.hairColor
    );
    proceduralRigRef.current = rig;
    avatarHolder.add(rig.root);

    // Initial Room
    const initialRoom = buildRoomEnvironment(configRef.current.room);
    roomRef.current = initialRoom;
    scene.add(initialRoom.group);
    scene.background = new THREE.Color(initialRoom.bgColor);
    scene.fog = new THREE.FogExp2(initialRoom.fogColor, 0.07);

    // Pointer tracking for natural eye/head follow
    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    window.addEventListener("pointermove", handlePointerMove);

    let lastWidth = width;
    let lastHeight = height;
    let resizeRafId = 0;

    const handleResize = () => {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        if (!container || disposed) return;
        const w = Math.max(container.clientWidth, 300);
        const h = Math.max(container.clientHeight, 220);
        if (w === lastWidth && h === lastHeight) return;
        lastWidth = w;
        lastHeight = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const dampAngle = (current: number, target: number, lambda: number, dt: number) =>
      THREE.MathUtils.damp(current, target, lambda, dt);

    const animateVRM = (vrm: VRM, elapsed: number, delta: number) => {
      const em = emotionRef.current;
      const act = actionRef.current;
      const speaking = speakingRef.current;
      const exp = vrm.expressionManager;

      // Update eye LookAt target smoothly
      lookTarget.position.x = dampAngle(
        lookTarget.position.x,
        pointerRef.current.x * 0.8,
        6,
        delta
      );
      lookTarget.position.y = dampAngle(
        lookTarget.position.y,
        1.42 + pointerRef.current.y * 0.4,
        6,
        delta
      );

      // Expressions: keep mouth completely closed when not speaking
      if (exp) {
        const blinkCycle = elapsed % 3.8;
        const blinkVal =
          blinkCycle > 3.64 && blinkCycle < 3.8
            ? Math.sin(((blinkCycle - 3.64) / 0.16) * Math.PI)
            : 0;
        exp.setValue(VRMExpressionPresetName.Blink, blinkVal);

        // VRoid VRM0 "Joy" (-> Happy) often opens mouth wide; keep Happy subtle and favor Relaxed for closed-mouth warmth
        const targetHappy =
          em === "happy"
            ? 0.16
            : em === "excited"
            ? 0.24
            : 0;
        const targetSad = em === "sad" ? 0.55 : 0;
        const targetSurprised = em === "excited" ? 0.12 : 0;
        const targetRelaxed =
          em === "happy"
            ? 0.32
            : em === "thinking"
            ? 0.4
            : 0;

        exp.setValue(
          VRMExpressionPresetName.Happy,
          dampAngle(exp.getValue(VRMExpressionPresetName.Happy) || 0, targetHappy, 8, delta)
        );
        exp.setValue(
          VRMExpressionPresetName.Sad,
          dampAngle(exp.getValue(VRMExpressionPresetName.Sad) || 0, targetSad, 8, delta)
        );
        exp.setValue(
          VRMExpressionPresetName.Surprised,
          dampAngle(
            exp.getValue(VRMExpressionPresetName.Surprised) || 0,
            targetSurprised,
            8,
            delta
          )
        );
        exp.setValue(
          VRMExpressionPresetName.Relaxed,
          dampAngle(
            exp.getValue(VRMExpressionPresetName.Relaxed) || 0,
            targetRelaxed,
            8,
            delta
          )
        );

        const targetAa = speaking
          ? 0.08 + Math.abs(Math.sin(elapsed * 13)) * 0.45
          : 0;
        const targetOh = speaking
          ? Math.max(0, Math.sin(elapsed * 9.5)) * 0.16
          : 0;
        exp.setValue(
          VRMExpressionPresetName.Aa,
          dampAngle(exp.getValue(VRMExpressionPresetName.Aa) || 0, targetAa, 20, delta)
        );
        exp.setValue(
          VRMExpressionPresetName.Oh,
          dampAngle(exp.getValue(VRMExpressionPresetName.Oh) || 0, targetOh, 20, delta)
        );
        exp.setValue(
          VRMExpressionPresetName.Ih,
          dampAngle(exp.getValue(VRMExpressionPresetName.Ih) || 0, 0, 20, delta)
        );
        exp.setValue(
          VRMExpressionPresetName.Ou,
          dampAngle(exp.getValue(VRMExpressionPresetName.Ou) || 0, 0, 20, delta)
        );
        exp.setValue(
          VRMExpressionPresetName.Ee,
          dampAngle(exp.getValue(VRMExpressionPresetName.Ee) || 0, 0, 20, delta)
        );
      }

      // Humanoid normalized bone animations (account for VRM0 -Z vs VRM1 +Z local axes)
      const humanoid = vrm.humanoid;
      if (humanoid) {
        const zDir = isVrm0Ref.current ? -1 : 1;
        const fwdDir = isVrm0Ref.current ? -1 : 1;

        const hips = humanoid.getNormalizedBoneNode(VRMHumanBoneName.Hips);
        const spine = humanoid.getNormalizedBoneNode(VRMHumanBoneName.Spine);
        const chest = humanoid.getNormalizedBoneNode(VRMHumanBoneName.Chest);
        const neck = humanoid.getNormalizedBoneNode(VRMHumanBoneName.Neck);
        const head = humanoid.getNormalizedBoneNode(VRMHumanBoneName.Head);

        const lShoulder = humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftShoulder);
        const rShoulder = humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightShoulder);
        const lUpperArm = humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftUpperArm);
        const rUpperArm = humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightUpperArm);
        const lLowerArm = humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerArm);
        const rLowerArm = humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightLowerArm);
        const lHand = humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftHand);
        const rHand = humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightHand);

        const breath = Math.sin(elapsed * 2.0);

        if (hips) {
          const hipRotY = act === "dance" ? Math.sin(elapsed * 4.4) * 0.12 : 0;
          const hipRotZ = act === "dance" ? Math.sin(elapsed * 2.2) * 0.04 : 0;
          hips.rotation.y = dampAngle(hips.rotation.y, hipRotY, 7, delta);
          hips.rotation.z = dampAngle(hips.rotation.z, hipRotZ, 7, delta);
        }

        if (spine) {
          const spineX = fwdDir * (0.02 + breath * 0.015);
          const spineY =
            act === "dance"
              ? Math.sin(elapsed * 4.4) * 0.14
              : Math.sin(elapsed * 0.5) * 0.02;
          const spineZ = act === "dance" ? Math.cos(elapsed * 4.4) * 0.05 : 0;
          spine.rotation.x = dampAngle(spine.rotation.x, spineX, 6, delta);
          spine.rotation.y = dampAngle(spine.rotation.y, spineY, 6, delta);
          spine.rotation.z = dampAngle(spine.rotation.z, spineZ, 6, delta);
        }

        if (chest) {
          const chestX = fwdDir * (breath * 0.02);
          chest.rotation.x = dampAngle(chest.rotation.x, chestX, 6, delta);
        }

        const targetHeadY =
          pointerRef.current.x * 0.22 + Math.sin(elapsed * 0.7) * 0.04;
        const targetHeadX =
          fwdDir *
          (-pointerRef.current.y * 0.12 +
            (em === "sad" ? 0.14 : em === "thinking" ? -0.06 : 0));
        const targetHeadZ =
          em === "thinking"
            ? zDir * 0.11
            : act === "dance"
            ? Math.sin(elapsed * 4.4) * 0.09
            : 0;

        if (neck) {
          neck.rotation.y = dampAngle(neck.rotation.y, targetHeadY * 0.35, 6, delta);
          neck.rotation.x = dampAngle(neck.rotation.x, targetHeadX * 0.35, 6, delta);
        }
        if (head) {
          head.rotation.y = dampAngle(head.rotation.y, targetHeadY * 0.65, 6, delta);
          head.rotation.x = dampAngle(head.rotation.x, targetHeadX * 0.65, 6, delta);
          head.rotation.z = dampAngle(head.rotation.z, targetHeadZ, 6, delta);
        }

        if (lShoulder) {
          lShoulder.rotation.z = dampAngle(lShoulder.rotation.z, zDir * -0.06, 8, delta);
        }
        if (rShoulder) {
          rShoulder.rotation.z = dampAngle(rShoulder.rotation.z, zDir * 0.06, 8, delta);
        }

        // Resting Pose: Arms relaxed cleanly down at sides
        let rUpperZ = zDir * (1.24 + breath * 0.02);
        let rUpperX = fwdDir * 0.04;
        let rUpperY = 0;
        let rLowerZ = zDir * 0.06;
        let rLowerY = 0.2;
        let rHandZ = zDir * 0.05;

        let lUpperZ = zDir * (-1.24 - breath * 0.02);
        let lUpperX = fwdDir * 0.04;
        let lUpperY = 0;
        let lLowerZ = zDir * -0.06;
        let lLowerY = -0.2;
        let lHandZ = zDir * -0.05;

        if (act === "wave") {
          rUpperZ = zDir * -0.38;
          rUpperX = fwdDir * -0.15;
          rUpperY = 0.35;
          rLowerZ = zDir * (-1.32 + Math.sin(elapsed * 8.5) * 0.32);
          rLowerY = 0.22;
          rHandZ = zDir * Math.sin(elapsed * 8.5) * 0.18;

          lUpperZ = zDir * -1.24;
          lLowerY = -0.22;
        } else if (act === "dance") {
          const beat = elapsed * 4.4;
          rUpperZ = zDir * (0.72 + Math.sin(beat) * 0.38);
          rUpperX = fwdDir * (-0.15 + Math.cos(beat) * 0.12);
          rUpperY = 0.2;
          rLowerZ = zDir * (-0.45 + Math.cos(beat) * 0.22);
          rLowerY = 0.65;

          lUpperZ = zDir * (-0.72 + Math.sin(beat) * 0.38);
          lUpperX = fwdDir * (-0.15 - Math.cos(beat) * 0.12);
          lUpperY = -0.2;
          lLowerZ = zDir * (0.45 + Math.cos(beat) * 0.22);
          lLowerY = -0.65;
        }

        if (rUpperArm) {
          rUpperArm.rotation.z = dampAngle(rUpperArm.rotation.z, rUpperZ, 8, delta);
          rUpperArm.rotation.x = dampAngle(rUpperArm.rotation.x, rUpperX, 8, delta);
          rUpperArm.rotation.y = dampAngle(rUpperArm.rotation.y, rUpperY, 8, delta);
        }
        if (rLowerArm) {
          rLowerArm.rotation.z = dampAngle(rLowerArm.rotation.z, rLowerZ, 10, delta);
          rLowerArm.rotation.y = dampAngle(rLowerArm.rotation.y, rLowerY, 8, delta);
        }
        if (rHand) {
          rHand.rotation.z = dampAngle(rHand.rotation.z, rHandZ, 10, delta);
        }

        if (lUpperArm) {
          lUpperArm.rotation.z = dampAngle(lUpperArm.rotation.z, lUpperZ, 8, delta);
          lUpperArm.rotation.x = dampAngle(lUpperArm.rotation.x, lUpperX, 8, delta);
          lUpperArm.rotation.y = dampAngle(lUpperArm.rotation.y, lUpperY, 8, delta);
        }
        if (lLowerArm) {
          lLowerArm.rotation.z = dampAngle(lLowerArm.rotation.z, lLowerZ, 10, delta);
          lLowerArm.rotation.y = dampAngle(lLowerArm.rotation.y, lLowerY, 8, delta);
        }
        if (lHand) {
          lHand.rotation.z = dampAngle(lHand.rotation.z, lHandZ, 10, delta);
        }
      }

      vrm.update(delta);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const cfg = configRef.current;
      avatarHolder.visible = cfg.visible;
      const activeScale = vrmRef.current
        ? cfg.scale * vrmBaseScaleRef.current
        : cfg.scale;
      avatarHolder.scale.setScalar(activeScale);
      avatarHolder.position.set(cfg.positionX, cfg.positionY, 0);

      if (vrmRef.current) {
        animateVRM(vrmRef.current, elapsed, delta);
      } else if (proceduralRigRef.current) {
        animateProceduralAvatar(
          proceduralRigRef.current,
          elapsed,
          delta,
          emotionRef.current,
          actionRef.current,
          speakingRef.current,
          pointerRef.current.x,
          pointerRef.current.y
        );
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      controls.dispose();
      proceduralRigRef.current?.dispose();
      roomRef.current?.dispose();
      if (vrmRef.current) {
        VRMUtils.deepDispose(vrmRef.current.scene);
      }
      renderer.dispose();
    };
  }, []);

  // React to Room changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (roomRef.current) {
      scene.remove(roomRef.current.group);
      roomRef.current.dispose();
    }
    const nextRoom = buildRoomEnvironment(config.room);
    roomRef.current = nextRoom;
    scene.add(nextRoom.group);
    scene.background = new THREE.Color(nextRoom.bgColor);
    scene.fog = new THREE.FogExp2(nextRoom.fogColor, 0.07);
    if (keyLightRef.current) {
      keyLightRef.current.color.setHex(nextRoom.keyColor);
    }
  }, [config.room]);

  // React to Outfit / Hair color changes on Default Avatar
  useEffect(() => {
    const rig = proceduralRigRef.current;
    if (!rig) return;
    rig.outfitMaterials.forEach((m) => m.color.set(config.outfitColor));
    rig.hairMaterials.forEach((m) => m.color.set(config.hairColor));
  }, [config.outfitColor, config.hairColor]);

  // React to stored VRM model changes
  useEffect(() => {
    const holder = avatarGroupRef.current;
    if (!holder) return;

    let cancelled = false;

    const syncVRM = async () => {
      if (!config.vrmFileName) {
        if (vrmRef.current) {
          holder.remove(vrmRef.current.scene);
          VRMUtils.deepDispose(vrmRef.current.scene);
          vrmRef.current = null;
        }
        vrmBaseScaleRef.current = 1;
        if (proceduralRigRef.current) {
          proceduralRigRef.current.root.visible = true;
        }
        return;
      }

      const stored = await loadVRMFile();
      if (!stored || cancelled) return;

      setLoadingVrm(true);
      try {
        const loader = new GLTFLoader();
        loader.register((parser) => new VRMLoaderPlugin(parser));
        const blob = new Blob([stored.buffer], { type: "model/gltf-binary" });
        const url = URL.createObjectURL(blob);

        loader.load(
          url,
          (gltf) => {
            URL.revokeObjectURL(url);
            if (cancelled) return;

            const vrm = gltf.userData.vrm as VRM | undefined;
            if (!vrm) {
              setLoadingVrm(false);
              return;
            }

            // Rotate VRM 0.x models to face +Z toward the camera (no-op for VRM 1.0)
            VRMUtils.rotateVRM0(vrm);

            if (vrmRef.current) {
              holder.remove(vrmRef.current.scene);
              VRMUtils.deepDispose(vrmRef.current.scene);
            }
            if (proceduralRigRef.current) {
              proceduralRigRef.current.root.visible = false;
            }

            vrm.scene.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                // Prevent skinned mesh bounding-sphere culling glitches when animating bones
                obj.frustumCulled = false;
              }
            });

            // Auto-ground feet at y = 0 and normalize height to ~1.55m
            vrm.scene.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(vrm.scene);
            const size = new THREE.Vector3();
            box.getSize(size);
            if (size.y > 0.2 && Number.isFinite(size.y)) {
              vrmBaseScaleRef.current = 1.55 / size.y;
            } else {
              vrmBaseScaleRef.current = 1;
            }
            vrm.scene.position.y = -box.min.y;

            if (vrm.lookAt) {
              vrm.lookAt.target = lookAtTargetRef.current;
            }

            // Initialize natural resting pose immediately so first frame never flashes T-pose
            const humanoid = vrm.humanoid;
            let detectedVrm0 = vrm.meta?.metaVersion === "0";
            if (humanoid) {
              const rUpper = humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightUpperArm);
              const lUpper = humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftUpperArm);
              const rLower = humanoid.getNormalizedBoneNode(VRMHumanBoneName.RightLowerArm);
              const lLower = humanoid.getNormalizedBoneNode(VRMHumanBoneName.LeftLowerArm);
              if (rLower && Math.abs(rLower.position.x) > 0.01) {
                detectedVrm0 = rLower.position.x > 0;
              }
              const zDir = detectedVrm0 ? -1 : 1;
              if (rUpper) rUpper.rotation.z = zDir * 1.24;
              if (lUpper) lUpper.rotation.z = zDir * -1.24;
              if (rLower) rLower.rotation.y = 0.2;
              if (lLower) lLower.rotation.y = -0.2;
            }
            isVrm0Ref.current = detectedVrm0;

            if (vrm.expressionManager) {
              vrm.expressionManager.resetValues();
            }

            vrm.update(0.016);
            vrmRef.current = vrm;
            holder.add(vrm.scene);
            setLoadingVrm(false);
          },
          undefined,
          () => {
            URL.revokeObjectURL(url);
            setLoadingVrm(false);
          }
        );
      } catch {
        setLoadingVrm(false);
      }
    };

    syncVRM();
    return () => {
      cancelled = true;
    };
  }, [config.vrmFileName]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 1.38, 2.75);
      controlsRef.current.target.set(0, 1.12, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#080b14] ${
        compact ? "h-[250px] sm:h-[300px]" : "h-[300px] sm:h-[350px] lg:h-[390px]"
      }`}
    >
      {webglError ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-slate-900 to-slate-950 p-6 text-center">
          <p className="text-sm font-medium text-slate-200">
            3D WebGL viewport paused on this device
          </p>
          <p className="text-xs text-slate-400">
            All chat, voice, memory, and automation features continue working normally.
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Subtle Top-Left Model & Emotion Label (No Backdrop Blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-lg bg-slate-950/80 px-3 py-1.5 text-xs text-slate-200 border border-white/10">
        <span className="font-medium">
          {config.vrmFileName ? config.vrmFileName : "Ira 3D Avatar"}
        </span>
        <span aria-hidden="true" className="text-slate-500">·</span>
        <span className="capitalize text-cyan-300">{emotion}</span>
        {isSpeaking && (
          <>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-emerald-300">Speaking</span>
          </>
        )}
        {loadingVrm && (
          <>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-amber-300">Loading VRM...</span>
          </>
        )}
      </div>

      {/* Bottom Compact Action Strip (Solid translucent surface, zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/85 p-1.5">
        <button
          type="button"
          onClick={() => onTriggerAction(action === "wave" ? "idle" : "wave")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            action === "wave"
              ? "bg-cyan-500 text-slate-950"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <Hand className="h-3.5 w-3.5" />
          Wave
        </button>

        <button
          type="button"
          onClick={() => onTriggerAction(action === "dance" ? "idle" : "dance")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            action === "dance"
              ? "bg-cyan-500 text-slate-950"
              : "text-slate-200 hover:bg-white/10"
          }`}
        >
          <Music className="h-3.5 w-3.5" />
          Dance
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          title="Upload .vrm avatar file (e.g. ira3.vrm)"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload VRM
        </button>

        <button
          type="button"
          onClick={handleResetCamera}
          className="flex items-center justify-center rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          title="Reset camera angle"
          aria-label="Reset camera angle"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".vrm"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onUploadVRMFile(file);
              e.target.value = "";
            }
          }}
        />
      </div>
    </div>
  );
};
