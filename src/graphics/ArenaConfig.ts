import type { BattleArenaId } from '../types/battle';

export type ArenaPlatformStyle =
  | 'grass'
  | 'moss'
  | 'concrete'
  | 'crystal_rock'
  | 'stone'
  | 'sand'
  | 'snow'
  | 'marble';
export type ArenaAmbientKind =
  | 'meadow'
  | 'forest'
  | 'subway'
  | 'cavern'
  | 'city'
  | 'league'
  | 'desert'
  | 'snow';

export interface ArenaPalette {
  skyStops: [string, string, string, string];
  farHorizon: string;
  farDetail: string;
  midBase: string;
  midShade: string;
  groundMain: string;
  groundAlt: string;
  groundDark: string;
  groundLight: string;
  platformTop: string;
  platformEdge: string;
  platformShadow: string;
  accentA: string;
  accentB: string;
  accentGlow: string;
  fgDetail: string;
}

export interface ArenaConfig {
  id: BattleArenaId;
  name: string;
  outdoor: boolean;
  lightDirection: 'top-right' | 'top-left' | 'top-center';
  rimColor: string;
  vignetteColor: string;
  platformStyle: ArenaPlatformStyle;
  ambientKind: ArenaAmbientKind;
  palette: ArenaPalette;
}

