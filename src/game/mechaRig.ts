import * as THREE from 'three';
import type { MechaDef, MechaPalette, Silhouette } from './mechas';

export type RigKind = Silhouette | 'rusher' | 'shooter' | 'bomber' | 'sniper' | 'support' | 'dawn' | 'carrier';

export interface MechaRig {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  jets: THREE.Mesh[];
  flashMats: THREE.MeshStandardMaterial[];
  update: (dt: number, moving: number, leanX: number, firing: boolean, time: number) => void;
}

function mat(color: number, metal: number, rough: number, emissive = 0x000000, emit = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive, emissiveIntensity: emit });
}

export function buildMechaRig(def: MechaDef, shadows: boolean, palette: MechaPalette = def.palette, metal = 0.72, rough = 0.32): MechaRig {
  return buildRig(def.silhouette, palette, def.scale, shadows, metal, rough);
}

export function buildEnemyRig(kind: RigKind, shadows: boolean): MechaRig {
  const palettes: Record<string, MechaPalette> = {
    rusher: { armor: 0x6a3040, trim: 0xff8aa0, glow: 0xff4d6d, visor: 0xffc0cc, dark: 0x1a1014 },
    shooter: { armor: 0x6a4a28, trim: 0xffc078, glow: 0xff9a3a, visor: 0xffe0a0, dark: 0x1c140c },
    bomber: { armor: 0x5a2030, trim: 0xff6688, glow: 0xff3355, visor: 0xffaabb, dark: 0x18080c },
    sniper: { armor: 0x2a3048, trim: 0x88a0ff, glow: 0x6688ff, visor: 0xc0d0ff, dark: 0x10141c },
    support: { armor: 0x245848, trim: 0x7dffc8, glow: 0x3dffb0, visor: 0xc8ffe8, dark: 0x0c1814 },
    dawn: { armor: 0x3a3428, trim: 0xffd27a, glow: 0xffb347, visor: 0xfff0c0, dark: 0x14110c },
    carrier: { armor: 0x2a1830, trim: 0xff6ad5, glow: 0xc040ff, visor: 0xffb0f0, dark: 0x100814 },
  };
  const scale = kind === 'dawn' ? 2.2 : kind === 'carrier' ? 2.6 : kind === 'bomber' ? 0.7 : kind === 'shooter' || kind === 'support' ? 1.08 : 0.92;
  return buildRig(kind, palettes[kind] ?? palettes.rusher!, scale, shadows, 0.72, 0.32);
}

