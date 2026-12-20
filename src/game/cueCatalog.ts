import { CueDesign, CueEffectiveStats, CueTier } from '../types/pool';

const TIER_PREFIXES: Record<CueTier, string[]> = {
  classic: ['Beginner', 'Cedar', 'Maple', 'Classic', 'Club', 'Harbor', 'Bronze', 'Amber', 'Oak', 'Alpine', 'Metro', 'Vintage'],
  pro: ['Tour', 'Striker', 'Carbon', 'Cobalt', 'Falcon', 'Tempest', 'Velocity', 'Precision', 'Apex', 'Pulse', 'Horizon', 'Viper'],
  rare: ['Sapphire', 'Emerald', 'Crimson', 'Silverback', 'Frostbite', 'Mirage', 'Zenith', 'Eclipse', 'Volt', 'Tempest X', 'Aurora', 'Glacier'],
  epic: ['Royal', 'Imperial', 'Phantom', 'Titan', 'Nebula', 'Inferno', 'Valkyrie', 'Chronos', 'Spectre', 'Monarch', 'Obsidian', 'Dragonfire'],
  legendary: ['Sovereign', 'Solaris', 'Celestial', 'Archon', 'Infinity', 'Phoenix', 'Hyperion', 'Aether', 'Astral', 'Supreme', 'Omega', 'Reign'],
  mythic: ['Dragonlord', 'Inferno', 'Emperor', 'Eclipse', 'Astral', 'Immortal', 'Cosmic', 'Divine', 'Eternal', 'Sovereign'],
};

const SUFFIXES = [
  'Cue',
  'Strike',
  'Edge',
  'Blade',
  'Crown',
  'Nova',
  'Force',
  'Master',
  'Legend',
];

const PALETTES: {
  shaft: string;
  shaftShade: string;
  collar: string;
  buttA: string;
  buttB: string;
  inlay: string;
  tip: string;
  glow: string | null;
}[] = [
  { shaft: '#F5DEB3', shaftShade: '#B98A48', collar: '#10B981', buttA: '#4A2511', buttB: '#1C0D06', inlay: '#D4A843', tip: '#38BDF8', glow: null },
  { shaft: '#F4E4C1', shaftShade: '#C19A6B', collar: '#3B82F6', buttA: '#1E293B', buttB: '#090D16', inlay: '#60A5FA', tip: '#38BDF8', glow: null },
  { shaft: '#F7E7CE', shaftShade: '#BA945F', collar: '#EF4444', buttA: '#5C1111', buttB: '#1C0404', inlay: '#FBBF24', tip: '#F87171', glow: null },
  { shaft: '#E2E8F0', shaftShade: '#94A3B8', collar: '#06B6D4', buttA: '#0F172A', buttB: '#020617', inlay: '#22D3EE', tip: '#67E8F9', glow: '#22D3EE' },
  { shaft: '#FEF3C7', shaftShade: '#D97706', collar: '#F59E0B', buttA: '#451A03', buttB: '#180902', inlay: '#FDE047', tip: '#38BDF8', glow: '#F59E0B' },
  { shaft: '#ECFDF5', shaftShade: '#6EE7B7', collar: '#22C55E', buttA: '#064E3B', buttB: '#022C22', inlay: '#A7F3D0', tip: '#34D399', glow: '#22C55E' },
  { shaft: '#F3E8FF', shaftShade: '#A855F7', collar: '#C084FC', buttA: '#3B0764', buttB: '#18022B', inlay: '#F0ABFC', tip: '#E879F9', glow: '#C084FC' },
  { shaft: '#FFE4E6', shaftShade: '#F43F5E', collar: '#FB7185', buttA: '#4C0519', buttB: '#1F020B', inlay: '#FDE047', tip: '#FDA4AF', glow: '#FB7185' },
  { shaft: '#E0F2FE', shaftShade: '#38BDF8', collar: '#FBBF24', buttA: '#172554', buttB: '#0B1120', inlay: '#FDE68A', tip: '#38BDF8', glow: '#38BDF8' },
  { shaft: '#D1D5DB', shaftShade: '#6B7280', collar: '#FACC15', buttA: '#111827', buttB: '#030712', inlay: '#FACC15', tip: '#38BDF8', glow: '#FACC15' },
  { shaft: '#FDE68A', shaftShade: '#B45309', collar: '#22D3EE', buttA: '#2E1065', buttB: '#0F0524', inlay: '#22D3EE', tip: '#F472B6', glow: '#F472B6' },
  { shaft: '#FFFFFF', shaftShade: '#CBD5E1', collar: '#F59E0B', buttA: '#312E81', buttB: '#09090B', inlay: '#38BDF8', tip: '#FBBF24', glow: '#A78BFA' },
];