export const ARENA_CONFIGS: Record<BattleArenaId, ArenaConfig> = {
  grassland: {
    id: 'grassland',
    name: 'Route 10 Meadow',
    outdoor: true,
    lightDirection: 'top-right',
    rimColor: 'rgba(254, 243, 199, 0.42)',
    vignetteColor: 'rgba(8, 16, 20, 0.36)',
    platformStyle: 'grass',
    ambientKind: 'meadow',
    palette: {
      skyStops: ['#285D96', '#4682B4', '#79B4D4', '#C3DFCC'],
      farHorizon: '#5F849A',
      farDetail: '#496E83',
      midBase: '#335B40',
      midShade: '#23422F',
      groundMain: '#5C8F4B',
      groundAlt: '#4A783C',
      groundDark: '#355A2B',
      groundLight: '#76AB5A',
      platformTop: '#7FB85F',
      platformEdge: '#594A39',
      platformShadow: 'rgba(18, 32, 16, 0.55)',
      accentA: '#F5EFE0',
      accentB: '#D2DCE6',
      accentGlow: '#FEF3C7',
      fgDetail: '#284925',
    },
  },
  forest: {
    id: 'forest',
    name: 'Pinwheel Forest',
    outdoor: true,
    lightDirection: 'top-left',
    rimColor: 'rgba(190, 242, 100, 0.42)',
    vignetteColor: 'rgba(5, 16, 10, 0.44)',
    platformStyle: 'moss',
    ambientKind: 'forest',
    palette: {
      skyStops: ['#163B29', '#23593D', '#3B7B54', '#7BAE7B'],
      farHorizon: '#315743',
      farDetail: '#234232',
      midBase: '#1F3E2A',
      midShade: '#152B1D',
      groundMain: '#3D6A3B',
      groundAlt: '#31562F',
      groundDark: '#233E22',
      groundLight: '#55874C',
      platformTop: '#5E9150',
      platformEdge: '#3A4A30',
      platformShadow: 'rgba(10, 24, 12, 0.56)',
      accentA: '#D9F99D',
      accentB: '#86EFAC',
      accentGlow: '#FEF08A',
      fgDetail: '#18301B',
    },
  },
  subway: {
    id: 'subway',
    name: 'Battle Subway',
    outdoor: false,
    lightDirection: 'top-center',
    rimColor: 'rgba(253, 224, 71, 0.36)',
    vignetteColor: 'rgba(6, 8, 16, 0.48)',
    platformStyle: 'concrete',
    ambientKind: 'subway',
    palette: {
      skyStops: ['#0D111C', '#141A29', '#1D2538', '#273147'],
      farHorizon: '#1D2436',
      farDetail: '#141926',
      midBase: '#2A3347',
      midShade: '#1D2333',
      groundMain: '#3A4254',
      groundAlt: '#2E3545',
      groundDark: '#212734',
      groundLight: '#4D566C',
      platformTop: '#525C73',
      platformEdge: '#2D3445',
      platformShadow: 'rgba(6, 8, 14, 0.6)',
      accentA: '#FACC15',
      accentB: '#60A5FA',
      accentGlow: '#FEF08A',
      fgDetail: '#191E2B',
    },
  },
  cave: {
    id: 'cave',
    name: 'Chargestone Cavern',
    outdoor: false,
    lightDirection: 'top-center',
    rimColor: 'rgba(56, 189, 248, 0.48)',
    vignetteColor: 'rgba(4, 6, 16, 0.52)',
    platformStyle: 'crystal_rock',
    ambientKind: 'cavern',
    palette: {
      skyStops: ['#0B0D19', '#141729', '#1E233A', '#29304B'],
      farHorizon: '#232B45',
      farDetail: '#1A2036',
      midBase: '#2F3651',
      midShade: '#20263C',
      groundMain: '#383B4E',
      groundAlt: '#2D3042',
      groundDark: '#1E202E',
      groundLight: '#494E66',
      platformTop: '#4A4E66',
      platformEdge: '#27293B',
      platformShadow: 'rgba(6, 8, 18, 0.62)',
      accentA: '#38BDF8',
      accentB: '#7DD3FC',
      accentGlow: '#BAE6FD',
      fgDetail: '#181A28',
    },
  },
  city: {
    id: 'city',
    name: 'Castelia City',
    outdoor: true,
    lightDirection: 'top-left',
    rimColor: 'rgba(251, 191, 36, 0.36)',
    vignetteColor: 'rgba(8, 10, 22, 0.45)',
    platformStyle: 'stone',
    ambientKind: 'city',
    palette: {
      skyStops: ['#161F3B', '#283963', '#495D88', '#837A9C'],
      farHorizon: '#27314D',
      farDetail: '#1E253D',
      midBase: '#2B3246',
      midShade: '#1D2233',
      groundMain: '#474F63',
      groundAlt: '#3B4254',
      groundDark: '#2A303F',
      groundLight: '#5E6880',
      platformTop: '#636D85',
      platformEdge: '#394154',
      platformShadow: 'rgba(8, 10, 18, 0.55)',
      accentA: '#FCD34D',
      accentB: '#93C5FD',
      accentGlow: '#FDE68A',
      fgDetail: '#232837',
    },
  },
  league: {
    id: 'league',
    name: "Champion's Room",
    outdoor: false,
    lightDirection: 'top-center',
    rimColor: 'rgba(245, 181, 63, 0.4)',
    vignetteColor: 'rgba(10, 6, 18, 0.5)',
    platformStyle: 'marble',
    ambientKind: 'league',
    palette: {
      skyStops: ['#141026', '#21193D', '#322557', '#42306E'],
      farHorizon: '#2A1F47',
      farDetail: '#1E1636',
      midBase: '#3A2E5E',
      midShade: '#292045',
      groundMain: '#383052',
      groundAlt: '#2E2745',
      groundDark: '#1F1A30',
      groundLight: '#4E4470',
      platformTop: '#564C78',
      platformEdge: '#2E2747',
      platformShadow: 'rgba(8, 5, 16, 0.6)',
      accentA: '#F5B53F',
      accentB: '#C4B5FD',
      accentGlow: '#FDE68A',
      fgDetail: '#201933',
    },
  },
  desert: {
    id: 'desert',
    name: 'Desert Resort',
    outdoor: true,
    lightDirection: 'top-right',
    rimColor: 'rgba(253, 224, 147, 0.42)',
    vignetteColor: 'rgba(26, 15, 6, 0.36)',
    platformStyle: 'sand',
    ambientKind: 'desert',
    palette: {
      skyStops: ['#6B442A', '#9A633C', '#C78E59', '#E6BF87'],
      farHorizon: '#B48257',
      farDetail: '#9A6C44',
      midBase: '#A97748',
      midShade: '#8B5E36',
      groundMain: '#C7965E',
      groundAlt: '#B3824C',
      groundDark: '#8F6437',
      groundLight: '#DAAE75',
      platformTop: '#D9AD73',
      platformEdge: '#9E7142',
      platformShadow: 'rgba(38, 22, 8, 0.48)',
      accentA: '#FDE68A',
      accentB: '#FDBA74',
      accentGlow: '#FEF3C7',
      fgDetail: '#7A542F',
    },
  },
  snow: {
    id: 'snow',
    name: 'Dragonspiral Peak',
    outdoor: true,
    lightDirection: 'top-left',
    rimColor: 'rgba(224, 242, 254, 0.44)',
    vignetteColor: 'rgba(10, 20, 34, 0.4)',
    platformStyle: 'snow',
    ambientKind: 'snow',
    palette: {
      skyStops: ['#1F3B5C', '#39628A', '#6993B8', '#AECAE0'],
      farHorizon: '#5D7D9E',
      farDetail: '#496887',
      midBase: '#4E6B87',
      midShade: '#39526B',
      groundMain: '#B9D0E2',
      groundAlt: '#A1BBD0',
      groundDark: '#7C99B2',
      groundLight: '#D6E7F4',
      platformTop: '#DDECF7',
      platformEdge: '#8CA8C2',
      platformShadow: 'rgba(18, 34, 54, 0.48)',
      accentA: '#E0F2FE',
      accentB: '#BAE6FD',
      accentGlow: '#FFFFFF',
      fgDetail: '#53708D',
    },
  },
};

export function getDefaultArenaForDifficulty(difficulty: string): BattleArenaId {
  switch (difficulty) {
    case 'easy':
      return 'grassland';
    case 'normal':
      return 'forest';
    case 'hard':
      return 'subway';
    case 'master':
      return 'league';
    default:
      return 'grassland';
  }
}
