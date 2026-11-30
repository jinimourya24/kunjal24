import * as THREE from "three";
import { AvatarAction, AvatarEmotion, RoomEnvironmentType } from "../types/ira";

export interface ProceduralAvatarRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  mouth: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  halo: THREE.Mesh;
  outfitMaterials: THREE.MeshStandardMaterial[];
  hairMaterials: THREE.MeshStandardMaterial[];
  coreEmissiveMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function buildDefaultCompanionAvatar(
  initialOutfitColor: string,
  initialHairColor: string
): ProceduralAvatarRig {
  const root = new THREE.Group();
  const outfitMaterials: THREE.MeshStandardMaterial[] = [];
  const hairMaterials: THREE.MeshStandardMaterial[] = [];

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf6d8c6,
    roughness: 0.58,
    metalness: 0.04,
  });

  const outfitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialOutfitColor),
    roughness: 0.42,
    metalness: 0.25,
  });
  outfitMaterials.push(outfitMat);

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.28,
    metalness: 0.72,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialHairColor),
    roughness: 0.48,
    metalness: 0.14,
  });
  hairMaterials.push(hairMat);

  const coreEmissiveMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.8,
  });

  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.2,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: 0xc25968,
    roughness: 0.4,
    metalness: 0.05,
  });

  // Hips / Lower Base
  const hips = new THREE.Group();
  hips.position.set(0, 0.88, 0);
  root.add(hips);

  const skirtBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.3, 0.42, 24),
    outfitMat
  );
  skirtBase.position.y = -0.18;
  skirtBase.castShadow = true;
  skirtBase.receiveShadow = true;
  hips.add(skirtBase);

  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.022, 12, 32),
    trimMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.02;
  hips.add(belt);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.46, 8, 16);
  const leftLeg = new THREE.Mesh(legGeo, trimMat);
  leftLeg.position.set(-0.1, -0.58, 0);
  leftLeg.castShadow = true;
  hips.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, trimMat);
  rightLeg.position.set(0.1, -0.58, 0);
  rightLeg.castShadow = true;
  hips.add(rightLeg);

  // Boots
  const bootGeo = new THREE.CapsuleGeometry(0.075, 0.14, 8, 16);
  const leftBoot = new THREE.Mesh(bootGeo, outfitMat);
  leftBoot.position.set(-0.1, -0.82, 0.03);
  leftBoot.rotation.x = Math.PI / 2.2;
  leftBoot.castShadow = true;
  hips.add(leftBoot);

  const rightBoot = new THREE.Mesh(bootGeo, outfitMat);
  rightBoot.position.set(0.1, -0.82, 0.03);
  rightBoot.rotation.x = Math.PI / 2.2;
  rightBoot.castShadow = true;
  hips.add(rightBoot);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.04, 0);
  hips.add(torso);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.16, 0.42, 24),
    outfitMat
  );
  chestMesh.position.y = 0.21;
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  const collarMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.026, 12, 24),
    trimMat
  );
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = 0.42;
  torso.add(collarMesh);

  // Glowing companion core on chest
  const coreRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.01, 10, 24),
    trimMat
  );
  coreRing.position.set(0, 0.26, 0.185);
  torso.add(coreRing);

  const coreGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.04, 1),
    coreEmissiveMaterial
  );
  coreGem.position.set(0, 0.26, 0.185);
  torso.add(coreGem);

  // Subtle floating tech halo behind shoulders
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.008, 10, 48),
    coreEmissiveMaterial
  );
  halo.position.set(0, 0.42, -0.18);
  torso.add(halo);

  // Neck & Head
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.068, 0.12, 16),
    skinMat
  );
  neckMesh.position.set(0, 0.46, 0);
  torso.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  torso.add(head);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 32, 28),
    skinMat
  );
  cranium.position.y = 0.16;
  cranium.scale.set(0.95, 1.04, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Stylized Hair (Crown + Back Hair + Side Locks + Bangs)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.222, 28, 24, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCrown.position.set(0, 0.175, -0.015);
  hairCrown.rotation.x = -0.18;
  hairCrown.castShadow = true;
  head.add(hairCrown);

  const backHair = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, 0.3, 10, 20),
    hairMat
  );
  backHair.position.set(0, 0.04, -0.11);
  backHair.rotation.x = 0.12;
  backHair.castShadow = true;
  head.add(backHair);

  const sideLockGeo = new THREE.CapsuleGeometry(0.048, 0.22, 8, 14);
  const leftLock = new THREE.Mesh(sideLockGeo, hairMat);
  leftLock.position.set(-0.185, 0.07, 0.04);
  leftLock.rotation.z = 0.14;
  leftLock.castShadow = true;
  head.add(leftLock);

  const rightLock = new THREE.Mesh(sideLockGeo, hairMat);
  rightLock.position.set(0.185, 0.07, 0.04);
  rightLock.rotation.z = -0.14;
  rightLock.castShadow = true;
  head.add(rightLock);

  const bangsGeo = new THREE.ConeGeometry(0.07, 0.14, 12);
  for (let i = -1; i <= 1; i++) {
    const bang = new THREE.Mesh(bangsGeo, hairMat);
    bang.position.set(i * 0.075, 0.255, 0.168);
    bang.rotation.z = Math.PI + i * 0.14;
    bang.rotation.x = 0.22;
    head.add(bang);
  }

  // Headphone / AI ear accent
  const earPadGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.032, 18);
  const leftEarPad = new THREE.Mesh(earPadGeo, trimMat);
  leftEarPad.rotation.z = Math.PI / 2;
  leftEarPad.position.set(-0.205, 0.16, 0);
  head.add(leftEarPad);

  const rightEarPad = new THREE.Mesh(earPadGeo, trimMat);
  rightEarPad.rotation.z = Math.PI / 2;
  rightEarPad.position.set(0.205, 0.16, 0);
  head.add(rightEarPad);

  // Eyes (left & right)
  const buildEye = (xOffset: number) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(xOffset, 0.165, 0.172);

    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 16, 16),
      eyeWhiteMat
    );
    sclera.scale.set(1.0, 1.15, 0.55);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 14, 14),
      pupilMat
    );
    pupil.position.z = 0.015;
    pupil.scale.set(1, 1.1, 0.55);
    eyeGroup.add(pupil);

    const eyelid = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.085, 0.045),
      skinMat
    );
    eyelid.position.set(0, 0.045, 0.012);
    eyelid.scale.y = 0.05;
    eyeGroup.add(eyelid);

    head.add(eyeGroup);
    return { eyeGroup, pupil, eyelid };
  };

  const leftEyeParts = buildEye(-0.072);
  const rightEyeParts = buildEye(0.072);

  // Eyebrows
  const browGeo = new THREE.BoxGeometry(0.065, 0.012, 0.016);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.072, 0.228, 0.178);
  head.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.072, 0.228, 0.178);
  head.add(rightBrow);

  // Mouth
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.008, 10, 20, Math.PI),
    mouthMat
  );
  mouth.position.set(0, 0.082, 0.182);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  // Articulated Arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.37, 0);
    torso.add(shoulder);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052, 0.21, 8, 14),
      outfitMat
    );
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.25, 0);
    shoulder.add(forearm);

    const lowerArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044, 0.2, 8, 14),
      skinMat
    );
    lowerArm.position.y = -0.11;
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 14, 14),
      skinMat
    );
    hand.position.y = -0.24;
    forearm.add(hand);

    return { shoulder, forearm };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Contact shadow disc
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  return {
    root,
    hips,
    torso,
    head,
    leftEye: leftEyeParts.eyeGroup,
    rightEye: rightEyeParts.eyeGroup,
    leftPupil: leftEyeParts.pupil,
    rightPupil: rightEyeParts.pupil,
    leftEyelid: leftEyeParts.eyelid,
    rightEyelid: rightEyeParts.eyelid,
    mouth,
    leftBrow,
    rightBrow,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftForearm: leftArm.forearm,
    rightForearm: rightArm.forearm,
    halo,
    outfitMaterials,
    hairMaterials,
    coreEmissiveMaterial,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      shadowTex.dispose();
    },
  };
}

