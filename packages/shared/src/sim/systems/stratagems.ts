import { PLAYER } from '../../constants.js';
import { STRATAGEMS, type StratagemId } from '../../data/stratagems.js';
import { clamp, dist } from '../../math/vec.js';
import { pushOutOfWalls, segmentBlocked } from '../walls.js';
import { allocId } from '../world.js';
import type { Enemy, Gear, Player, World } from '../types.js';
import { explode } from './combat.js';
import { isDuel } from './duel.js';

const TURRET_RADIUS = 18;

export function updateStratagems(world: World, dt: number): void {
  for (const p of world.players) {
    p.orbitalCd = Math.max(0, p.orbitalCd - dt);
    p.turretCd = Math.max(0, p.turretCd - dt);
    if (p.state !== 'alive' || isDuel(world)) continue;
    if (p.input.orbital && p.orbitalCd <= 0) call(world, p, 'orbital');
    if (p.input.turret && p.turretCd <= 0) call(world, p, 'turret');
  }
  world.gear = world.gear.filter((g) => {
    g.t -= dt;
    if (g.kind === 'orbital') {
      if (g.t > 0) return true;
      strike(world, g);
      return false;
    }
    if (g.t > 0 && g.t <= STRATAGEMS.turret.life) fireTurret(world, g, dt);
    return g.t > 0;
  });
}

function call(world: World, p: Player, kind: StratagemId): void {
  const spec = STRATAGEMS[kind];
  const { width, height } = world.map.arena;
  const pos = {
    x: clamp(p.x + Math.cos(p.aim) * spec.throwRange, PLAYER.radius, width - PLAYER.radius),
    y: clamp(p.y + Math.sin(p.aim) * spec.throwRange, PLAYER.radius, height - PLAYER.radius),
  };
  if (kind === 'turret') pushOutOfWalls(pos, TURRET_RADIUS, world.map.walls);
  if (kind === 'orbital') p.orbitalCd = spec.cooldown;
  else p.turretCd = spec.cooldown;
  p.stratagems++;
  world.gear.push({
    id: allocId(world),
    kind,
    owner: p.id,
    ...pos,
    t: spec.delay + (kind === 'turret' ? STRATAGEMS.turret.life : 0),
    aim: p.aim,
    cooldown: 0,
  });
  world.events.push({ e: 'strata', k: kind, x: Math.round(pos.x), y: Math.round(pos.y), p: p.id });
}

function strike(world: World, g: Gear): void {
  const { blast, salvo, salvoSpread } = STRATAGEMS.orbital;
  const opts = { hurtsPlayers: true, hurtsEnemies: true, sourcePlayerId: g.owner };
  explode(world, g.x, g.y, blast, opts);
  for (let i = 0; i < 4; i++) {
    const a = g.aim + Math.PI / 4 + (i * Math.PI) / 2;
    explode(world, g.x + Math.cos(a) * salvoSpread, g.y + Math.sin(a) * salvoSpread, salvo, opts);
  }
}

function turretTarget(world: World, g: Gear): Enemy | null {
  let best: Enemy | null = null;
  let bestD: number = STRATAGEMS.turret.range;
  for (const e of world.enemies) {
    if (e.dead || e.burrowed || e.asleep) continue;
    const d = dist(g.x, g.y, e.x, e.y);
    if (d >= bestD || segmentBlocked(world.map.walls, g.x, g.y, e.x, e.y, 'full')) continue;
    best = e;
    bestD = d;
  }
  return best;
}

function fireTurret(world: World, g: Gear, dt: number): void {
  g.cooldown = Math.max(0, g.cooldown - dt);
  const target = turretTarget(world, g);
  if (!target) return;
  g.aim = Math.atan2(target.y - g.y, target.x - g.x);
  if (g.cooldown > 0) return;
  g.cooldown += STRATAGEMS.turret.fireInterval;
  const b = STRATAGEMS.turret.bullet;
  const x = g.x + Math.cos(g.aim) * TURRET_RADIUS;
  const y = g.y + Math.sin(g.aim) * TURRET_RADIUS;
  world.projectiles.push({
    id: allocId(world),
    owner: 'player',
    ownerId: g.owner,
    kind: b.kind,
    sx: g.x,
    sy: g.y,
    ox: g.x,
    oy: g.y,
    x,
    y,
    vx: Math.cos(g.aim) * b.speed,
    vy: Math.sin(g.aim) * b.speed,
    life: b.lifetime,
    radius: b.radius,
    damage: b.damage,
    strength: b.strength,
    ap: b.ap,
    pierceLeft: 0,
    drag: 0,
    knockback: 20,
    ignoreLow: true,
    hit: [],
    dead: false,
  });
  world.events.push({ e: 'tshot', x: Math.round(x), y: Math.round(y) });
}