function buildCueCatalog(): CueDesign[] {
  const cues: CueDesign[] = [];
  const tiers: CueTier[] = ['classic', 'pro', 'rare', 'epic', 'legendary'];

  // Handcrafted starter cue #1 (always owned)
  cues.push({
    id: 'cue-001',
    index: 1,
    name: 'King Starter Maple',
    tier: 'classic',
    baseForce: 3,
    baseAim: 3,
    baseSpin: 3,
    baseTime: 3,
    priceCoins: 0,
    priceCash: 0,
    maxLevel: 5,
    shaftColor: '#F5DEB3',
    shaftShade: '#B38644',
    collarColor: '#10B981',
    buttPrimary: '#4A2511',
    buttSecondary: '#120804',
    inlayColor: '#D4A843',
    tipColor: '#38BDF8',
    glowColor: null,
  });

  // Handcrafted flagship signature cue #2 (featured like Royal Reign in screenshot!)
  cues.push({
    id: 'cue-royal-reign',
    index: 2,
    name: 'Royal Reign Mythic',
    tier: 'legendary',
    baseForce: 9,
    baseAim: 9,
    baseSpin: 9,
    baseTime: 8,
    priceCoins: 0,
    priceCash: 45,
    maxLevel: 10,
    shaftColor: '#FDF4FF',
    shaftShade: '#D8B4FE',
    collarColor: '#FACC15',
    buttPrimary: '#581C87',
    buttSecondary: '#1E1B4B',
    inlayColor: '#F472B6',
    tipColor: '#FDE047',
    glowColor: '#E879F9',
  });

  // Generate up to 108 unique unlockable cues (total = 108)
  for (let i = 3; i <= 108; i++) {
    const tierIdx = Math.min(4, Math.floor(((i - 3) / 106) * 5));
    const tier = tiers[tierIdx];
    const prefixes = TIER_PREFIXES[tier];
    const prefix = prefixes[(i - 3) % prefixes.length];
    const suffix = SUFFIXES[Math.floor((i - 3) / prefixes.length) % SUFFIXES.length];
    const pal = PALETTES[(i * 7 + tierIdx * 3) % PALETTES.length];
    const seriesNum = Math.floor((i - 3) / 24) + 1;
    const displayName =
      seriesNum > 1 ? `${prefix} ${suffix} ${['II', 'III', 'IV', 'V'][seriesNum - 2] || seriesNum}` : `${prefix} ${suffix}`;

    const baseStatMin = tierIdx === 0 ? 2 : tierIdx === 1 ? 4 : tierIdx === 2 ? 5 : tierIdx === 3 ? 7 : 8;
    const baseForce = Math.min(10, baseStatMin + ((i * 3) % 3));
    const baseAim = Math.min(10, baseStatMin + ((i * 5) % 3));
    const baseSpin = Math.min(10, baseStatMin + ((i * 7) % 3));
    const baseTime = Math.min(10, baseStatMin + ((i * 2) % 3));

    const priceCoins =
      tier === 'classic'
        ? 1200 + (i % 10) * 450
        : tier === 'pro'
        ? 6500 + (i % 10) * 1800
        : tier === 'rare'
        ? 25000 + (i % 10) * 6500
        : tier === 'epic'
        ? 90000 + (i % 8) * 18000
        : 240000 + (i % 6) * 45000;

    const priceCash = tier === 'legendary' && i % 3 === 0 ? 25 + (i % 5) * 8 : 0;

    cues.push({
      id: `cue-${String(i).padStart(3, '0')}`,
      index: i,
      name: displayName,
      tier,
      baseForce,
      baseAim,
      baseSpin,
      baseTime,
      priceCoins: priceCash > 0 ? 0 : priceCoins,
      priceCash,
      maxLevel: tier === 'classic' ? 5 : tier === 'pro' ? 6 : tier === 'rare' ? 8 : 10,
      shaftColor: pal.shaft,
      shaftShade: pal.shaftShade,
      collarColor: pal.collar,
      buttPrimary: pal.buttA,
      buttSecondary: pal.buttB,
      inlayColor: pal.inlay,
      tipColor: pal.tip,
      glowColor: tierIdx >= 2 ? pal.glow : null,
    });
  }

  // Handcrafted Dragon, Legendary & Mythic Collection (10 flagship animated cues, total catalog = 118)
  const dragonAndMythicCues: CueDesign[] = [
    {
      id: 'cue-dragon-fire',
      index: 109,
      name: 'Dragon Fire Cue',
      tier: 'legendary',
      baseForce: 9,
      baseAim: 9,
      baseSpin: 9,
      baseTime: 8,
      priceCoins: 350_000,
      priceCash: 0,
      maxLevel: 10,
      shaftColor: '#FFF7ED',
      shaftShade: '#FB923C',
      collarColor: '#EF4444',
      buttPrimary: '#7C2D12',
      buttSecondary: '#1C0504',
      inlayColor: '#FDE047',
      tipColor: '#F97316',
      glowColor: '#F97316',
      effectStyle: 'fire',
      description: 'Blazing dragon-scale wrap with ember trails & fireburst shots.',
    },
    {
      id: 'cue-ice-dragon',
      index: 110,
      name: 'Ice Dragon Cue',
      tier: 'legendary',
      baseForce: 9,
      baseAim: 10,
      baseSpin: 8,
      baseTime: 9,
      priceCoins: 360_000,
      priceCash: 0,
      maxLevel: 10,
      shaftColor: '#ECFEFF',
      shaftShade: '#67E8F9',
      collarColor: '#0EA5E9',
      buttPrimary: '#0C4A6E',
      buttSecondary: '#082F49',
      inlayColor: '#E0F2FE',
      tipColor: '#22D3EE',
      glowColor: '#38BDF8',
      effectStyle: 'diamond',
      description: 'Frozen dragon fang shaft with crystalline frost sparks.',
    },
    {
      id: 'cue-golden-dragon',
      index: 111,
      name: 'Golden Dragon Cue',
      tier: 'mythic',
      baseForce: 10,
      baseAim: 9,
      baseSpin: 9,
      baseTime: 9,
      priceCoins: 0,
      priceCash: 55,
      maxLevel: 10,
      shaftColor: '#FFFBEB',
      shaftShade: '#F59E0B',
      collarColor: '#FEF08A',
      buttPrimary: '#78350F',
      buttSecondary: '#1C0F02',
      inlayColor: '#FDE047',
      tipColor: '#FACC15',
      glowColor: '#FACC15',
      effectStyle: 'golden',
      description: 'Imperial sculpted gold dragon inlay with molten aura.',
    },
    {
      id: 'cue-shadow-dragon',
      index: 112,
      name: 'Shadow Dragon Cue',
      tier: 'legendary',
      baseForce: 9,
      baseAim: 9,
      baseSpin: 10,
      baseTime: 8,
      priceCoins: 380_000,
      priceCash: 0,
      maxLevel: 10,
      shaftColor: '#E9D5FF',
      shaftShade: '#6B21A8',
      collarColor: '#A855F7',
      buttPrimary: '#2E1065',
      buttSecondary: '#030014',
      inlayColor: '#E879F9',
      tipColor: '#C084FC',
      glowColor: '#A855F7',
      effectStyle: 'neon',
      description: 'Obsidian void wrap radiating phantom violet energy.',
    },
    {
      id: 'cue-thunder-dragon',
      index: 113,
      name: 'Thunder Dragon Cue',
      tier: 'legendary',
      baseForce: 10,
      baseAim: 9,
      baseSpin: 9,
      baseTime: 8,
      priceCoins: 390_000,
      priceCash: 0,
      maxLevel: 10,
      shaftColor: '#E0F2FE',
      shaftShade: '#38BDF8',
      collarColor: '#6366F1',
      buttPrimary: '#1E1B4B',
      buttSecondary: '#090D16',
      inlayColor: '#7DD3FC',
      tipColor: '#38BDF8',
      glowColor: '#60A5FA',
      effectStyle: 'lightning',
      description: 'Storm-charged core unleashing lightning arcs on impact.',
    },
    {
      id: 'cue-phoenix-legendary',
      index: 114,
      name: 'Phoenix Legendary Cue',
      tier: 'legendary',
      baseForce: 9,
      baseAim: 9,
      baseSpin: 9,
      baseTime: 10,
      priceCoins: 420_000,
      priceCash: 0,
      maxLevel: 10,
      shaftColor: '#FEF2F2',
      shaftShade: '#FCA5A5',
      collarColor: '#F59E0B',
      buttPrimary: '#991B1B',
      buttSecondary: '#3B0712',
      inlayColor: '#FDE047',
      tipColor: '#FB923C',
      glowColor: '#F43F5E',
      effectStyle: 'fire',
      description: 'Solar feather inlays forged in immortal phoenix fire.',
    },
    {
      id: 'cue-galaxy',
      index: 115,
      name: 'Galaxy Cue',
      tier: 'mythic',
      baseForce: 10,
      baseAim: 10,
      baseSpin: 9,
      baseTime: 9,
      priceCoins: 0,
      priceCash: 60,
      maxLevel: 10,
      shaftColor: '#F5F3FF',
      shaftShade: '#818CF8',
      collarColor: '#22D3EE',
      buttPrimary: '#312E81',
      buttSecondary: '#09051F',
      inlayColor: '#F472B6',
      tipColor: '#38BDF8',
      glowColor: '#A78BFA',
      effectStyle: 'rainbow',
      description: 'Deep-space nebula lacquer shimmering across the full spectrum.',
    },
    {
      id: 'cue-diamond-royal',
      index: 116,
      name: 'Diamond Royal Cue',
      tier: 'mythic',
      baseForce: 9,
      baseAim: 10,
      baseSpin: 10,
      baseTime: 10,
      priceCoins: 0,
      priceCash: 65,
      maxLevel: 10,
      shaftColor: '#FFFFFF',
      shaftShade: '#BAE6FD',
      collarColor: '#E0F2FE',
      buttPrimary: '#0369A1',
      buttSecondary: '#0F172A',
      inlayColor: '#FFFFFF',
      tipColor: '#67E8F9',
      glowColor: '#67E8F9',
      effectStyle: 'diamond',
      description: 'Platinum sovereign grip encrusted with royal faceted diamonds.',
    },
    {
      id: 'cue-neon-cyber',
      index: 117,
      name: 'Neon Cyber Cue',
      tier: 'epic',
      baseForce: 8,
      baseAim: 9,
      baseSpin: 9,
      baseTime: 8,
      priceCoins: 165_000,
      priceCash: 0,
      maxLevel: 10,
      shaftColor: '#F0FDFA',
      shaftShade: '#2DD4BF',
      collarColor: '#F472B6',
      buttPrimary: '#111827',
      buttSecondary: '#020617',
      inlayColor: '#22D3EE',
      tipColor: '#E879F9',
      glowColor: '#22D3EE',
      effectStyle: 'neon',
      description: 'Cyberpunk pulse rails glowing in electric cyan & magenta.',
    },
    {
      id: 'cue-mythic-flame',
      index: 118,
      name: 'Mythic Flame Cue',
      tier: 'mythic',
      baseForce: 10,
      baseAim: 10,
      baseSpin: 10,
      baseTime: 10,
      priceCoins: 0,
      priceCash: 75,
      maxLevel: 10,
      shaftColor: '#FEF9C3',
      shaftShade: '#F97316',
      collarColor: '#FDE047',
      buttPrimary: '#9A3412',
      buttSecondary: '#1F0409',
      inlayColor: '#FEF08A',
      tipColor: '#EF4444',
      glowColor: '#FB923C',
      effectStyle: 'crown',
      description: 'Peak mythic sovereign rod blazing with golden crown fire.',
    },
  ];
  cues.push(...dragonAndMythicCues);

  return cues;
}

