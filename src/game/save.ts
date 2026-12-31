import { detectDefaultQuality, type QualityLevel } from '../core/quality';
import type { MechaId } from './mechas';

export const SAVE_KEY = 'stardust-mecha-arena-save';
export const SAVE_VERSION = 1;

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
}

export interface SaveData {
  version: number;
  credits: number;
  settings: GameSettings;
  unlockedMechas: MechaId[];
  selectedMecha: MechaId;
  upgrades: Record<string, number>;
  leaderboard: LeaderboardEntry[];
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    credits: 0,
    settings: {
      quality: detectDefaultQuality(),
      bgm: 0.55,
      sfx: 0.8,
      shake: true,
    },
    unlockedMechas: ['vanguard-01'],
    selectedMecha: 'vanguard-01',
    upgrades: {},
    leaderboard: [],
  };
}

function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<SaveData>;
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
    },
    unlockedMechas: Array.isArray(data.unlockedMechas) && data.unlockedMechas.length
      ? data.unlockedMechas
      : base.unlockedMechas,
    selectedMecha: data.selectedMecha ?? 'vanguard-01',
    upgrades: data.upgrades && typeof data.upgrades === 'object' ? data.upgrades : {},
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
  const rankIndex = next.findIndex((row) => row === entry || (row.date === entry.date && row.score === entry.score));
  return {
    data: { ...data, leaderboard: next },
    rank: rankIndex >= 0 ? rankIndex + 1 : null,
  };
}
