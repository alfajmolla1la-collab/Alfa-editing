export type TableStickerId =
  | 'none'
  | 'chicken'
  | 'crown'
  | 'flame8'
  | 'clover'
  | 'dragon'
  | 'lightning'
  | 'star'
  | 'phoenix'
  | 'diamond'
  | 'trophy_cup'
  | 'skull_king';

export interface TableStickerDef {
  id: TableStickerId;
  name: string;
  subtitle: string;
  emoji: string;
  accent: string;
  priceCoins: number;
  priceCash: number;
  unlockHint: string;
}

export const TABLE_STICKERS: TableStickerDef[] = [
  {
    id: 'chicken',
    name: 'Chicken Sticker',
    subtitle: 'Signature Golden Rooster Crest',
    emoji: '🐔',
    accent: '#FACC15',
    priceCoins: 0,
    priceCash: 0,
    unlockHint: 'Starter Unlocked',
  },
  {
    id: 'none',
    name: 'Clean Tournament',
    subtitle: 'Pure unmarked cloth',
    emoji: '🧼',
    accent: '#94A3B8',
    priceCoins: 0,
    priceCash: 0,
    unlockHint: 'Starter Unlocked',
  },
  {
    id: 'crown',
    name: 'Royal Crown',
    subtitle: 'Gold high-roller emblem',
    emoji: '👑',
    accent: '#FBBF24',
    priceCoins: 250000,
    priceCash: 0,
    unlockHint: '250K Coins or Pool Pass',
  },
  {
    id: 'flame8',
    name: 'Inferno 8-Ball',
    subtitle: 'Blazing tournament seal',
    emoji: '🔥',
    accent: '#F97316',
    priceCoins: 500000,
    priceCash: 0,
    unlockHint: '500K Coins',
  },
  {
    id: 'clover',
    name: 'Lucky Clover',
    subtitle: 'Four-leaf break charm',
    emoji: '🍀',
    accent: '#22C55E',
    priceCoins: 350000,
    priceCash: 0,
    unlockHint: '350K Coins',
  },
  {
    id: 'lightning',
    name: 'Apex Bolt',
    subtitle: 'Electric speed insignia',
    emoji: '⚡',
    accent: '#38BDF8',
    priceCoins: 750000,
    priceCash: 0,
    unlockHint: '750K Coins or 5M Table',
  },
  {
    id: 'dragon',
    name: 'Imperial Dragon',
    subtitle: 'Mythic champion crest',
    emoji: '🐉',
    accent: '#A855F7',
    priceCoins: 1500000,
    priceCash: 0,
    unlockHint: '1.5M Coins or Pool Pass',
  },
  {
    id: 'star',
    name: 'Grand Master Star',
    subtitle: '10M Legend table badge',
    emoji: '⭐',
    accent: '#FDE047',
    priceCoins: 2500000,
    priceCash: 0,
    unlockHint: '2.5M Coins',
  },
  {
    id: 'diamond',
    name: 'Ice Diamond',
    subtitle: '100M crystal pro crest',
    emoji: '💎',
    accent: '#38BDF8',
    priceCoins: 3500000,
    priceCash: 0,
    unlockHint: '3.5M Coins or Pool Pass',
  },
  {
    id: 'phoenix',
    name: 'Golden Phoenix',
    subtitle: 'Mythic blazing wings',
    emoji: '🦅',
    accent: '#FB923C',
    priceCoins: 5000000,
    priceCash: 0,
    unlockHint: '5M Coins or Pool Pass',
  },
  {
    id: 'trophy_cup',
    name: 'King Trophy',
    subtitle: '200M championship cup',
    emoji: '🏆',
    accent: '#FACC15',
    priceCoins: 8000000,
    priceCash: 0,
    unlockHint: '8M Coins or Pool Pass',
  },
  {
    id: 'skull_king',
    name: 'Phantom King',
    subtitle: 'Dark crowned ace seal',
    emoji: '💀',
    accent: '#C084FC',
    priceCoins: 6000000,
    priceCash: 0,
    unlockHint: '6M Coins',
  },
];

