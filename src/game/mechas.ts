export type MechaId =
  | 'vanguard-01'
  | 'crimson-bulwark'
  | 'phantom-needle'
  | 'thunder-howitzer'
  | 'nova-aegis';

export type WeaponKind = 'pulse-rifle' | 'scatter-cannon' | 'needle-carbine' | 'arc-howitzer' | 'beam-repeater';
export type SkillKind = 'plasma-dash' | 'fortress-wall' | 'blink-slash' | 'gravity-well' | 'aegis-pulse';
export type UltimateKind = 'orbital-barrage' | 'siege-nova' | 'phantom-storm' | 'rail-judgment' | 'starfall-ward';

export interface WeaponDef {
  kind: WeaponKind;
  name: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  spread: number;
  pellets: number;
  color: number;
}

export interface SkillDef {
  kind: SkillKind;
  name: string;
  cooldown: number;
  energyCost: number;
}

export interface UltimateDef {
  kind: UltimateKind;
  name: string;
  chargeNeeded: number;
}

export interface MechaPalette {
  armor: number;
  trim: number;
  glow: number;
  visor: number;
  dark: number;
}

export interface MechaDef {
  id: MechaId;
  name: string;
  codename: string;
  role: string;
  blurb: string;
  unlockedByDefault: boolean;
  unlockCost: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  scale: number;
  palette: MechaPalette;
  weapon: WeaponDef;
  skill: SkillDef;
  ultimate: UltimateDef;
}

export const MECHAS: MechaDef[] = [
  {
    id: 'vanguard-01',
    name: '苍穹先锋',
    codename: 'Vanguard-01',
    role: '突击射手',
    blurb: '均衡机身与脉冲步枪，等离子突进撕开缺口，轨道弹幕清场。',
    unlockedByDefault: true,
    unlockCost: 0,
    maxHp: 120,
    moveSpeed: 9.2,
    radius: 0.72,
    scale: 1,
    palette: { armor: 0x8aa4b8, trim: 0xd7e6f2, glow: 0x4de2ff, visor: 0x7af0ff, dark: 0x1a2430 },
    weapon: {
      kind: 'pulse-rifle',
      name: '脉冲步枪',
      damage: 9,
      fireRate: 8.5,
      projectileSpeed: 46,
      spread: 0.018,
      pellets: 1,
      color: 0x6cf0ff,
    },
    skill: { kind: 'plasma-dash', name: '等离子突进', cooldown: 4.2, energyCost: 28 },
    ultimate: { kind: 'orbital-barrage', name: '轨道弹幕', chargeNeeded: 100 },
  },
  {
    id: 'crimson-bulwark',
    name: '赤焰壁垒',
    codename: 'Bulwark-02',
    role: '重装火力',
    blurb: '厚重装甲与散射炮。第三阶段将实装堡垒力场与攻城新星。',
    unlockedByDefault: false,
    unlockCost: 800,
    maxHp: 170,
    moveSpeed: 7.2,
    radius: 0.88,
    scale: 1.12,
    palette: { armor: 0x8a3a32, trim: 0xe8b089, glow: 0xff6a3a, visor: 0xffc078, dark: 0x2a1412 },
    weapon: {
      kind: 'scatter-cannon',
      name: '赤焰散射炮',
      damage: 6,
      fireRate: 2.4,
      projectileSpeed: 34,
      spread: 0.16,
      pellets: 5,
      color: 0xff7a45,
    },
    skill: { kind: 'fortress-wall', name: '堡垒力场', cooldown: 8, energyCost: 36 },
    ultimate: { kind: 'siege-nova', name: '攻城新星', chargeNeeded: 100 },
  },
  {
    id: 'phantom-needle',
    name: '幽影针锋',
    codename: 'Needle-03',
    role: '高速刺客',
    blurb: '轻骨架与针步枪。第三阶段将实装闪现斩与幻影风暴。',
    unlockedByDefault: false,
    unlockCost: 800,
    maxHp: 90,
    moveSpeed: 11.4,
    radius: 0.62,
    scale: 0.92,
    palette: { armor: 0x3a3558, trim: 0xb9a6ff, glow: 0xc084ff, visor: 0xe9d5ff, dark: 0x14101f },
    weapon: {
      kind: 'needle-carbine',
      name: '幽影针枪',
      damage: 7,
      fireRate: 11,
      projectileSpeed: 58,
      spread: 0.01,
      pellets: 1,
      color: 0xd8b4fe,
    },
    skill: { kind: 'blink-slash', name: '闪现斩', cooldown: 3.6, energyCost: 24 },
    ultimate: { kind: 'phantom-storm', name: '幻影风暴', chargeNeeded: 100 },
  },
  {
    id: 'thunder-howitzer',
    name: '雷霆榴星',
    codename: 'Howitzer-04',
    role: '远程炮击',
    blurb: '肩载电弧榴炮。第三阶段将实装重力井与轨道审判。',
    unlockedByDefault: false,
    unlockCost: 1000,
    maxHp: 110,
    moveSpeed: 7.8,
    radius: 0.8,
    scale: 1.06,
    palette: { armor: 0x3d4d28, trim: 0xd6e27a, glow: 0xd4ff4a, visor: 0xf4ff9a, dark: 0x171c10 },
    weapon: {
      kind: 'arc-howitzer',
      name: '电弧榴炮',
      damage: 22,
      fireRate: 1.35,
      projectileSpeed: 28,
      spread: 0.02,
      pellets: 1,
      color: 0xe4ff6a,
    },
    skill: { kind: 'gravity-well', name: '重力井', cooldown: 9, energyCost: 40 },
    ultimate: { kind: 'rail-judgment', name: '轨道审判', chargeNeeded: 100 },
  },
  {
    id: 'nova-aegis',
    name: '星核守护',
    codename: 'Aegis-05',
    role: '支援护卫',
    blurb: '光束连发与护盾发生器。第三阶段将实装圣盾脉冲与星落守护。',
    unlockedByDefault: false,
    unlockCost: 1200,
    maxHp: 140,
    moveSpeed: 8.4,
    radius: 0.76,
    scale: 1.02,
    palette: { armor: 0x2c4a62, trim: 0xf0d48a, glow: 0xffd36a, visor: 0xfff1c2, dark: 0x101820 },
    weapon: {
      kind: 'beam-repeater',
      name: '星核光束',
      damage: 5,
      fireRate: 12,
      projectileSpeed: 52,
      spread: 0.03,
      pellets: 1,
      color: 0xffe08a,
    },
    skill: { kind: 'aegis-pulse', name: '圣盾脉冲', cooldown: 7.5, energyCost: 32 },
    ultimate: { kind: 'starfall-ward', name: '星落守护', chargeNeeded: 100 },
  },
];

export function getMecha(id: MechaId): MechaDef {
  return MECHAS.find((m) => m.id === id) ?? MECHAS[0]!;
}
