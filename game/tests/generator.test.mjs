import assert from 'node:assert/strict';
import test from 'node:test';
import { generateLevel } from '../src/generator.mjs';
import { createState, applyCommand, scanRadius } from '../src/rules.mjs';

const seeds = [0, 1, 2, 42, 65535, 1 << 30, 0x80000000, 0xfffffffe, 0xffffffff];
for (let i = 1; i <= 512; i++) seeds.push(Math.imul(i, 2654435761) >>> 0);

function distances(rows) {
  const start = rows.join('').indexOf('S');
  const seen = new Map([[start, 0]]);
  for (const [from, cost] of seen) {
    const x = from % 14;
    const y = Math.floor(from / 14);
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const symbol = rows[b]?.[a];
      const dest = b * 14 + a;
      if (symbol && symbol !== '#' && !seen.has(dest)) seen.set(dest, cost + 1);
    }
  }
  return seen;
}

test('номер сектора полностью воспроизводит карту и маршрут, включая крайние uint32', () => {
  for (const seed of [0, 42, 0x80000000, 0xffffffff]) {
    const first = generateLevel(seed);
    generateLevel((seed + 1) >>> 0);
    assert.deepEqual(generateLevel(seed), first);
    assert.equal(first.id, 'expedition-' + seed);
    assert.equal(first.seed, seed);
  }
});

test('экспедиции имеют связное море, удалённую цель, ориентир и разный рельеф', () => {
  const terrain = new Set(), routes = new Set(), starts = new Set(), signals = new Set();
  for (const seed of seeds) {
    const level = generateLevel(seed);
    const grid = level.rows.join('');
    assert.equal(level.rows.length, 8);
    assert.ok(level.rows.every(row => /^[.SBC#]{14}$/.test(row)), 'форма карты ' + seed);
    assert.deepEqual([level.maxAir, level.maxCharges, scanRadius(level)], [24, 6, 2]);
    assert.equal(grid.match(/S/g)?.length, 1);
    assert.equal(grid.match(/C/g)?.length, 1);
    assert.ok(grid.match(/#/g).length >= 26);
    const reach = distances(level.rows);
    assert.equal(reach.size, grid.replaceAll('#', '').length, 'изолированная вода ' + seed);
    const target = grid.indexOf('C');
    const shortest = reach.get(target);
    assert.ok(shortest >= 11 && 3 * shortest > level.maxAir, 'возможна доставка без баллона ' + seed);
    const quadrant = (Math.floor(target / 14) < 4 ? 'северо-' : 'юго-') +
      (target % 14 < 7 ? 'западном' : 'восточном');
    assert.ok(level.briefing.includes(quadrant));
    signals.add(quadrant);
    terrain.add(grid.replace(/[SBC]/g, '.'));
    routes.add(level.route);
    starts.add(grid.indexOf('S'));
  }
  assert.equal(signals.size, 4);
  assert.ok(terrain.size >= 510);
  assert.ok(routes.size >= 500);
  assert.ok(starts.size >= 20);
});

test('спасение на 521 секторе проходит через обычные команды, поиски и заправки в обе стороны', () => {
  for (const seed of seeds) {
    const level = generateLevel(seed);
    const start = createState(level);
    const outward = new Set();
    let state = start, searches = 0, contacts = 0;
    let filledOutbound = false, filledHomeward = false, towingSearch = false;
    for (const command of level.route) {
      const next = applyCommand(state, command);
      assert.equal(next.turn, state.turn + 1, 'отклонённый ход ' + seed);
      if (command === '?') {
        searches++;
        contacts += Number(next.discovered.length > state.discovered.length);
        towingSearch ||= state.towing;
      } else {
        const visited = next.x + ',' + next.y;
        if (!state.towing && !next.towing) outward.add(visited);
        if (state.towing) assert.ok(!outward.has(visited), 'пересечение возвратного коридора ' + seed);
        if (next.air === level.maxAir) {
          if (state.towing) filledHomeward = true;
          else filledOutbound = true;
        }
      }
      state = next;
    }
    assert.ok(searches >= 3 && contacts >= 2 && towingSearch, 'зондирование ' + seed);
    assert.ok(filledOutbound && filledHomeward, 'заправки ' + seed);
    assert.deepEqual([state.status, state.x, state.y], ['won', start.x, start.y], 'финал ' + seed);
    assert.deepEqual(applyCommand(state, 'restart'), start);
  }
});