export function animateProceduralAvatar(
  rig: ProceduralAvatarRig,
  elapsed: number,
  delta: number,
  emotion: AvatarEmotion,
  action: AvatarAction,
  isSpeaking: boolean,
  pointerX: number,
  pointerY: number
) {
  // Breathing idle
  const breath = Math.sin(elapsed * 2.1);
  rig.hips.position.y = THREE.MathUtils.damp(
    rig.hips.position.y,
    0.88 + breath * 0.012 + (action === "dance" ? Math.abs(Math.sin(elapsed * 5.2)) * 0.055 : 0),
    8,
    delta
  );

  // Blinking cycle every ~3.6 seconds
  const blinkCycle = elapsed % 3.6;
  const blinkAmount =
    blinkCycle > 3.42 && blinkCycle < 3.58
      ? Math.sin(((blinkCycle - 3.42) / 0.16) * Math.PI)
      : 0;
  rig.leftEyelid.scale.y = Math.max(0.04, blinkAmount * 1.15);
  rig.rightEyelid.scale.y = Math.max(0.04, blinkAmount * 1.15);
  rig.leftEyelid.position.y = 0.045 - blinkAmount * 0.045;
  rig.rightEyelid.position.y = 0.045 - blinkAmount * 0.045;

  // Eye pupil subtle look + pointer follow
  const eyeX = THREE.MathUtils.clamp(
    pointerX * 0.009 + Math.sin(elapsed * 0.8) * 0.003,
    -0.012,
    0.012
  );
  const eyeY = THREE.MathUtils.clamp(pointerY * 0.007, -0.009, 0.009);
  rig.leftPupil.position.x = THREE.MathUtils.damp(rig.leftPupil.position.x, eyeX, 10, delta);
  rig.rightPupil.position.x = THREE.MathUtils.damp(rig.rightPupil.position.x, eyeX, 10, delta);
  rig.leftPupil.position.y = THREE.MathUtils.damp(rig.leftPupil.position.y, eyeY, 10, delta);
  rig.rightPupil.position.y = THREE.MathUtils.damp(rig.rightPupil.position.y, eyeY, 10, delta);

  // Head movement based on emotion & pointer
  let targetHeadX = -pointerY * 0.12 + Math.sin(elapsed * 0.9) * 0.03;
  let targetHeadY = pointerX * 0.22 + Math.sin(elapsed * 0.6) * 0.06;
  let targetHeadZ = 0;

  if (emotion === "thinking") {
    targetHeadZ = 0.14;
    targetHeadX -= 0.08;
  } else if (emotion === "sad") {
    targetHeadX += 0.16;
  } else if (emotion === "excited") {
    targetHeadZ = Math.sin(elapsed * 4) * 0.07;
  }

  if (action === "dance") {
    targetHeadZ = Math.sin(elapsed * 5.2) * 0.12;
  }

  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, targetHeadX, 6, delta);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, targetHeadY, 6, delta);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, targetHeadZ, 6, delta);

  // Emotions: brows, mouth, core glow
  let browTilt = 0;
  let browY = 0.228;
  let mouthRotZ = Math.PI; // smile
  let mouthScaleY = 1;
  let coreHueColor = 0x0ea5e9;

  if (emotion === "happy") {
    browY = 0.236;
    mouthScaleY = 1.25;
    coreHueColor = 0x10b981;
  } else if (emotion === "excited") {
    browY = 0.244;
    mouthScaleY = 1.45;
    coreHueColor = 0xf59e0b;
  } else if (emotion === "sad") {
    browTilt = -0.25;
    browY = 0.22;
    mouthRotZ = 0; // frown
    mouthScaleY = 0.9;
    coreHueColor = 0x6366f1;
  } else if (emotion === "thinking") {
    browTilt = 0.16;
    mouthScaleY = 0.55;
    coreHueColor = 0x38bdf8;
  }

  // Speaking mouth animation
  if (isSpeaking) {
    mouthScaleY = 0.7 + Math.abs(Math.sin(elapsed * 16)) * 1.1;
  }

  rig.leftBrow.position.y = THREE.MathUtils.damp(rig.leftBrow.position.y, browY, 8, delta);
  rig.rightBrow.position.y = THREE.MathUtils.damp(rig.rightBrow.position.y, browY, 8, delta);
  rig.leftBrow.rotation.z = THREE.MathUtils.damp(rig.leftBrow.rotation.z, -browTilt, 8, delta);
  rig.rightBrow.rotation.z = THREE.MathUtils.damp(rig.rightBrow.rotation.z, browTilt, 8, delta);
  rig.mouth.rotation.z = THREE.MathUtils.damp(rig.mouth.rotation.z, mouthRotZ, 10, delta);
  rig.mouth.scale.y = THREE.MathUtils.damp(rig.mouth.scale.y, mouthScaleY, 14, delta);

  rig.coreEmissiveMaterial.emissive.lerp(new THREE.Color(coreHueColor), 0.08);
  rig.halo.rotation.z = elapsed * 0.45;

  // Arms & Body Actions (Idle / Wave / Dance)
  if (action === "wave") {
    rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, 2.35, 9, delta);
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -0.35, 9, delta);
    rig.rightForearm.rotation.z = THREE.MathUtils.damp(
      rig.rightForearm.rotation.z,
      Math.sin(elapsed * 9) * 0.48,
      12,
      delta
    );
    rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, -0.14, 6, delta);
    rig.leftForearm.rotation.z = THREE.MathUtils.damp(rig.leftForearm.rotation.z, 0, 6, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.12, 6, delta);
  } else if (action === "dance") {
    const beat = elapsed * 5.2;
    rig.torso.rotation.y = Math.sin(beat * 0.5) * 0.35;
    rig.torso.rotation.z = Math.sin(beat) * 0.08;
    rig.leftShoulder.rotation.z = -0.9 + Math.sin(beat) * 0.7;
    rig.rightShoulder.rotation.z = 0.9 + Math.sin(beat) * 0.7;
    rig.leftForearm.rotation.z = -0.5 - Math.cos(beat) * 0.4;
    rig.rightForearm.rotation.z = 0.5 + Math.cos(beat) * 0.4;
  } else {
    rig.torso.rotation.y = THREE.MathUtils.damp(
      rig.torso.rotation.y,
      Math.sin(elapsed * 0.5) * 0.05,
      5,
      delta
    );
    rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, 0, 6, delta);
    rig.leftShoulder.rotation.z = THREE.MathUtils.damp(
      rig.leftShoulder.rotation.z,
      -0.14 - breath * 0.02,
      6,
      delta
    );
    rig.rightShoulder.rotation.z = THREE.MathUtils.damp(
      rig.rightShoulder.rotation.z,
      0.14 + breath * 0.02,
      6,
      delta
    );
    rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, 0, 6, delta);
    rig.leftForearm.rotation.z = THREE.MathUtils.damp(rig.leftForearm.rotation.z, -0.08, 6, delta);
    rig.rightForearm.rotation.z = THREE.MathUtils.damp(rig.rightForearm.rotation.z, 0.08, 6, delta);
  }
}

