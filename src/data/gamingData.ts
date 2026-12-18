import {
  CustomHudLayout,
  DeviceOptimizationProfile,
  GameLibraryItem,
  GamingGuide,
  WallpaperItem,
} from '../types/gaming';

export const GAMING_GUIDES: GamingGuide[] = [
  {
    id: 'guide-one-tap-m1887',
    category: 'headshot',
    title: 'One-Tap Headshot Masterclass: M1887 & Desert Eagle',
    summary:
      'Calibrate chest-level crosshair placement, J-curve drag velocity, and fire button pixel zones for consistent red-number headshots.',
    readMinutes: 4,
    difficulty: 'Pro',
    gameTag: 'Free Fire MAX',
    steps: [
      {
        heading: 'Pre-Aim & White Crosshair Height',
        detail:
          'Before pressing Fire, hold the white reticle slightly off the enemy torso at chest-to-shoulder height. Aiming directly at the head triggers body-lock overshoot.',
        metric: 'Aim Zone: Chest Level',
      },
      {
        heading: 'Rotation vs Straight Drag Angle',
        detail:
          'When the enemy strafes left or right, swipe in a crisp C/J curve toward their movement direction. For static targets, pull straight upward sharply.',
        metric: 'Swipe Speed: 140ms Flick',
      },
      {
        heading: 'Fire Button Pixel Placement',
        detail:
          'Place the right Fire button between 40%–45% size near the lower-right thumb arc so you have at least 1.8 cm of upward swipe room above it.',
        metric: 'Fire Button: 42% – 45%',
      },
      {
        heading: 'Instant Weapon Switch Reset',
        detail:
          'Press Quick Weapon Switch or Sprint immediately after the 2nd bullet leaves the barrel to reset bloom and keep movement unpredictable.',
        metric: 'Cooldown: < 0.25s',
      },
    ],
    proTip:
      'Practice 10 minutes in Training Grounds with Gloo Wall + Desert Eagle bots before Clash Squad ranked matches.',
  },
  {
    id: 'guide-dpi-safe',
    category: 'dpi',
    title: 'Safe Android DPI Adjustment Guide (Zero Bootloop Risk)',
    summary:
      'Step-by-step Developer Options Smallest Width setup for faster swipe response on 4GB, 6GB, and 8GB+ Android phones.',
    readMinutes: 3,
    difficulty: 'Beginner',
    gameTag: 'Android Tuning',
    steps: [
      {
        heading: 'Enable Developer Options Safely',
        detail:
          'Open Settings > About Phone > Software Information and tap Build Number 7 times. Write down your stock Smallest Width (dp) first.',
        metric: 'Stock DPI: ~360–411 dp',
      },
      {
        heading: 'Choose Safe Gaming DPI Range',
        detail:
          '4GB RAM devices perform best at 460–520 dp; 6GB–8GB 90Hz+ phones handle 540–600 dp cleanly without shrinking system UI dialogs.',
        metric: 'Safe Ceiling: 620 dp',
      },
      {
        heading: 'Match Pointer Speed & Touch Delay',
        detail:
          'Set System Pointer Speed to 75–85% and set Touch & Hold Delay to Short so strafe taps and Gloo Wall deploys register immediately.',
        metric: 'Pointer Speed: 80%',
      },
      {
        heading: 'Avoid Extreme Values Over 800 dp',
        detail:
          'Values above 780–900 dp can break Android SystemUI scaling on MIUI/RealmeUI/OneUI. Always reset to stock dp after long sessions if needed.',
        metric: 'Danger Limit: > 750 dp',
      },
    ],
    proTip:
      'Higher DPI does NOT increase damage—combine a moderate +120 dp boost with proper General sensitivity (175–192 on 200 scale).',
  },
  {
    id: 'guide-ffmax-skills',
    category: 'freefire',
    title: 'Free Fire MAX OB Meta: Best CS & BR Skill Combos',
    summary:
      'Optimal active + 3 passive character builds for Rusher, IGL Support, and Lone Wolf Sniper roles in Ranked.',
    readMinutes: 5,
    difficulty: 'Competitive',
    gameTag: 'Free Fire / MAX',
    steps: [
      {
        heading: 'Aggressive CS Ranked Rusher',
        detail:
          'Tatsuya (Active dash) + Jota (HP on knock/hit) + Kelly (Sprint speed) + Hayato (Armor penetration when low HP). Dominates close-range shotgun pushes.',
        metric: 'Role: Entry Fragger',
      },
      {
        heading: 'Balanced BR Squad Support',
        detail:
          'Dimitri or K (Active heal/EP sustain) + Thiva (Fast revive) + Nairi (Reinforced Gloo Walls) + Luqueta (Extra Max Shield HP on kills).',
        metric: 'Role: IGL / Anchor',
      },
      {
        heading: 'Double-AWM / Marksman Loadout',
        detail:
          'Iris (Shoot through Gloo Walls) + Moco (Hit target tagging) + Rafael (Silenced fast bleedout) + Laura (Scoped accuracy boost).',
        metric: 'Role: Sniper Overwatch',
      },
      {
        heading: 'Pet & Loadout Synergy',
        detail:
          'Pair Falco for BR drop priority, Mr. Waggor for early Gloo economy, and Rockie to cut active skill cooldown by 15%.',
        metric: 'Cooldown: -15%',
      },
    ],
    proTip:
      'Always turn on Free Fire MAX Visual & Sound Effects selectively—use Classic Gloo markers in CS Ranked for clearer sightlines.',
  },
  {
    id: 'guide-fast-gloo-fps',
    category: 'fps',
    title: 'Sit-Up Gloo Wall & Zero Frame-Drop Arena Guide',
    summary:
      'Master crouch-deploy Gloo Wall timing right after a one-tap shot while keeping 60/90 FPS stable during final zones.',
    readMinutes: 4,
    difficulty: 'Pro',
    gameTag: 'Free Fire MAX',
    steps: [
      {
        heading: 'Drag -> Gloo Select -> Crouch -> Deploy',
        detail:
          'Assign Gloo Wall to Left Index or Left Thumb upper arc. Pull fire upward, tap Gloo + Crouch nearly simultaneously, then slam Left Fire.',
        metric: 'Combo Time: < 0.35s',
      },
      {
        heading: 'Smart Throw Setting',
        detail:
          'For 2-finger players, Smart Throw saves 1 tap; 3-finger & 4-finger claw players get tighter defensive angles with manual Left Fire.',
        metric: 'Mode: Manual Claw',
      },
      {
        heading: 'Thermal & Memory Prep',
        detail:
          'Close heavy social apps, drop screen brightness to 70%, disable battery saver throttling, and avoid charging mid-ranked match.',
        metric: 'Temp Target: < 41°C',
      },
    ],
    proTip:
      'In Free Fire MAX settings, keep Gunfire Audio & Lobby Animation off on 4GB RAM devices to eliminate end-zone micro-stutters.',
  },
  {
    id: 'guide-movement-strafe',
    category: 'freefire',
    title: 'Pro Movement: Jump Shots, Peek Angles & Zone Rotations',
    summary:
      'Outplay full squads using right-hand peek advantage, sprint-cancel recoil control, and safe Bermuda/Purgatory rotations.',
    readMinutes: 4,
    difficulty: 'Competitive',
    gameTag: 'Free Fire',
    steps: [
      {
        heading: 'Right-Shoulder Peek Advantage',
        detail:
          'Free Fire’s third-person camera sits slightly right of center. Always swing clockwise around cover so your barrel clears first.',
        metric: 'Exposure: -35%',
      },
      {
        heading: 'Quick Switch Sprint Cancel',
        detail:
          'Tap Quick Switch + Sprint after 3 SMG bursts to skip weapon recovery frames and reposition behind hard cover.',
        metric: 'Burst: 3–5 Rounds',
      },
      {
        heading: 'Final Zone High-Ground Priority',
        detail:
          'Rotate 45 seconds early before Circle 4 closes using launchpads or vehicles along edge ridge lines rather than open fields.',
        metric: 'Rotate Window: 45s',
      },
    ],
    proTip:
      'Enable Quick Weapon Switch in Controls HUD—it cuts shotgun-to-SMG swap latency noticeably.',
  },
];

