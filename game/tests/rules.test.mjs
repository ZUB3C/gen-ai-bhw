import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../src/level.mjs';
import { applyCommand, createState } from '../src/rules.mjs';

const survey = levels.find(level => level.id === 'survey');
const bottle = { x: 6, y: 2, type: 'bottle' };
const capsule = { x: 7, y: 2, type: 'capsule' };
const reserve = { x: 2, y: 1, type: 'bottle' };

function follow(state, commands) {
  return [...commands].reduce(applyCommand, state);
}

// Set up a specific resource boundary independently of the route to this cell.
function at(x, y, air, towing = false) {
  const start = createState(survey);
  return {
    ...start, x, y, air, towing, path: [{ x, y }],
    remaining: start.remaining.filter(item => !towing || item.type !== 'capsule'),
  };
}

test('начальные ресурсы, скрытые объекты и начало пути проверочной карты', () => {
  const start = createState(survey);
  assert.deepEqual([start.turn, start.x, start.y, start.air, start.charges], [0, 1, 4, 16, 3]);
  assert.equal(start.towing, false);
  assert.equal(start.status, 'playing');
  assert.deepEqual(start.remaining, [reserve, bottle, capsule]);
  assert.deepEqual(start.discovered, []);
  assert.deepEqual(start.path, [{ x: 1, y: 4 }]);
});

test('RRRU? открывает только баллон на расстоянии 3 и оставляет след без лишнего сегмента', () => {
  const start = createState(survey);
  const before = structuredClone(start);
  const result = follow(start, 'RRRU?');
  assert.deepEqual([result.turn, result.x, result.y, result.air, result.charges], [5, 4, 3, 11, 2]);
  assert.deepEqual(result.discovered, [bottle]);
  assert.deepEqual(result.remaining, before.remaining);
  assert.match(result.lastAction, /баллон \(6, 2\)/);
  assert.deepEqual(result.path, [
    { x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 3 },
  ]);
  assert.deepEqual(start, before);
});

test('RRRU?RRRULDLLLLLD доставляет капсулу с помощью одного баллона', () => {
  const result = follow(createState(survey), 'RRRU?RRRULDLLLLLD');
  assert.deepEqual([result.status, result.turn, result.air, result.charges], ['won', 17, 2, 2]);
  assert.deepEqual(result.remaining, [reserve]);
  assert.deepEqual(result.discovered, []);
});

test('RRRU?RRURULLLLLLDDD использует второй баллон на обратном пути', () => {
  const result = follow(createState(survey), 'RRRU?RRURULLLLLLDDD');
  assert.deepEqual([result.status, result.turn, result.air, result.charges], ['won', 19, 8, 2]);
  assert.deepEqual(result.remaining, []);
});

test('граница, скала и неизвестная команда сохраняют все данные', () => {
  const start = createState(survey);
  assert.strictEqual(applyCommand(start, 'L'), start);
  assert.strictEqual(applyCommand(start, 'X'), start);
  const byRock = follow(start, 'UU');
  assert.deepEqual([byRock.x, byRock.y], [1, 2]);
  assert.strictEqual(applyCommand(byRock, 'R'), byRock);
});

test('три поиска расходуют три заряда, пустой поиск отклоняется, движение доступно', () => {
  const before = follow(createState(survey), 'RRRU');
  const searched = follow(before, '???');
  assert.deepEqual([searched.turn - before.turn, searched.air, searched.charges], [3, 9, 0]);
  assert.deepEqual(searched.discovered, [bottle]);
  assert.equal(searched.lastAction, 'Новых объектов нет');
  assert.deepEqual(searched.path, before.path);
  assert.strictEqual(applyCommand(searched, '?'), searched);
  const moved = applyCommand(searched, 'R');
  assert.deepEqual([moved.turn, moved.air, moved.x, moved.y], [8, 8, 5, 3]);
  assert.deepEqual(moved.discovered, [bottle]);
});

test('гидролокатор видит за скалой и перечисляет все новые объекты', () => {
  const behindRock = { ...survey, rows: ['S#BC'] };
  const result = applyCommand(createState(behindRock), '?');
  assert.deepEqual(result.discovered, [
    { x: 3, y: 1, type: 'bottle' }, { x: 4, y: 1, type: 'capsule' },
  ]);
  assert.match(result.lastAction, /баллон \(3, 1\)/);
  assert.match(result.lastAction, /капсула \(4, 1\)/);
  const shortRange = applyCommand(createState({ ...behindRock, scanRadius: 2 }), '?');
  assert.deepEqual(shortRange.discovered, [{ x: 3, y: 1, type: 'bottle' }]);
});