export const CUE_CATALOG: CueDesign[] = buildCueCatalog();

const CUE_MAP = new Map<string, CueDesign>(CUE_CATALOG.map((c) => [c.id, c]));

export function getCueById(id: string): CueDesign {
  return CUE_MAP.get(id) ?? CUE_CATALOG[0];
}

export function getEffectiveCueStats(cue: CueDesign, level: number): CueEffectiveStats {
  const safeLvl = Math.max(1, Math.min(cue.maxLevel, level || 1));
  const bonus = Math.floor((safeLvl - 1) * 0.55);
  const force = Math.min(10, cue.baseForce + bonus);
  const aim = Math.min(10, cue.baseAim + bonus);
  const spin = Math.min(10, cue.baseSpin + bonus);
  const time = Math.min(10, cue.baseTime + bonus);

  return {
    force,
    aim,
    spin,
    time,
    // Force multiplier directly scales real shot impulse on the table
    forceMult: 0.84 + force * 0.048, // 0.89 (lvl 1) up to 1.32 (maxed legendary)
    // Aim guide extension scales smoothly with cue Aim stat
    aimLengthMult: 0.72 + aim * 0.095,
    // Spin English multiplier scales cue follow/draw/side effect
    spinMult: 0.78 + spin * 0.055,
  };
}

