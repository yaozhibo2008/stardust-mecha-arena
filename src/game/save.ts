import { detectDefaultQuality, type QualityLevel } from '../core/quality';
import type { AttachId, SlotId, UpgradeId } from './loadout';
import type { MapId } from './maps';
import type { MechaId } from './mechas';

export const SAVE_KEY = 'stardust-mecha-arena-save';
export const SAVE_VERSION = 2;

export type TimeMode = 'day' | 'dusk' | 'night' | 'cycle';
export type WeatherMode = 'clear' | 'rain' | 'storm' | 'local';

export interface LeaderboardEntry {
  score: number;
  wave: number;
  maxCombo: number;
  mechaId: MechaId;
  mechaName: string;
  date: string;
}

export interface GameSettings {
  quality: QualityLevel;
  bgm: number;
  sfx: number;
  shake: boolean;
  timeMode: TimeMode;
  weather: WeatherMode;
}

export interface SaveData {
  version: number;
  credits: number;
  settings: GameSettings;
  unlockedMechas: MechaId[];
  selectedMecha: MechaId;
  selectedMap: MapId;
  upgrades: Record<UpgradeId, number>;
  ownedAttachments: AttachId[];
  equipped: Record<SlotId, AttachId | null>;
  leaderboard: LeaderboardEntry[];
}

const UPGRADE_IDS: UpgradeId[] = ['damage', 'firerate', 'armor', 'mobility'];

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    credits: 0,
    settings: {
      quality: detectDefaultQuality(),
      bgm: 0.55,
      sfx: 0.8,
      shake: true,
      timeMode: 'dusk',
      weather: 'clear',
    },
    unlockedMechas: ['vanguard-01'],
    selectedMecha: 'vanguard-01',
    selectedMap: 'foundry',
    upgrades: { damage: 1, firerate: 1, armor: 1, mobility: 1 },
    ownedAttachments: [],
    equipped: { muzzle: null, core: null, aux: null },
    leaderboard: [],
  };
}

function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<SaveData> & { upgrades?: Record<string, number> };
  const upgrades = { ...base.upgrades };
  for (const id of UPGRADE_IDS) {
    const lv = data.upgrades?.[id];
    if (typeof lv === 'number') upgrades[id] = Math.min(5, Math.max(1, Math.round(lv)));
  }
  const timeMode = data.settings?.timeMode;
  const weather = data.settings?.weather;
  return {
    version: SAVE_VERSION,
    credits: typeof data.credits === 'number' ? Math.max(0, data.credits) : 0,
    settings: {
      quality: data.settings?.quality === 'low' || data.settings?.quality === 'medium' || data.settings?.quality === 'high'
        ? data.settings.quality
        : base.settings.quality,
      bgm: clamp01(data.settings?.bgm ?? base.settings.bgm),
      sfx: clamp01(data.settings?.sfx ?? base.settings.sfx),
      shake: data.settings?.shake !== false,
      timeMode: timeMode === 'day' || timeMode === 'dusk' || timeMode === 'night' || timeMode === 'cycle' ? timeMode : 'dusk',
      weather: weather === 'clear' || weather === 'rain' || weather === 'storm' || weather === 'local' ? weather : 'clear',
    },
    unlockedMechas: Array.isArray(data.unlockedMechas) && data.unlockedMechas.length ? data.unlockedMechas : base.unlockedMechas,
    selectedMecha: data.selectedMecha ?? 'vanguard-01',
    selectedMap: data.selectedMap === 'canyon' || data.selectedMap === 'ice' || data.selectedMap === 'foundry' ? data.selectedMap : 'foundry',
    upgrades,
    ownedAttachments: Array.isArray(data.ownedAttachments) ? data.ownedAttachments : [],
    equipped: {
      muzzle: data.equipped?.muzzle ?? null,
      core: data.equipped?.core ?? null,
      aux: data.equipped?.aux ?? null,
    },
    leaderboard: Array.isArray(data.leaderboard) ? data.leaderboard.slice(0, 10) : [],
  };
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return migrate(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: SAVE_VERSION }));
}

export function pushLeaderboard(data: SaveData, entry: LeaderboardEntry): { data: SaveData; rank: number | null } {
  const next = [...data.leaderboard, entry].sort((a, b) => b.score - a.score).slice(0, 10);
  const rankIndex = next.findIndex((row) => row.date === entry.date && row.score === entry.score && row.wave === entry.wave);
  return { data: { ...data, leaderboard: next }, rank: rankIndex >= 0 ? rankIndex + 1 : null };
}
