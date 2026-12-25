import { describe, expect, it } from 'vitest';
import {
  STRATAGEMS,
  TICK_DT,
  applyInput,
  buildSnapshot,
  createWireCodec,
  createWorld,
  emptyInput,
  stepWorld,
  type Snapshot,
  type World,
} from '../src/index.js';

const make = (mission?: string): World =>
  createWorld([{ id: 1, name: 'A' }], 7, undefined, undefined, mission);

function run(w: World, seconds: number): void {
  for (let i = 0; i < seconds / TICK_DT; i++) {
    w.players[0]!.invuln = 99;
    stepWorld(w);
  }
}

function call(w: World, key: 'orbital' | 'turret'): void {
  applyInput(w, 1, { ...emptyInput(), seq: 1, [key]: true });
  stepWorld(w);
}

/** A tough, motionless target `dx` px east of the marine, clear of walls and waves. */
function target(w: World, dx: number) {
  const p = w.players[0]!;
  w.map = { ...w.map, walls: [] };
  w.director.nextWaveAt = 1e9;
  const e = {
    id: 9999,
    type: 'carnifex',
    x: p.x + dx,
    y: p.y,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: 5000,
    maxHp: 5000,
    attackCooldown: 99,
    fuse: -1,
    strafe: 1,
    chargePhase: 0 as const,
    chargeTimer: 0,
    chargeCooldown: 99,
    chargeDx: 0,
    chargeDy: 0,
    burrowed: false,
    synSpeed: 0,
    synDamage: 1,
    attackAnim: 0,
    dead: false,
    child: false,
    children: 0,
    spawnTimer: 99,
    hunt: false,
  };
  w.enemies.push(e);
  return e;
}

describe('stratagems', () => {
  it('orbital strike lands after its delay and goes on cooldown', () => {
    const w = make();
    const e = target(w, STRATAGEMS.orbital.throwRange);
    call(w, 'orbital');
    expect(w.gear).toHaveLength(1);
    expect(e.hp).toBe(5000);
    run(w, STRATAGEMS.orbital.delay + 0.1);
    expect(w.gear).toHaveLength(0);
    expect(e.hp).toBeLessThan(4900);
    call(w, 'orbital');
    expect(w.gear).toHaveLength(0);
  });

  it('turret shoots the nearest tyranid and expires', () => {
    const w = make();
    const e = target(w, 300);
    call(w, 'turret');
    run(w, STRATAGEMS.turret.delay + 2);
    expect(e.hp).toBeLessThan(5000);
    run(w, STRATAGEMS.turret.life);
    expect(w.gear).toHaveLength(0);
  });

  it('is disabled in the duel', () => {
    const w = make('duel');
    call(w, 'orbital');
    call(w, 'turret');
    expect(w.gear).toHaveLength(0);
  });

  it('survives the binary wire codec', () => {
    const w = make();
    call(w, 'turret');
    call(w, 'orbital');
    const s = buildSnapshot(w, 30);
    const frame = createWireCodec().encode({ t: 'snap', s });
    expect(typeof frame).not.toBe('string');
    const out = (createWireCodec().decode(frame) as { s: Snapshot }).s;
    expect(out.gr).toEqual(s.gr);
    expect(out.cd).toEqual(s.cd);
  });
});
