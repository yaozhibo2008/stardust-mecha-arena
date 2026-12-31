import * as THREE from 'three';
import type { MechaDef } from './mechas';

export interface MechaRig {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  jets: THREE.Mesh[];
  flashMats: THREE.MeshStandardMaterial[];
  update: (dt: number, moving: number, leanX: number, firing: boolean, time: number) => void;
}

function mat(color: number, metal: number, rough: number, emissive = 0x000000, emit = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: metal,
    roughness: rough,
    emissive,
    emissiveIntensity: emit,
  });
}

export function buildMechaRig(def: MechaDef, shadows: boolean): MechaRig {
  const group = new THREE.Group();
  group.scale.setScalar(def.scale);
  const armor = mat(def.palette.armor, 0.72, 0.32);
  const trim = mat(def.palette.trim, 0.55, 0.28);
  const dark = mat(def.palette.dark, 0.8, 0.4);
  const glow = mat(def.palette.glow, 0.2, 0.25, def.palette.glow, 1.6);
  const visor = mat(def.palette.visor, 0.15, 0.12, def.palette.visor, 2.2);
  const flashMats = [armor, trim, glow];

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.46), dark);
  pelvis.position.y = 0.92;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.58), armor);
  torso.position.y = 1.42;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.12), glow);
  chest.position.set(0, 1.48, 0.32);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.5), trim);
  collar.position.y = 1.84;

  const head = new THREE.Group();
  head.position.y = 2.08;
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.42), armor);
  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), visor);
  visorMesh.position.set(0, 0.02, 0.22);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.28), trim);
  crest.position.set(0, 0.24, -0.02);
  head.add(helm, visorMesh, crest);

  const pack = new THREE.Group();
  pack.position.set(0, 1.5, -0.42);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.28), dark);
  const jetL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.28, 8), glow);
  const jetR = jetL.clone();
  jetL.position.set(-0.2, -0.28, -0.04);
  jetR.position.set(0.2, -0.28, -0.04);
  pack.add(packBody, jetL, jetR);

  const makeArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.62, 1.68, 0);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.34), trim);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.22), armor);
    upper.position.y = -0.3;
    const elbow = new THREE.Group();
    elbow.position.y = -0.54;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.2), armor);
    lower.position.y = -0.18;
    elbow.add(lower);
    shoulder.add(pad, upper, elbow);
    return { shoulder, elbow };
  };
  const left = makeArm(-1);
  const right = makeArm(1);

  const gun = new THREE.Group();
  gun.position.set(0.08, -0.38, 0.18);
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.7), dark);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.42, 8), trim);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 0.48;
  const muzzle = new THREE.Object3D();
  muzzle.position.z = 0.72;
  gun.add(gunBody, barrel, muzzle);
  right.elbow.add(gun);

  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.24, 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.26), armor);
    thigh.position.y = -0.24;
    const knee = new THREE.Group();
    knee.position.y = -0.5;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), dark);
    shin.position.y = -0.22;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.4), trim);
    foot.position.set(0, -0.46, 0.06);
    knee.add(shin, foot);
    hip.add(thigh, knee);
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  group.add(pelvis, torso, chest, collar, head, pack, left.shoulder, right.shoulder, legL.hip, legR.hip);
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = shadows;
      obj.receiveShadow = shadows;
    }
  });

  return {
    group,
    muzzle,
    jets: [jetL, jetR],
    flashMats,
    update: (dt, moving, leanX, firing, time) => {
      const stride = Math.sin(time * 10) * moving;
      legL.hip.rotation.x = stride * 0.55;
      legR.hip.rotation.x = -stride * 0.55;
      legL.knee.rotation.x = Math.max(0, -stride) * 0.4;
      legR.knee.rotation.x = Math.max(0, stride) * 0.4;
      group.rotation.z = THREE.MathUtils.damp(group.rotation.z, -leanX * 0.12, 8, dt);
      group.position.y = Math.abs(Math.sin(time * 10)) * 0.04 * moving;
      left.shoulder.rotation.x = firing ? -0.35 : -0.1 + stride * 0.15;
      right.shoulder.rotation.x = firing ? -0.85 : -0.2;
      const jetScale = 0.7 + moving * 0.8 + (firing ? 0.2 : 0);
      jetL.scale.set(1, jetScale, 1);
      jetR.scale.set(1, jetScale, 1);
    },
  };
}

export function flashRig(rig: MechaRig, peak = 2.2): void {
  for (const m of rig.flashMats) {
    m.emissive.setHex(0xffffff);
    m.emissiveIntensity = peak;
  }
}

export function recoverFlash(rig: MechaRig, dt: number): void {
  for (const m of rig.flashMats) {
    m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, m.emissive.getHex() === 0xffffff ? 0.15 : m.emissiveIntensity, 10, dt);
    if (m.emissiveIntensity < 0.2) {
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
  }
}
