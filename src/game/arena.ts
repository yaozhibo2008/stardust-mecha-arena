import * as THREE from 'three';

export interface CoverBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  height: number;
}

export interface ArenaWorld {
  group: THREE.Group;
  covers: CoverBox[];
  radius: number;
  spawnPoints: THREE.Vector3[];
  lights: THREE.Light[];
}

function canvasTex(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function buildOrbitalFoundry(shadows: boolean, extraLights: boolean): ArenaWorld {
  const group = new THREE.Group();
  const covers: CoverBox[] = [];
  const lights: THREE.Light[] = [];
  const radius = 26;

  const floorMap = canvasTex((g, s) => {
    g.fillStyle = '#4a5864';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(140, 210, 230, 0.38)';
    g.lineWidth = 2;
    for (let i = 0; i <= s; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, s);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(s, i);
      g.stroke();
    }
    g.fillStyle = 'rgba(255, 170, 70, 0.18)';
    for (let i = 0; i < 18; i += 1) g.fillRect((i * 97) % s, (i * 53) % s, 18, 4);
  });
  floorMap.repeat.set(10, 10);

  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius + 0.4, 0.5, 48),
    new THREE.MeshStandardMaterial({ map: floorMap, color: 0xd5dee6, metalness: 0.38, roughness: 0.52 }),
  );
  floor.position.y = -0.25;
  floor.receiveShadow = shadows;
  group.add(floor);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius - 0.3, 0.18, 8, 64),
    new THREE.MeshStandardMaterial({ color: 0x4de2ff, emissive: 0x1aa0c8, emissiveIntensity: 1.4, metalness: 0.3, roughness: 0.25 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const barrier = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.15, radius + 0.15, 3.2, 48, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x4de2ff,
      emissive: 0x2490b8,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  barrier.position.y = 1.6;
  barrier.userData.noAO = true;
  group.add(barrier);

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.8, 0.7, 24),
    new THREE.MeshStandardMaterial({ color: 0x3a4652, metalness: 0.6, roughness: 0.35 }),
  );
  core.position.y = 0.35;
  core.castShadow = shadows;
  core.receiveShadow = shadows;
  group.add(core);
  const coreGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.3, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a2a, emissiveIntensity: 1.8 }),
  );
  coreGlow.position.y = 0.78;
  group.add(coreGlow);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x4a5560, metalness: 0.55, roughness: 0.4 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x6a5340, metalness: 0.25, roughness: 0.7 });
  const addCover = (x: number, z: number, hw: number, hd: number, height: number, crate: boolean) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, height, hd * 2), crate ? crateMat : pillarMat);
    mesh.position.set(x, height / 2, z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    group.add(mesh);
    covers.push({ x, z, hw, hd, height });
  };

  const pillars: Array<[number, number]> = [
    [8, 6], [-8, 6], [8, -6], [-8, -6], [12, 0], [-12, 0], [0, 12], [0, -12],
  ];
  for (const [x, z] of pillars) addCover(x, z, 0.85, 0.85, 3.4, false);
  addCover(4.5, -10, 1.4, 0.9, 1.3, true);
  addCover(-5.2, 9.5, 1.2, 1.1, 1.2, true);
  addCover(10.5, 9, 1.5, 0.8, 1.15, true);
  addCover(-11, -8.5, 1.3, 1.0, 1.25, true);

  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd7a0, emissive: 0xffb15a, emissiveIntensity: 1.6 });
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * (radius - 2.2);
    const z = Math.sin(a) * (radius - 2.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), pillarMat);
    pole.position.set(x, 2.1, z);
    pole.castShadow = shadows;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.4), lampMat);
    lamp.position.set(x, 4.25, z);
    group.add(pole, lamp);
    if (extraLights && i % 2 === 0) {
      const light = new THREE.PointLight(0xffc48a, 18, 16, 2);
      light.position.set(x, 4.1, z);
      group.add(light);
      lights.push(light);
    }
  }

  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x3a3228, 0.92);
  group.add(hemi);
  lights.push(hemi);

  const spawnPoints = [
    new THREE.Vector3(0, 0, -16),
    new THREE.Vector3(14, 0, -8),
    new THREE.Vector3(-14, 0, -8),
    new THREE.Vector3(16, 0, 8),
    new THREE.Vector3(-16, 0, 8),
    new THREE.Vector3(0, 0, 16),
  ];

  return { group, covers, radius, spawnPoints, lights };
}

export function resolveCircleAabb(x: number, z: number, radius: number, box: CoverBox): { x: number; z: number } {
  const cx = Math.max(box.x - box.hw, Math.min(x, box.x + box.hw));
  const cz = Math.max(box.z - box.hd, Math.min(z, box.z + box.hd));
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return { x, z };
  if (d2 < 1e-6) {
    const left = x - (box.x - box.hw);
    const right = box.x + box.hw - x;
    const down = z - (box.z - box.hd);
    const up = box.z + box.hd - z;
    const m = Math.min(left, right, down, up);
    if (m === left) return { x: box.x - box.hw - radius, z };
    if (m === right) return { x: box.x + box.hw + radius, z };
    if (m === down) return { x, z: box.z - box.hd - radius };
    return { x, z: box.z + box.hd + radius };
  }
  const d = Math.sqrt(d2);
  const push = (radius - d) / d;
  return { x: x + dx * push, z: z + dz * push };
}

export function pointHitsCover(x: number, z: number, covers: CoverBox[], pad = 0.12): boolean {
  return covers.some((b) => Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad);
}
