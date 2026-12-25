/** PvE call-ins (Helldivers-style). Disabled in the duel so 1v1 Elo stays a weapons contest. */
export const STRATAGEMS = {
  orbital: {
    cooldown: 35,
    delay: 1.8,
    throwRange: 280,
    blast: { radius: 170, damage: 260, edgeFactor: 0.45, strength: 10, ap: 6 },
    salvo: { radius: 95, damage: 120, edgeFactor: 0.4, strength: 8, ap: 4 },
    salvoSpread: 120,
  },
  turret: {
    cooldown: 45,
    delay: 1,
    life: 20,
    throwRange: 90,
    range: 440,
    fireInterval: 0.16,
    bullet: {
      kind: 'bolt',
      speed: 1100,
      lifetime: 0.45,
      radius: 4,
      damage: 13,
      strength: 5,
      ap: 1,
    },
  },
} as const;

export type StratagemId = keyof typeof STRATAGEMS;