export function getStickerById(id: string): TableStickerDef {
  return TABLE_STICKERS.find((s) => s.id === id) ?? TABLE_STICKERS[0];
}

/**
 * Draws a decorative printed cloth decal directly onto the table felt
 * at subtle opacity so balls, numbers, and aiming guides always remain crisp.
 */
export function drawStickerDecal(
  ctx: CanvasRenderingContext2D,
  stickerId: string,
  cx: number,
  cy: number,
  radius: number
) {
  if (!stickerId || stickerId === 'none') return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.24;

  // Outer subtle tournament medallion ring
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.06, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.30;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (stickerId) {
    case 'chicken': {
      // Bold stylized golden chicken / rooster emblem
      ctx.fillStyle = '#FACC15';
      // Body
      ctx.beginPath();
      ctx.ellipse(2, 14, radius * 0.48, radius * 0.36, -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Neck & head
      ctx.beginPath();
      ctx.arc(-radius * 0.2, -radius * 0.22, radius * 0.26, 0, Math.PI * 2);
      ctx.fill();
      // Tail feathers
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(radius * 0.32, 0);
      ctx.quadraticCurveTo(radius * 0.72, -radius * 0.42, radius * 0.62, -radius * 0.05);
      ctx.quadraticCurveTo(radius * 0.80, -radius * 0.12, radius * 0.56, radius * 0.20);
      ctx.quadraticCurveTo(radius * 0.66, radius * 0.26, radius * 0.36, radius * 0.28);
      ctx.closePath();
      ctx.fill();
      // Comb (red)
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-radius * 0.28, -radius * 0.48, radius * 0.11, 0, Math.PI * 2);
      ctx.arc(-radius * 0.14, -radius * 0.51, radius * 0.12, 0, Math.PI * 2);
      ctx.arc(-radius * 0.02, -radius * 0.44, radius * 0.09, 0, Math.PI * 2);
      ctx.fill();
      // Wattle
      ctx.beginPath();
      ctx.ellipse(-radius * 0.42, -radius * 0.08, radius * 0.06, radius * 0.10, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.42, -radius * 0.25);
      ctx.lineTo(-radius * 0.64, -radius * 0.18);
      ctx.lineTo(-radius * 0.42, -radius * 0.11);
      ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(-radius * 0.28, -radius * 0.25, radius * 0.05, 0, Math.PI * 2);
      ctx.fill();
      // Wing contour
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, 14, radius * 0.24, 0.15, Math.PI * 0.92);
      ctx.stroke();
      // Feet
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.08, radius * 0.44);
      ctx.lineTo(-radius * 0.10, radius * 0.66);
      ctx.moveTo(radius * 0.16, radius * 0.44);
      ctx.lineTo(radius * 0.18, radius * 0.66);
      ctx.stroke();
      break;
    }

    case 'crown': {
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.56, radius * 0.34);
      ctx.lineTo(-radius * 0.66, -radius * 0.24);
      ctx.lineTo(-radius * 0.24, radius * 0.02);
      ctx.lineTo(0, -radius * 0.46);
      ctx.lineTo(radius * 0.24, radius * 0.02);
      ctx.lineTo(radius * 0.66, -radius * 0.24);
      ctx.lineTo(radius * 0.56, radius * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-radius * 0.56, radius * 0.38, radius * 1.12, radius * 0.14);
      break;
    }

    case 'flame8': {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, radius * 0.12, radius * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.72);
      ctx.quadraticCurveTo(radius * 0.45, -radius * 0.2, radius * 0.24, radius * 0.12);
      ctx.lineTo(-radius * 0.24, radius * 0.12);
      ctx.quadraticCurveTo(-radius * 0.45, -radius * 0.2, 0, -radius * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, radius * 0.16, radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.round(radius * 0.44)}px Outfit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('8', 0, radius * 0.18);
      break;
    }

    case 'clover': {
      ctx.fillStyle = '#4ADE80';
      const d = radius * 0.28;
      for (const [ox, oy] of [
        [0, -d],
        [d, 0],
        [0, d],
        [-d, 0],
      ]) {
        ctx.beginPath();
        ctx.arc(ox, oy - 4, radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.15);
      ctx.quadraticCurveTo(radius * 0.08, radius * 0.55, radius * 0.22, radius * 0.72);
      ctx.stroke();
      break;
    }

    case 'lightning': {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(radius * 0.14, -radius * 0.68);
      ctx.lineTo(-radius * 0.42, radius * 0.06);
      ctx.lineTo(-radius * 0.02, radius * 0.06);
      ctx.lineTo(-radius * 0.18, radius * 0.70);
      ctx.lineTo(radius * 0.44, -radius * 0.08);
      ctx.lineTo(radius * 0.04, -radius * 0.08);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'dragon': {
      ctx.fillStyle = '#C084FC';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.55, radius * 0.1);
      ctx.quadraticCurveTo(-radius * 0.35, -radius * 0.6, radius * 0.25, -radius * 0.45);
      ctx.quadraticCurveTo(radius * 0.65, -radius * 0.3, radius * 0.48, radius * 0.25);
      ctx.quadraticCurveTo(radius * 0.2, radius * 0.65, -radius * 0.25, radius * 0.5);
      ctx.lineTo(-radius * 0.05, radius * 0.18);
      ctx.quadraticCurveTo(radius * 0.22, radius * 0.1, radius * 0.12, -radius * 0.12);
      ctx.quadraticCurveTo(-radius * 0.15, -radius * 0.25, -radius * 0.55, radius * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'star': {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? radius * 0.68 : radius * 0.29;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'diamond': {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.65);
      ctx.lineTo(radius * 0.56, -radius * 0.12);
      ctx.lineTo(0, radius * 0.68);
      ctx.lineTo(-radius * 0.56, -radius * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.65);
      ctx.lineTo(radius * 0.28, -radius * 0.12);
      ctx.lineTo(-radius * 0.28, -radius * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'phoenix': {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.62);
      ctx.lineTo(radius * 0.72, -radius * 0.18);
      ctx.lineTo(radius * 0.28, radius * 0.16);
      ctx.lineTo(radius * 0.44, radius * 0.58);
      ctx.lineTo(0, radius * 0.28);
      ctx.lineTo(-radius * 0.44, radius * 0.58);
      ctx.lineTo(-radius * 0.28, radius * 0.16);
      ctx.lineTo(-radius * 0.72, -radius * 0.18);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'trophy_cup': {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.42, -radius * 0.52);
      ctx.lineTo(radius * 0.42, -radius * 0.52);
      ctx.lineTo(radius * 0.26, radius * 0.18);
      ctx.lineTo(-radius * 0.26, radius * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-radius * 0.1, radius * 0.18, radius * 0.2, radius * 0.28);
      ctx.fillRect(-radius * 0.34, radius * 0.44, radius * 0.68, radius * 0.14);
      break;
    }

    case 'skull_king': {
      ctx.fillStyle = '#E9D5FF';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.08, radius * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-radius * 0.28, radius * 0.22, radius * 0.56, radius * 0.28);
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.arc(-radius * 0.16, -radius * 0.08, radius * 0.11, 0, Math.PI * 2);
      ctx.arc(radius * 0.16, -radius * 0.08, radius * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Subtle caption text beneath emblem
  const labelMap: Record<string, string> = {
    chicken: 'KING',
    crown: 'ROYAL',
    flame8: 'INFERNO',
    clover: 'LUCKY',
    lightning: 'APEX',
    dragon: 'MYTHIC',
    star: '10M LEGEND',
    diamond: '100M PRO',
    phoenix: 'PHOENIX',
    trophy_cup: '8 BALL KING',
    skull_king: 'PHANTOM',
  };
  const label = labelMap[stickerId];
  if (label) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(radius * 0.20)}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, radius * 0.86);
  }

  ctx.restore();
}
