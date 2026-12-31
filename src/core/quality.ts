export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualityProfile {
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  bloom: boolean;
  bloomStrength: number;
  particleCap: number;
  extraLights: boolean;
  anisotropy: number;
}

export const QUALITY: Record<QualityLevel, QualityProfile> = {
  high: {
    pixelRatioCap: 2,
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    bloomStrength: 0.28,
    particleCap: 160,
    extraLights: true,
    anisotropy: 8,
  },
  medium: {
    pixelRatioCap: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    bloom: true,
    bloomStrength: 0.18,
    particleCap: 80,
    extraLights: true,
    anisotropy: 4,
  },
  low: {
    pixelRatioCap: 1,
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    bloomStrength: 0,
    particleCap: 36,
    extraLights: false,
    anisotropy: 1,
  },
};

export function detectDefaultQuality(): QualityLevel {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const narrow = Math.min(window.innerWidth, window.innerHeight) < 700;
  if (coarse || narrow) return 'medium';
  return 'high';
}