export const DEVICE_OPTIMIZATION_PROFILES: DeviceOptimizationProfile[] = [
  {
    id: 'dev-budget-2-3gb',
    tierLabel: 'Entry 2GB – 3GB RAM',
    ramRange: '2GB – 3GB RAM',
    chipsets: 'Helio G35 / G37, Snapdragon 460 / 662, Unisoc T606',
    examples: 'Redmi 9A/10A, Galaxy A04, Realme C30/C33',
    ffGraphics: 'Smooth',
    ffFps: 'Normal (30)',
    shadow: 'Off',
    highResTexture: 'Normal',
    filterMode: 'Classic',
    recommendedDpi: 440,
    androidSteps: [
      'Set Free Fire Graphics to Smooth & FPS to Normal (or High only in Clash Squad).',
      'Delete unused cosmetic expansion packs inside Download Center (keep under 800 MB).',
      'Enable "Force 4x MSAA = OFF" and limit Background Processes to at most 2 in Developer Options.',
      'Clear RAM & disable Adaptive Battery before launching ranked matches.',
    ],
  },
  {
    id: 'dev-mid-4-6gb',
    tierLabel: 'Mid-Range 4GB – 6GB RAM',
    ramRange: '4GB – 6GB RAM',
    chipsets: 'Snapdragon 680 / 695, Helio G88 / G99, Dimensity 6100+',
    examples: 'Redmi Note 11/12/13, POCO M6, Realme Narzo, Galaxy A15',
    ffGraphics: 'Standard',
    ffFps: 'High (60)',
    shadow: 'Off',
    highResTexture: 'Normal',
    filterMode: 'Bright',
    recommendedDpi: 510,
    androidSteps: [
      'Run Standard Graphics + High FPS (60 FPS) for rock-solid headshot consistency.',
      'Turn Shadows OFF in BR Ranked to maximize visibility inside smoke and foliage.',
      'Set Smallest Width DPI between 480–520 dp and Game Turbo Touch Sensitivity to High.',
      'Keep at least 20% internal UFS storage free so asset streaming never hitches.',
    ],
  },
  {
    id: 'dev-upper-8gb',
    tierLabel: 'Esports 8GB RAM (90Hz/120Hz)',
    ramRange: '8GB RAM',
    chipsets: 'Snapdragon 7+ Gen 2 / 778G, Dimensity 8050 / 8200',
    examples: 'iQOO Z7 Pro, POCO X5/X6 Pro, OnePlus Nord CE 4, Galaxy A54',
    ffGraphics: 'Ultra',
    ffFps: 'High (60)',
    shadow: 'Off',
    highResTexture: 'High',
    filterMode: 'Vivid',
    recommendedDpi: 560,
    androidSteps: [
      'Lock System Display Refresh Rate to 90Hz or 120Hz (never Auto-switch during gameplay).',
      'Use Ultra Graphics + High FPS with Filter set to Vivid for sharp enemy silhouette contrast.',
      'Enable Performance Mode in Game Space and keep DPI at 540–580 dp.',
      'Disable Virtual RAM Extension if storage is busy—native 8GB LPDDR4X/5 is faster.',
    ],
  },
  {
    id: 'dev-flagship-12gb',
    tierLabel: 'Flagship 12GB+ RAM (120Hz/144Hz)',
    ramRange: '12GB – 16GB RAM',
    chipsets: 'Snapdragon 8 Gen 2 / Gen 3 / 8s Gen 3, Dimensity 9200 / 9300',
    examples: 'ROG Phone 8, iQOO Neo 9 Pro / 12, OnePlus 12R, Galaxy S24 Ultra',
    ffGraphics: 'Max',
    ffFps: '90 / 120 FPS',
    shadow: 'On',
    highResTexture: 'High',
    filterMode: 'Vivid',
    recommendedDpi: 580,
    androidSteps: [
      'Use Free Fire MAX Max Graphics + High/Max FPS + High Res Textures for tournament visual clarity.',
      'Activate Bypass Charging (if supported by your gaming phone) to keep battery temps flat.',
      'Tune Touch Sampling to max (240Hz–360Hz+) with edge mistouch prevention enabled.',
      'Use a 4-Finger Claw HUD to unlock crouch-gloo, jump-shot, and instant quick-switch combos.',
    ],
  },
];

