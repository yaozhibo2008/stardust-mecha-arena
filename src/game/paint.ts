import type { MechaDef, MechaId, MechaPalette } from './mechas';

export type PaintFinish = 'metal' | 'matte' | 'mirror';
export type LiveryId = 'factory' | 'stardust' | 'comet' | 'shadow' | 'aurora' | 'wastes' | 'custom';

export interface PaintConfig {
  livery: LiveryId;
  primary: string;
  secondary: string;
  glow: string;
  finish: PaintFinish;
  saved: boolean;
}

export interface LiveryDef {
  id: Exclude<LiveryId, 'custom'>;
  name: string;
  primary: string;
  secondary: string;
  glow: string;
  finish: PaintFinish;
}

export const LIVERIES: LiveryDef[] = [
  { id: 'factory', name: '原厂标准', primary: '', secondary: '', glow: '', finish: 'metal' },
  { id: 'stardust', name: '星尘蓝银', primary: '#8eb6d8', secondary: '#e7f3ff', glow: '#4de2ff', finish: 'metal' },
  { id: 'comet', name: '赤红彗星', primary: '#b4332c', secondary: '#ffb089', glow: '#ff6a3a', finish: 'metal' },
  { id: 'shadow', name: '暗影黑金', primary: '#1c1a22', secondary: '#d4b06a', glow: '#f0d48a', finish: 'matte' },
  { id: 'aurora', name: '极光冰晶', primary: '#9fd4ea', secondary: '#e8fbff', glow: '#7dffd2', finish: 'mirror' },
  { id: 'wastes', name: '废土沙暴', primary: '#8a5a32', secondary: '#e0b070', glow: '#ffb347', finish: 'matte' },
];

export const FINISHES: Array<{ id: PaintFinish; name: string }> = [
  { id: 'metal', name: '金属战甲' },
  { id: 'matte', name: '哑光隐身' },
  { id: 'mirror', name: '高光镜面' },
];

export function hexOf(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function factoryPaint(def: MechaDef): PaintConfig {
  return {
    livery: 'factory',
    primary: hexOf(def.palette.armor),
    secondary: hexOf(def.palette.trim),
    glow: hexOf(def.palette.glow),
    finish: 'metal',
    saved: false,
  };
}

export function defaultPaints(ids: MechaId[], getDef: (id: MechaId) => MechaDef): Record<MechaId, PaintConfig> {
  const out = {} as Record<MechaId, PaintConfig>;
  for (const id of ids) out[id] = factoryPaint(getDef(id));
  return out;
}

export function applyLivery(def: MechaDef, id: LiveryId): PaintConfig {
  if (id === 'factory' || id === 'custom') return { ...factoryPaint(def), livery: id === 'custom' ? 'custom' : 'factory' };
  const livery = LIVERIES.find((item) => item.id === id) ?? LIVERIES[0]!;
  return {
    livery: livery.id,
    primary: livery.primary,
    secondary: livery.secondary,
    glow: livery.glow,
    finish: livery.finish,
    saved: false,
  };
}

export function parseHex(value: string, fallback: number): number {
  const hex = value.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return fallback;
  return Number.parseInt(hex, 16);
}

function shade(color: number, amount: number): number {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 255) * amount));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 255) * amount));
  const b = Math.min(255, Math.max(0, (color & 255) * amount));
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

export function resolvePaint(def: MechaDef, paint: PaintConfig | undefined): { palette: MechaPalette; metal: number; rough: number } {
  const cfg = paint ?? factoryPaint(def);
  if (cfg.livery === 'factory') {
    return { palette: def.palette, metal: 0.72, rough: 0.32 };
  }
  const armor = parseHex(cfg.primary, def.palette.armor);
  const trim = parseHex(cfg.secondary, def.palette.trim);
  const glow = parseHex(cfg.glow, def.palette.glow);
  const finish = cfg.finish;
  return {
    palette: {
      armor,
      trim,
      glow,
      visor: glow,
      dark: shade(armor, 0.28),
    },
    metal: finish === 'mirror' ? 0.96 : finish === 'matte' ? 0.16 : 0.74,
    rough: finish === 'mirror' ? 0.08 : finish === 'matte' ? 0.84 : 0.3,
  };
}

export function sanitizePaint(raw: unknown, def: MechaDef): PaintConfig {
  const base = factoryPaint(def);
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<PaintConfig>;
  const livery = data.livery;
  const finish = data.finish;
  return {
    livery: livery === 'factory' || livery === 'stardust' || livery === 'comet' || livery === 'shadow' || livery === 'aurora' || livery === 'wastes' || livery === 'custom' ? livery : 'factory',
    primary: typeof data.primary === 'string' ? data.primary : base.primary,
    secondary: typeof data.secondary === 'string' ? data.secondary : base.secondary,
    glow: typeof data.glow === 'string' ? data.glow : base.glow,
    finish: finish === 'metal' || finish === 'matte' || finish === 'mirror' ? finish : 'metal',
    saved: data.saved === true,
  };
}
