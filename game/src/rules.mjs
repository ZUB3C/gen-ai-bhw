const directions = new Map([
  ['R', { dx: 1, dy: 0, label: 'вправо' }],
  ['L', { dx: -1, dy: 0, label: 'влево' }],
  ['U', { dx: 0, dy: -1, label: 'вверх' }],
  ['D', { dx: 0, dy: 1, label: 'вниз' }],
]);

const price = towing => towing ? 2 : 1;
const at = (item, x, y) => item.x === x && item.y === y;

export const scanRadius = level => level.scanRadius ?? 3;

export function createState(level) {
  let station;
  const remaining = [];
  for (const [row, cells] of level.rows.entries()) {
    for (let column = 0; column < cells.length; column++) {
      const x = column + 1;
      const y = row + 1;
      switch (cells[column]) {
        case 'S':
          station = { x, y };
          break;
        case 'B':
          remaining.push({ x, y, type: 'bottle' });
          break;
        case 'C':
          remaining.push({ x, y, type: 'capsule' });
          break;
      }
    }
  }
  if (!station) throw new Error('На карте отсутствует станция');
  return {
    level, x: station.x, y: station.y, turn: 0,
    air: level.maxAir, charges: level.maxCharges, towing: false,
    status: 'playing', remaining, discovered: [], path: [station],
    lastAction: 'Аппарат готов к выходу со станции.',
  };
}

function scan(state) {
  const found = state.remaining.filter(item =>
    Math.abs(item.x - state.x) + Math.abs(item.y - state.y) <= scanRadius(state.level) &&
    !state.discovered.some(known => at(known, item.x, item.y))
  );
  const names = found.map(({ x, y, type }) =>
    `${type === 'bottle' ? 'баллон' : 'капсула'} (${x}, ${y})`
  );
  return {
    ...state,
    charges: state.charges - 1,
    discovered: [...state.discovered, ...found],
    lastAction: found.length ? `Обнаружено: ${names.join(', ')}.` : 'Новых объектов нет',
  };
}

function move(state, x, y, direction, terrain) {
  const item = state.remaining.find(object => at(object, x, y));
  const moved = { ...state, x, y, path: [...state.path, { x, y }] };
  if (!item) {
    moved.lastAction = terrain === 'S' && !state.towing
      ? 'Аппарат вернулся на станцию. Капсула ещё на глубине.'
      : `Шаг ${direction.label} в (${x}, ${y}).`;
    return moved;
  }
  moved.remaining = state.remaining.filter(object => object !== item);
  moved.discovered = state.discovered.filter(object => !at(object, x, y));
  if (item.type === 'bottle') {
    moved.air = state.level.maxAir;
    moved.lastAction = `Подобран баллон в (${x}, ${y}). Запас воздуха восстановлен.`;
  } else {
    moved.towing = true;
    moved.lastAction = `Капсула взята на буксир в (${x}, ${y}). Расход — 2 единицы за ход.`;
  }
  return moved;
}

export function applyCommand(state, command) {
  if (command === 'restart') return createState(state.level);
  if (state.status !== 'playing') return state;

  const direction = directions.get(command);
  let { x, y } = state;
  if (direction) {
    x += direction.dx;
    y += direction.dy;
  } else if (command !== '?' || state.charges === 0) {
    return state;
  }
  const terrain = state.level.rows[y - 1]?.[x - 1];
  if (!terrain || terrain === '#') return state;

  const cost = price(state.towing);
  if (state.air < cost) {
    return { ...state, status: 'lost', lastAction: 'Воздуха недостаточно для следующего хода' };
  }
  const paid = { ...state, turn: state.turn + 1, air: state.air - cost };
  const next = direction ? move(paid, x, y, direction, terrain) : scan(paid);
  if (next.towing && terrain === 'S') {
    next.status = 'won';
    next.lastAction = 'Капсула доставлена на станцию';
  } else if (next.air < price(next.towing)) {
    next.status = 'lost';
  }
  return next;
}