export const DEFAULT_HUD_PRESETS: CustomHudLayout[] = [
  {
    id: 'hud-2-finger-thumb',
    name: '2-Finger Precision Thumb',
    fingers: '2-finger',
    description: 'Clean beginner-to-heroic layout with wide drag space above Right Fire.',
    updatedAt: 1734500000000,
    buttons: [
      { id: 'joystick', label: 'Move', x: 14, y: 74, size: 95, opacity: 75, finger: 'left-thumb', color: 'white' },
      { id: 'sprint', label: 'Sprint', x: 14, y: 48, size: 65, opacity: 80, finger: 'left-thumb', color: 'blue' },
      { id: 'gloo', label: 'Gloo', x: 26, y: 72, size: 78, opacity: 90, finger: 'left-thumb', color: 'neon' },
      { id: 'bag', label: 'Bag', x: 8, y: 60, size: 58, opacity: 70, finger: 'left-thumb', color: 'white' },
      { id: 'medkit', label: 'Heal', x: 20, y: 86, size: 64, opacity: 80, finger: 'left-thumb', color: 'neon' },
      { id: 'fire', label: 'Fire', x: 84, y: 72, size: 46, opacity: 95, finger: 'right-thumb', color: 'neon' },
      { id: 'scope', label: 'Scope', x: 88, y: 46, size: 70, opacity: 85, finger: 'right-thumb', color: 'blue' },
      { id: 'jump', label: 'Jump', x: 91, y: 62, size: 72, opacity: 85, finger: 'right-thumb', color: 'white' },
      { id: 'crouch', label: 'Crouch', x: 76, y: 85, size: 70, opacity: 85, finger: 'right-thumb', color: 'blue' },
      { id: 'prone', label: 'Prone', x: 66, y: 88, size: 56, opacity: 75, finger: 'right-thumb', color: 'white' },
    ],
  },
  {
    id: 'hud-3-finger-claw',
    name: '3-Finger Fast Gloo Claw',
    fingers: '3-finger',
    description: 'Left index handles Left Fire & Quick Switch for ultra-fast sit-up Gloo Walls.',
    updatedAt: 1734500001000,
    buttons: [
      { id: 'joystick', label: 'Move', x: 15, y: 76, size: 90, opacity: 70, finger: 'left-thumb', color: 'white' },
      { id: 'left-fire', label: 'L-Fire', x: 14, y: 20, size: 86, opacity: 92, finger: 'left-index', color: 'neon' },
      { id: 'qswitch', label: 'Switch', x: 26, y: 18, size: 78, opacity: 90, finger: 'left-index', color: 'blue' },
      { id: 'gloo', label: 'Gloo', x: 24, y: 66, size: 84, opacity: 92, finger: 'left-thumb', color: 'neon' },
      { id: 'medkit', label: 'Heal', x: 25, y: 84, size: 65, opacity: 80, finger: 'left-thumb', color: 'white' },
      { id: 'fire', label: 'Fire', x: 84, y: 71, size: 44, opacity: 95, finger: 'right-thumb', color: 'neon' },
      { id: 'scope', label: 'Scope', x: 88, y: 45, size: 72, opacity: 85, finger: 'right-thumb', color: 'blue' },
      { id: 'jump', label: 'Jump', x: 92, y: 61, size: 72, opacity: 85, finger: 'right-thumb', color: 'white' },
      { id: 'crouch', label: 'Crouch', x: 74, y: 84, size: 74, opacity: 90, finger: 'right-thumb', color: 'blue' },
      { id: 'skill', label: 'Skill', x: 64, y: 76, size: 68, opacity: 85, finger: 'right-thumb', color: 'amber' },
    ],
  },
  {
    id: 'hud-4-finger-pro',
    name: '4-Finger Pro Tournament Claw',
    fingers: '4-finger',
    description: 'Zero thumb conflict: jump, crouch, scope, and Left Fire mapped to top index zones.',
    updatedAt: 1734500002000,
    buttons: [
      { id: 'joystick', label: 'Move', x: 14, y: 76, size: 88, opacity: 65, finger: 'left-thumb', color: 'white' },
      { id: 'left-fire', label: 'L-Fire', x: 13, y: 21, size: 88, opacity: 95, finger: 'left-index', color: 'neon' },
      { id: 'qswitch', label: 'Switch', x: 25, y: 18, size: 76, opacity: 90, finger: 'left-index', color: 'blue' },
      { id: 'gloo', label: 'Gloo', x: 26, y: 67, size: 84, opacity: 92, finger: 'left-thumb', color: 'neon' },
      { id: 'jump', label: 'Jump', x: 86, y: 19, size: 76, opacity: 90, finger: 'right-index', color: 'blue' },
      { id: 'scope', label: 'Scope', x: 74, y: 22, size: 74, opacity: 90, finger: 'right-index', color: 'blue' },
      { id: 'reload', label: 'Reload', x: 85, y: 36, size: 64, opacity: 85, finger: 'right-index', color: 'white' },
      { id: 'fire', label: 'Fire', x: 84, y: 73, size: 42, opacity: 95, finger: 'right-thumb', color: 'neon' },
      { id: 'crouch', label: 'Crouch', x: 73, y: 83, size: 76, opacity: 92, finger: 'right-thumb', color: 'neon' },
      { id: 'skill', label: 'Skill', x: 64, y: 71, size: 68, opacity: 85, finger: 'right-thumb', color: 'amber' },
    ],
  },
];

