export type AchievementId =
  | 'first-blood'
  | 'combo-nova'
  | 'combo-lord'
  | 'dawn-ender'
  | 'carrier-hunter'
  | 'storm-runner'
  | 'paint-master'
  | 'arms-max'
  | 'attach-expert'
  | 'collector'
  | 'full-roster'
  | 'untouched'
  | 'daily-elite'
  | 'wave-ten'
  | 'night-ace'
  | 'paint-tour';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  blurb: string;
  goal: number;
  reward: number;
}

export interface AchievementState {
  progress: number;
  unlocked: boolean;
  claimed: boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-blood', name: '初露锋芒', blurb: '首次击破敌机', goal: 1, reward: 40 },
  { id: 'combo-nova', name: '连击新星', blurb: '达成 5 连击', goal: 5, reward: 50 },
  { id: 'combo-lord', name: '星尘主宰', blurb: '达成 12 连击', goal: 12, reward: 90 },
  { id: 'dawn-ender', name: '破晓终结者', blurb: '击破泰坦核心·破晓', goal: 1, reward: 80 },
  { id: 'carrier-hunter', name: '蚀星猎手', blurb: '击破深渊母舰·蚀星', goal: 1, reward: 100 },
  { id: 'storm-runner', name: '雷暴行者', blurb: '雷暴天气通关第 3 波', goal: 1, reward: 70 },
  { id: 'paint-master', name: '涂装大师', blurb: '自定义并保存机甲涂装', goal: 1, reward: 40 },
  { id: 'arms-max', name: '武装成型', blurb: '任意升级满 5 级', goal: 5, reward: 60 },
  { id: 'attach-expert', name: '配件专家', blurb: '同时装备 3 槽配件', goal: 3, reward: 60 },
  { id: 'collector', name: '机甲收藏家', blurb: '解锁 3 台以上机甲', goal: 3, reward: 70 },
  { id: 'full-roster', name: '全员集结', blurb: '解锁全部 5 台机甲', goal: 5, reward: 120 },
  { id: 'untouched', name: '无伤先锋', blurb: '无伤通过任意波次', goal: 1, reward: 80 },
  { id: 'daily-elite', name: '每日精锐', blurb: '完成 1 项每日挑战', goal: 1, reward: 50 },
  { id: 'wave-ten', name: '不灭战魂', blurb: '达到第 10 波', goal: 10, reward: 110 },
  { id: 'night-ace', name: '夜战王牌', blurb: '星夜通关第 3 波', goal: 1, reward: 70 },
  { id: 'paint-tour', name: '涂装巡展', blurb: '为 3 台机甲保存涂装', goal: 3, reward: 80 },
];

export function emptyAchievements(): Record<AchievementId, AchievementState> {
  const out = {} as Record<AchievementId, AchievementState>;
  for (const item of ACHIEVEMENTS) out[item.id] = { progress: 0, unlocked: false, claimed: false };
  return out;
}

export function sanitizeAchievements(raw: unknown): Record<AchievementId, AchievementState> {
  const base = emptyAchievements();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<Record<AchievementId, Partial<AchievementState>>>;
  for (const item of ACHIEVEMENTS) {
    const row = data[item.id];
    if (!row) continue;
    const progress = typeof row.progress === 'number' ? Math.max(0, row.progress) : 0;
    base[item.id] = {
      progress,
      unlocked: row.unlocked === true || progress >= item.goal,
      claimed: row.claimed === true,
    };
  }
  return base;
}
