export type UpgradeId = 'damage' | 'firerate' | 'armor' | 'mobility';
export type SlotId = 'muzzle' | 'core' | 'aux';
export type AttachId =
  | 'pierce-rifling'
  | 'twin-diffuser'
  | 'rapid-cycler'
  | 'crit-matrix'
  | 'nano-repair'
  | 'overload-cell'
  | 'mag-thruster'
  | 'quantum-regen'
  | 'combo-amp';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  blurb: string;
}

export interface AttachDef {
  id: AttachId;
  slot: SlotId;
  name: string;
  blurb: string;
  cost: number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'damage', name: '火力威力', blurb: '提升武器伤害' },
  { id: 'firerate', name: '射速冷却', blurb: '提升射速并缩短技能冷却' },
  { id: 'armor', name: '装甲护盾', blurb: '提升最大生命与护盾' },
  { id: 'mobility', name: '推进机动', blurb: '提升移速并降低冲刺能耗' },
];

export const ATTACHMENTS: AttachDef[] = [
  { id: 'pierce-rifling', slot: 'muzzle', name: '穿甲膛线', blurb: '穿透 +1，对 Boss 伤害 +15%', cost: 180 },
  { id: 'twin-diffuser', slot: 'muzzle', name: '双联扩散口', blurb: '额外射出两发斜向弹', cost: 180 },
  { id: 'rapid-cycler', slot: 'muzzle', name: '高频加速器', blurb: '射速 +20%', cost: 180 },
  { id: 'crit-matrix', slot: 'core', name: '暴击矩阵', blurb: '暴击率 +18%，金色伤害数字', cost: 200 },
  { id: 'nano-repair', slot: 'core', name: '纳米修复核', blurb: '击杀时回复生命与护盾', cost: 200 },
  { id: 'overload-cell', slot: 'core', name: '过载电容', blurb: '终极充能速度 +25%', cost: 200 },
  { id: 'mag-thruster', slot: 'aux', name: '磁力推进器', blurb: '冲刺冷却 -25%', cost: 160 },
  { id: 'quantum-regen', slot: 'aux', name: '量子再生器', blurb: '护盾回复加快', cost: 160 },
  { id: 'combo-amp', slot: 'aux', name: '连击增幅器', blurb: '连击时限 +2.5 秒，得分 +20%', cost: 160 },
];

export const SLOT_NAMES: Record<SlotId, string> = {
  muzzle: '枪口',
  core: '核心',
  aux: '辅助',
};

export function upgradeCost(level: number): number {
  return 70 + level * 55;
}

export function getAttach(id: AttachId): AttachDef {
  return ATTACHMENTS.find((a) => a.id === id)!;
}