export const GAME_LIBRARY: GameLibraryItem[] = [
  {
    id: 'game-freefire-max',
    title: 'Free Fire MAX',
    developer: 'Garena International',
    genre: 'Battle Royale · Tactical Shooter',
    minRam: '3 GB RAM',
    downloadSize: '650 MB',
    maxFps: '90 FPS',
    featured: true,
    accentFrom: '#00FF87',
    accentTo: '#00C2FF',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.dts.freefiremax',
    officialSiteUrl: 'https://ff.garena.com/',
    summary: 'HD textures, Firelink cross-play, Craftland custom maps, and enhanced audio-visual combat effects.',
  },
  {
    id: 'game-freefire',
    title: 'Free Fire',
    developer: 'Garena International',
    genre: 'Battle Royale · Fast 10-Min Matches',
    minRam: '2 GB RAM',
    downloadSize: '430 MB',
    maxFps: '60 FPS',
    featured: true,
    accentFrom: '#10B981',
    accentTo: '#0EA5E9',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.dts.freefireth',
    officialSiteUrl: 'https://ff.garena.com/',
    summary: 'Lightweight 50-player survival battle royale optimized for crisp 60 FPS across budget and flagship Android phones.',
  },
  {
    id: 'game-bgmi',
    title: 'Battlegrounds Mobile India (BGMI)',
    developer: 'KRAFTON, Inc.',
    genre: 'Battle Royale · Realistic Ballistics',
    minRam: '4 GB RAM',
    downloadSize: '1.1 GB',
    maxFps: '120 FPS',
    featured: true,
    accentFrom: '#00C2FF',
    accentTo: '#2563EB',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.pubg.imobile',
    officialSiteUrl: 'https://www.battlegroundsmobileindia.com/',
    summary: 'Squad tactical combat across Erangel, Miramar, and Livik with full gyroscope & 120 FPS extreme+ support.',
  },
  {
    id: 'game-pubg-mobile',
    title: 'PUBG MOBILE',
    developer: 'Level Infinite / KRAFTON',
    genre: 'Battle Royale · Global Esports',
    minRam: '4 GB RAM',
    downloadSize: '1.2 GB',
    maxFps: '120 FPS',
    accentFrom: '#38BDF8',
    accentTo: '#22C55E',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.tencent.ig',
    officialSiteUrl: 'https://www.pubgmobile.com/',
    summary: 'Global 100-player battlegrounds with Metro Royale, Wow mode, and seasonal esports championships.',
  },
  {
    id: 'game-codm',
    title: 'Call of Duty: Mobile',
    developer: 'Activision Publishing',
    genre: '5v5 Multiplayer · Battle Royale',
    minRam: '4 GB RAM',
    downloadSize: '2.4 GB',
    maxFps: '120 FPS',
    featured: true,
    accentFrom: '#22C55E',
    accentTo: '#0284C7',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.activision.callofduty.shooter',
    officialSiteUrl: 'https://www.callofduty.com/mobile',
    summary: 'Iconic 5v5 Ranked MP maps, Gunsmith weapon tuning, and 100-player Battle Royale at up to 120 FPS.',
  },
  {
    id: 'game-mlbb',
    title: 'Mobile Legends: Bang Bang',
    developer: 'MOONTON',
    genre: '5v5 MOBA · Ranked Esports',
    minRam: '3 GB RAM',
    downloadSize: '180 MB base',
    maxFps: '120 FPS',
    accentFrom: '#00C2FF',
    accentTo: '#00FF87',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.mobile.legends',
    officialSiteUrl: 'https://m.mobilelegends.com/',
    summary: 'Fast-paced 5v5 lane combat with 10-second matchmaking and global M-Series championship circuits.',
  },
  {
    id: 'game-blood-strike',
    title: 'Blood Strike',
    developer: 'NetEase Games',
    genre: 'Fast FPS · Battle Royale',
    minRam: '2 GB RAM',
    downloadSize: '780 MB',
    maxFps: '120 FPS',
    accentFrom: '#00FF87',
    accentTo: '#3B82F6',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.netease.newspike',
    officialSiteUrl: 'https://www.blood-strike.com/',
    summary: 'Ultra-lightweight 120 FPS roguelike FPS engineered specifically for smooth frame pacing on 2GB+ devices.',
  },
  {
    id: 'game-brawl-stars',
    title: 'Brawl Stars',
    developer: 'Supercell',
    genre: '3v3 Arena · Competitive',
    minRam: '2 GB RAM',
    downloadSize: '490 MB',
    maxFps: '120 FPS',
    accentFrom: '#10B981',
    accentTo: '#2563EB',
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.supercell.brawlstars',
    officialSiteUrl: 'https://supercell.com/en/games/brawlstars/',
    summary: 'Rapid 3-minute multiplayer arena brawls, ranked ladder seasons, and Supercell Championship qualifiers.',
  },
];

