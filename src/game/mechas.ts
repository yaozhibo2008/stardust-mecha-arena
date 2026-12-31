export type MechaId =
  | 'vanguard-01'
  | 'crimson-bulwark'
  | 'phantom-needle'
  | 'thunder-howitzer'
  | 'nova-aegis';

export type WeaponKind = 'pulse-rifle' | 'scatter-cannon' | 'railgun' | 'arc-chain' | 'micro-missiles';
export type SkillKind = 'plasma-dash' | 'thermal-nova' | 'phase-blink' | 'emp-ring' | 'quantum-barrier';
export type UltimateKind = 'orbital-barrage' | 'scorch-salvo' | 'hyper-rail' | 'thunder-overdrive' | 'funnel-swarm';
export type Silhouette = 'vanguard' | 'vulcan' | 'specter' | 'volt' | 'aegis';

export interface WeaponDef {
  kind: WeaponKind;
  name: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  spread: number;
  pellets: number;
  color: number;
  pierce: number;
  splash: number;
  chain: number;
  homing: number;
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
  maxShield: number;
  moveSpeed: number;
  radius: number;
  scale: number;
  silhouette: Silhouette;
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
    blurb: '均衡机身与脉冲步枪。等离子冲刺撕开缺口，轨道轰炸清场。',
    unlockedByDefault: true,
    unlockCost: 0,
    maxHp: 120,
    maxShield: 30,
    moveSpeed: 9.2,
    radius: 0.72,
    scale: 1,
    silhouette: 'vanguard',
    palette: { armor: 0x8aa4b8, trim: 0xd7e6f2, glow: 0x4de2ff, visor: 0x7af0ff, dark: 0x1a2430 },
    weapon: { kind: 'pulse-rifle', name: '脉冲步枪', damage: 9, fireRate: 8.5, projectileSpeed: 46, spread: 0.018, pellets: 1, color: 0x6cf0ff, pierce: 0, splash: 0, chain: 0, homing: 0 },
    skill: { kind: 'plasma-dash', name: '等离子冲刺', cooldown: 4.2, energyCost: 28 },
    ultimate: { kind: 'orbital-barrage', name: '轨道轰炸', chargeNeeded: 100 },
  },
  {
    id: 'crimson-bulwark',
    name: '赤焰重炮',
    codename: 'Vulcan-02',
    role: '重装炮击',
    blurb: '宽肩重甲与双联散射等离子炮。热能护盾震波推开近敌，焦土齐射覆盖阵地。',
    unlockedByDefault: false,
    unlockCost: 360,
    maxHp: 170,
    maxShield: 40,
    moveSpeed: 7.1,
    radius: 0.92,
    scale: 1.16,
    silhouette: 'vulcan',
    palette: { armor: 0x8a3a32, trim: 0xe8b089, glow: 0xff6a3a, visor: 0xffc078, dark: 0x2a1412 },
    weapon: { kind: 'scatter-cannon', name: '双联散射等离子炮', damage: 7, fireRate: 2.2, projectileSpeed: 32, spread: 0.2, pellets: 6, color: 0xff7a45, pierce: 0, splash: 1.4, chain: 0, homing: 0 },
    skill: { kind: 'thermal-nova', name: '热能护盾震波', cooldown: 7.2, energyCost: 34 },
    ultimate: { kind: 'scorch-salvo', name: '焦土齐射', chargeNeeded: 100 },
  },
  {
    id: 'phantom-needle',
    name: '幽影狙击',
    codename: 'Specter-03',
    role: '远程狙击',
    blurb: '修长骨架与贯穿轨道炮。相位闪现后短暂暴击提升，终极轨道狙击横扫战场。',
    unlockedByDefault: false,
    unlockCost: 620,
    maxHp: 92,
    maxShield: 22,
    moveSpeed: 10.6,
    radius: 0.64,
    scale: 0.96,
    silhouette: 'specter',
    palette: { armor: 0x3a3558, trim: 0xb9a6ff, glow: 0xc084ff, visor: 0xe9d5ff, dark: 0x14101f },
    weapon: { kind: 'railgun', name: '贯穿轨道炮', damage: 34, fireRate: 1.15, projectileSpeed: 78, spread: 0.004, pellets: 1, color: 0xd8b4fe, pierce: 3, splash: 0, chain: 0, homing: 0 },
    skill: { kind: 'phase-blink', name: '相位闪现', cooldown: 3.8, energyCost: 24 },
    ultimate: { kind: 'hyper-rail', name: '终极轨道狙击', chargeNeeded: 100 },
  },
  {
    id: 'thunder-howitzer',
    name: '雷霆突击',
    codename: 'Volt-04',
    role: '闪电突击',
    blurb: '双鳍轻甲与电弧链枪。电磁脉冲环迟滞敌群，雷暴过载连续落雷。',
    unlockedByDefault: false,
    unlockCost: 900,
    maxHp: 108,
    maxShield: 28,
    moveSpeed: 10.2,
    radius: 0.7,
    scale: 1.02,
    silhouette: 'volt',
    palette: { armor: 0x2d4a62, trim: 0xd6e27a, glow: 0x7af0ff, visor: 0xf4ff9a, dark: 0x101820 },
    weapon: { kind: 'arc-chain', name: '电弧链枪', damage: 11, fireRate: 5.4, projectileSpeed: 50, spread: 0.02, pellets: 1, color: 0x9be7ff, pierce: 0, splash: 0, chain: 2, homing: 0 },
    skill: { kind: 'emp-ring', name: '电磁脉冲环', cooldown: 6.4, energyCost: 30 },
    ultimate: { kind: 'thunder-overdrive', name: '雷暴过载', chargeNeeded: 100 },
  },
  {
    id: 'nova-aegis',
    name: '星尘圣盾',
    codename: 'Aegis-05',
    role: '要塞护卫',
    blurb: '浮游翼舱与追踪微型导弹。量子防御立场回复护盾，浮游炮阵自动开火。',
    unlockedByDefault: false,
    unlockCost: 1200,
    maxHp: 150,
    maxShield: 70,
    moveSpeed: 7.8,
    radius: 0.86,
    scale: 1.08,
    silhouette: 'aegis',
    palette: { armor: 0x2c4a62, trim: 0xf0d48a, glow: 0xffd36a, visor: 0xfff1c2, dark: 0x101820 },
    weapon: { kind: 'micro-missiles', name: '追踪微型导弹', damage: 12, fireRate: 3.1, projectileSpeed: 28, spread: 0.08, pellets: 2, color: 0xffe08a, pierce: 0, splash: 1.1, chain: 0, homing: 3.4 },
    skill: { kind: 'quantum-barrier', name: '量子防御立场', cooldown: 8.2, energyCost: 32 },
    ultimate: { kind: 'funnel-swarm', name: '浮游炮阵', chargeNeeded: 100 },
  },
];

export function getMecha(id: MechaId): MechaDef {
  return MECHAS.find((m) => m.id === id) ?? MECHAS[0]!;
}