export interface RoomThemeResult {
  group: THREE.Group;
  bgColor: number;
  fogColor: number;
  keyColor: number;
  dispose: () => void;
}

export function buildRoomEnvironment(room: RoomEnvironmentType): RoomThemeResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  if (room === "bedroom") {
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x2b221e,
      roughness: 0.75,
      metalness: 0.05,
    });
    const rugMat = new THREE.MeshStandardMaterial({
      color: 0x3b2f4a,
      roughness: 0.92,
      metalness: 0.0,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x3f2e26,
      roughness: 0.65,
    });

    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.75, 40), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.008;
    rug.receiveShadow = true;
    group.add(rug);

    // Nightstand + cozy lamp
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.6, 0.5), woodMat);
    stand.position.set(-1.35, 0.3, -0.85);
    stand.castShadow = true;
    stand.receiveShadow = true;
    group.add(stand);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.18, 0.22, 20),
      lampMat
    );
    lampShade.position.set(-1.35, 0.76, -0.85);
    group.add(lampShade);

    const warmGlow = new THREE.PointLight(0xfbbf24, 1.4, 5);
    warmGlow.position.set(-1.35, 0.75, -0.85);
    group.add(warmGlow);

    disposables.push(floorMat, rugMat, lampMat, woodMat);
    return {
      group,
      bgColor: 0x13111c,
      fogColor: 0x13111c,
      keyColor: 0xffedd5,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (room === "space") {
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.85,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });

    const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 0.08, 48), deckMat);
    platform.position.y = -0.04;
    platform.receiveShadow = true;
    group.add(platform);

    const holoRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.015, 12, 64), ringMat);
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.y = 0.01;
    group.add(holoRing);

    // Instanced starfield
    const starCount = 260;
    const starGeo = new THREE.SphereGeometry(0.025, 6, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const r = 6 + ((i * 73) % 14);
      const theta = i * 2.39996;
      const phi = ((i * 19) % 100) / 100 * Math.PI * 0.75;
      dummy.position.set(
        Math.sin(phi) * Math.cos(theta) * r,
        Math.cos(phi) * r * 0.6 + 1.2,
        Math.sin(phi) * Math.sin(theta) * r - 2
      );
      const s = 0.5 + ((i * 17) % 10) * 0.1;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    group.add(stars);

    // Distant ringed planet
    const planetMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.65,
      metalness: 0.1,
    });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 24), planetMat);
    planet.position.set(3.8, 2.8, -7.5);
    group.add(planet);

    disposables.push(deckMat, ringMat, starGeo, starMat, planetMat);
    return {
      group,
      bgColor: 0x050814,
      fogColor: 0x050814,
      keyColor: 0xe0f2fe,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (room === "beach") {
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xd6b88d,
      roughness: 0.9,
      metalness: 0.0,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      metalness: 0.45,
    });
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfdba74 });

    const sand = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0, 1.0);
    sand.receiveShadow = true;
    group.add(sand);

    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), waterMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.04, -5.5);
    group.add(ocean);

    const sun = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), sunMat);
    sun.position.set(-2.5, 2.4, -10);
    group.add(sun);

    disposables.push(sandMat, waterMat, sunMat);
    return {
      group,
      bgColor: 0x2c1b2e,
      fogColor: 0x2c1b2e,
      keyColor: 0xfde68a,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // Cyber City (default)
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1120,
    roughness: 0.25,
    metalness: 0.78,
  });
  const gridMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.24,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.4,
    metalness: 0.6,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
  });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 0.08, 48), floorMat);
  pad.position.y = -0.04;
  pad.receiveShadow = true;
  group.add(pad);

  const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.4, 48), gridMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.008;
  group.add(ring);

  // Skyline silhouettes in background
  const towerConfigs = [
    { x: -3.2, z: -4.5, w: 0.9, h: 3.6 },
    { x: -1.8, z: -5.4, w: 1.1, h: 4.8 },
    { x: 1.9, z: -5.2, w: 1.0, h: 4.4 },
    { x: 3.4, z: -4.6, w: 0.95, h: 3.2 },
  ];
  towerConfigs.forEach((t, idx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), towerMat);
    tower.position.set(t.x, t.h / 2 - 0.5, t.z);
    group.add(tower);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, t.h * 0.65, 0.05), windowMat);
    strip.position.set(t.x + (idx % 2 === 0 ? 0.2 : -0.2), t.h * 0.45, t.z + t.w / 2 + 0.01);
    group.add(strip);
  });

  disposables.push(floorMat, gridMat, towerMat, windowMat);
  return {
    group,
    bgColor: 0x090d18,
    fogColor: 0x090d18,
    keyColor: 0xe0f2fe,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