export function getCueUpgradeCost(cue: CueDesign, currentLevel: number): number {
  const tierBase =
    cue.tier === 'classic'
      ? 900
      : cue.tier === 'pro'
      ? 2400
      : cue.tier === 'rare'
      ? 6200
      : cue.tier === 'epic'
      ? 14500
      : cue.tier === 'legendary'
      ? 28000
      : 42000;
  return Math.round(tierBase * Math.pow(1.42, Math.max(0, currentLevel - 1)));
}

export function computeGlobalCollectionPower(cueLevels: Record<string, number>): number {
  let score = 0;
  for (const [id, lvl] of Object.entries(cueLevels)) {
    const cue = CUE_MAP.get(id);
    if (!cue) continue;
    const tierWeight =
      cue.tier === 'classic'
        ? 1
        : cue.tier === 'pro'
        ? 2
        : cue.tier === 'rare'
        ? 4
        : cue.tier === 'epic'
        ? 7
        : cue.tier === 'legendary'
        ? 12
        : 18;
    score += tierWeight * (lvl || 1);
  }
  return score;
}

export const CUE_TIER_META: Record<
  CueTier,
  { label: string; badgeBg: string; badgeText: string; border: string }
> = {
  classic: {
    label: 'Classic',
    badgeBg: 'bg-emerald-500/20',
    badgeText: 'text-emerald-300',
    border: 'border-emerald-400/35',
  },
  pro: {
    label: 'Pro',
    badgeBg: 'bg-sky-500/20',
    badgeText: 'text-sky-300',
    border: 'border-sky-400/40',
  },
  rare: {
    label: 'Rare',
    badgeBg: 'bg-indigo-500/25',
    badgeText: 'text-indigo-200',
    border: 'border-indigo-400/50',
  },
  epic: {
    label: 'Epic',
    badgeBg: 'bg-purple-500/25',
    badgeText: 'text-purple-200',
    border: 'border-purple-400/55',
  },
  legendary: {
    label: 'Legendary',
    badgeBg: 'bg-amber-500/25',
    badgeText: 'text-amber-200',
    border: 'border-amber-400/65',
  },
  mythic: {
    label: 'Mythic',
    badgeBg: 'bg-gradient-to-r from-rose-500/40 to-amber-500/40',
    badgeText: 'text-yellow-200',
    border: 'border-rose-400/75',
  },
};