export const OFFICIAL_TOURNAMENT_PORTALS = [
  {
    id: 'portal-ffws',
    name: 'Free Fire World Series (FFWS) & Official Esports',
    game: 'Free Fire / Free Fire MAX',
    desc: 'Official FFWS schedules, regional Clash Squad & Battle Royale circuits, and rulesets.',
    url: 'https://www.youtube.com/@FreeFireEsportsGlobal',
  },
  {
    id: 'portal-esports-ff',
    name: 'Garena Free Fire News & Patch Hub',
    game: 'Free Fire',
    desc: 'Official developer patch notes, OB updates, character balancing, and regional event drops.',
    url: 'https://ff.garena.com/en/news/',
  },
  {
    id: 'portal-battlefy',
    name: 'Battlefy Open Community Tournaments',
    game: 'Free Fire / CODM / MLBB',
    desc: 'Verified community bracket signups, squad registration, and live bracket hosting.',
    url: 'https://battlefy.com/browse',
  },
  {
    id: 'portal-ewc',
    name: 'Esports World Cup Official Portal',
    game: 'Multi-Title Esports',
    desc: 'Official global championship schedules, club standings, and live broadcast links.',
    url: 'https://www.esportsworldcup.com/en',
  },
];

export const GAMING_WALLPAPERS: WallpaperItem[] = [
  {
    id: 'wp-cyber-striker',
    title: 'Neon Phantom Sniper',
    category: 'Cyber Tactical',
    resolution: '1080 × 1920',
    imageUrl: '/assets/gaming/wallpaper-cyber-striker.jpg',
    fileName: 'ALFA-Neon-Phantom-Sniper.jpg',
  },
  {
    id: 'wp-apex-dragon',
    title: 'Emerald Cyber Dragon Blade',
    category: 'AMOLED',
    resolution: '1080 × 1920',
    imageUrl: '/assets/gaming/wallpaper-apex-dragon.jpg',
    fileName: 'ALFA-Emerald-Dragon-Blade.jpg',
  },
  {
    id: 'wp-stealth-arena',
    title: 'Obsidian HUD Visor Helmet',
    category: 'AMOLED',
    resolution: '1080 × 1920',
    imageUrl: '/assets/gaming/wallpaper-stealth-arena.jpg',
    fileName: 'ALFA-Obsidian-HUD-Helmet.jpg',
  },
  {
    id: 'wp-arena-overwatch',
    title: 'Cyber Skyline Arena Overwatch',
    category: 'Esports',
    resolution: '1920 × 1080',
    imageUrl: '/assets/gaming/hero-arena.jpg',
    fileName: 'ALFA-Skyline-Arena-Overwatch.jpg',
  },
  {
    id: 'wp-alfa-emblem',
    title: 'ALFA Gaming Wolf Crest',
    category: 'Free Fire',
    resolution: '1080 × 1080',
    imageUrl: '/assets/gaming/alfa-logo.jpg',
    fileName: 'ALFA-Gaming-Crest.jpg',
  },
];