function buildRig(kind: RigKind, palette: MechaPalette, scale: number, shadows: boolean, metal: number, rough: number): MechaRig {
  if (kind === 'carrier') return buildCarrier(palette, scale, shadows);
  if (kind === 'bomber') return buildDrone(palette, scale, shadows);

  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const armor = mat(palette.armor, metal, rough);
  const trim = mat(palette.trim, Math.min(0.9, metal * 0.8), Math.min(0.7, rough + 0.04));
  const dark = mat(palette.dark, Math.min(0.92, metal + 0.08), Math.min(0.7, rough + 0.08));
  const glow = mat(palette.glow, 0.2, 0.25, palette.glow, 2.1);
  const visor = mat(palette.visor, 0.15, 0.12, palette.visor, 2.8);
  const flashMats = [armor, trim, glow];

  const wide = kind === 'vulcan' || kind === 'dawn' || kind === 'shooter' || kind === 'support';
  const slim = kind === 'specter' || kind === 'sniper' || kind === 'rusher';
  const torsoW = wide ? 1.15 : slim ? 0.72 : 0.92;
  const shoulderX = wide ? 0.78 : slim ? 0.5 : 0.62;

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.75, 0.28, 0.46), dark);
  pelvis.position.y = 0.92;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, kind === 'dawn' ? 0.95 : 0.78, 0.58), armor);
  torso.position.y = 1.42;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.12), glow);
  chest.position.set(0, 1.48, 0.32);
  group.add(pelvis, torso, chest);

  const head = new THREE.Group();
  head.position.y = 2.08;
  const helm = new THREE.Mesh(new THREE.BoxGeometry(slim ? 0.36 : 0.46, 0.38, kind === 'specter' ? 0.55 : 0.42), armor);
  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.08), visor);
  visorMesh.position.set(0, 0.02, kind === 'specter' ? 0.28 : 0.22);
  head.add(helm, visorMesh);
  group.add(head);

  const pack = new THREE.Group();
  pack.position.set(0, 1.5, -0.42);
  pack.add(new THREE.Mesh(new THREE.BoxGeometry(wide ? 0.9 : 0.7, 0.55, 0.28), dark));
  const jetL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.28, 8), glow);
  const jetR = jetL.clone();
  jetL.position.set(-0.2, -0.28, -0.04);
  jetR.position.set(0.2, -0.28, -0.04);
  pack.add(jetL, jetR);
  group.add(pack);

  if (kind === 'volt') {
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.45), trim);
    const finR = finL.clone();
    finL.position.set(-0.42, 1.7, -0.35);
    finR.position.set(0.42, 1.7, -0.35);
    group.add(finL, finR);
  }
  if (kind === 'aegis' || kind === 'support') {
    const podL = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glow);
    const podR = podL.clone();
    podL.position.set(-0.85, 1.7, -0.1);
    podR.position.set(0.85, 1.7, -0.1);
    group.add(podL, podR);
  }
  if (kind === 'dawn') {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.3), trim);
    crown.position.set(0, 2.4, 0);
    group.add(crown);
  }

  const makeArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 1.68, 0);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(wide ? 0.4 : 0.28, 0.22, 0.34), trim);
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
  group.add(left.shoulder, right.shoulder);

  const gun = new THREE.Group();
  gun.position.set(0.08, -0.38, 0.18);
  const barrelLen = kind === 'specter' || kind === 'sniper' ? 1.15 : kind === 'vulcan' ? 0.55 : 0.42;
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(kind === 'vulcan' ? 0.22 : 0.14, 0.14, barrelLen), dark);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, barrelLen, 8), trim);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = barrelLen * 0.55;
  const muzzle = new THREE.Object3D();
  muzzle.position.z = barrelLen + 0.2;
  gun.add(gunBody, barrel, muzzle);
  right.elbow.add(gun);
  if (kind === 'vulcan') {
    const gun2 = gun.clone();
    gun2.position.x = -0.12;
    left.elbow.add(gun2);
  }

  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * (wide ? 0.3 : 0.24), 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(wide ? 0.3 : 0.24, 0.46, 0.26), armor);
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
  group.add(legL.hip, legR.hip);

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = shadows;
      obj.receiveShadow = shadows;
    }
  });

  return {
    group, muzzle, jets: [jetL, jetR], flashMats,
    update: (dt, moving, leanX, firing, time) => {
      const stride = Math.sin(time * 10) * moving;
      legL.hip.rotation.x = stride * 0.55;
      legR.hip.rotation.x = -stride * 0.55;
      group.rotation.z = THREE.MathUtils.damp(group.rotation.z, -leanX * 0.12, 8, dt);
      group.position.y = Math.abs(Math.sin(time * 10)) * 0.04 * moving;
      right.shoulder.rotation.x = firing ? -0.85 : -0.2;
      left.shoulder.rotation.x = firing ? -0.35 : -0.1;
      const jetScale = 0.7 + moving * 0.8;
      jetL.scale.set(1, jetScale, 1);
      jetR.scale.set(1, jetScale, 1);
    },
  };
}

function buildDrone(palette: MechaPalette, scale: number, shadows: boolean): MechaRig {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const glow = mat(palette.glow, 0.2, 0.25, palette.glow, 2);
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), mat(palette.armor, 0.6, 0.3));
  body.position.y = 1.1;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), glow);
  core.position.y = 1.1;
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 1.1, 0.6);
  group.add(body, core, muzzle);
  group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = shadows; });
  return {
    group, muzzle, jets: [core], flashMats: [glow],
    update: (_dt, moving, _lean, _fire, time) => {
      group.position.y = 0.15 + Math.sin(time * 6) * 0.08;
      body.rotation.y = time * (1.5 + moving);
    },
  };
}

function buildCarrier(palette: MechaPalette, scale: number, shadows: boolean): MechaRig {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const armor = mat(palette.armor, 0.7, 0.35);
  const glow = mat(palette.glow, 0.2, 0.25, palette.glow, 2.2);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 3.6), armor);
  hull.position.y = 1.6;
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 1.1), mat(palette.trim, 0.5, 0.3));
  const wingR = wingL.clone();
  wingL.position.set(-1.8, 1.55, 0);
  wingR.position.set(1.8, 1.55, 0);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), glow);
  core.position.set(0, 1.7, 0.4);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 1.6, 1.9);
  group.add(hull, wingL, wingR, core, muzzle);
  group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = shadows; });
  return {
    group, muzzle, jets: [core], flashMats: [armor, glow],
    update: (_dt, _m, _l, _f, time) => {
      group.position.y = 0.35 + Math.sin(time * 1.6) * 0.12;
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
    m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, 0.2, 10, dt);
    if (m.emissiveIntensity < 0.25) {
      m.emissiveIntensity = Math.max(0, m.emissiveIntensity);
    }
  }
}