test('подбор стоит одну единицу, поиск при буксировке — две', () => {
  const scan = applyCommand(at(7, 3, 7), '?');
  assert.deepEqual(scan.discovered, [bottle, capsule]);
  const pickup = applyCommand(scan, 'U');
  assert.deepEqual([pickup.x, pickup.y, pickup.air, pickup.towing], [7, 2, 5, true]);
  assert.deepEqual(pickup.discovered, [bottle]);
  assert.deepEqual(pickup.remaining, [reserve, bottle]);
  const towScan = applyCommand(pickup, '?');
  assert.deepEqual([towScan.x, towScan.y, towScan.air, towScan.charges], [7, 2, 3, 1]);
  assert.deepEqual(towScan.path, pickup.path);
  assert.equal(towScan.turn, pickup.turn + 1);
});

test('вход на скрытый баллон с последней единицей воздуха пополняет его один раз', () => {
  const filled = applyCommand(at(5, 2, 1), 'R');
  assert.deepEqual([filled.status, filled.air], ['playing', 16]);
  assert.deepEqual(filled.remaining, [reserve, capsule]);
  const retraced = follow(filled, 'LR');
  assert.equal(retraced.air, 14);
  assert.deepEqual(retraced.path, [
    { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 },
  ]);
});

test('при буксировке последние две единицы позволяют заправиться', () => {
  const filled = applyCommand(at(5, 2, 2, true), 'R');
  assert.deepEqual([filled.status, filled.air, filled.towing], ['playing', 16, true]);
  assert.deepEqual(filled.remaining, [reserve]);
});

test('станция без капсулы сохраняет партию без пополнения ресурсов', () => {
  const state = { ...at(1, 3, 2), charges: 1 };
  const visit = applyCommand(state, 'D');
  assert.deepEqual([visit.status, visit.air, visit.charges], ['playing', 1, 1]);
});

test('доставка капсулы на последнем воздухе даёт победу', () => {
  const win = applyCommand(at(1, 3, 2, true), 'D');
  assert.deepEqual([win.status, win.air, win.x, win.y], ['won', 0, 1, 4]);
});

test('поражение наступает сразу при нехватке воздуха на следующий ход', () => {
  const empty = applyCommand(at(4, 3, 1), 'R');
  assert.deepEqual([empty.status, empty.air], ['lost', 0]);
  const towing = applyCommand(at(4, 3, 3, true), 'R');
  assert.deepEqual([towing.status, towing.air], ['lost', 1]);
  const pickup = applyCommand(at(7, 3, 2), 'U');
  assert.deepEqual([pickup.status, pickup.air, pickup.towing], ['lost', 1, true]);
  const sonar = applyCommand(at(7, 3, 1), '?');
  assert.deepEqual([sonar.status, sonar.air, sonar.charges], ['lost', 0, 2]);
  assert.deepEqual(sonar.discovered, [bottle, capsule]);
});

test('неоплаченный шаг на баллон не перемещает аппарат и не расходует ход', () => {
  const before = at(5, 2, 1, true);
  const result = applyCommand(before, 'R');
  assert.deepEqual([result.status, result.turn, result.air, result.x, result.y], ['lost', 0, 1, 5, 2]);
  assert.deepEqual(result.remaining, before.remaining);
  assert.deepEqual(result.path, before.path);
});

test('после обоих исходов действует только перезапуск, он возможен и в середине партии', () => {
  const start = createState(survey);
  const win = follow(start, 'RRRU?RRRULDLLLLLD');
  const midway = follow(start, 'RRRU?RRRU');
  const exhausted = follow(midway, 'DDRL');
  assert.equal(win.status, 'won');
  assert.equal(midway.status, 'playing');
  assert.equal(exhausted.status, 'lost');
  for (const end of [win, exhausted]) {
    for (const command of 'RLUD?') assert.strictEqual(applyCommand(end, command), end);
    assert.deepEqual(applyCommand(end, 'restart'), start);
  }
  assert.deepEqual(applyCommand(midway, 'restart'), start);
});

for (const level of levels) {
  test(`победный маршрут карты «${level.name}» воспроизводится от старта до станции`, () => {
    const start = createState(level);
    let state = start;
    for (const command of level.route) {
      const next = applyCommand(state, command);
      assert.equal(next.turn, state.turn + 1, `ход ${state.turn + 1}: ${command}`);
      state = next;
    }
    assert.equal(state.status, 'won');
    assert.equal(state.towing, true);
    assert.deepEqual([state.x, state.y], [start.x, start.y]);
    assert.deepEqual(applyCommand(state, 'restart'), start);
    // All three stations have water immediately to the north.
    const loss = follow(start, 'UD'.repeat(level.maxAir));
    assert.equal(loss.status, 'lost');
    assert.deepEqual(applyCommand(loss, 'restart'), start);
  });
}
