export type MapId = 'foundry' | 'canyon' | 'ice';

export interface MapDef {
  id: MapId;
  name: string;
  blurb: string;
  localWeather: string;
}

export const MAPS: MapDef[] = [
  { id: 'foundry', name: '星环工业港', blurb: '合金甲板、反应堆核心与吊臂掩体。', localWeather: '星尘余烬' },
  { id: 'canyon', name: '赤沙裂谷', blurb: '赤赭岩台、风化石柱与战术脊线。', localWeather: '沙尘暴' },
  { id: 'ice', name: '极光冰原站', blurb: '冰晶尖塔、霜面甲板与低温穹障。', localWeather: '极光飘雪' },
];

export function getMap(id: MapId): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0]!;
}
