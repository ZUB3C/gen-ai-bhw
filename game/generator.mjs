const WIDTH = 14;
const HEIGHT = 8;
const SIZE = WIDTH * HEIGHT;
const MAX_AIR = 24;

function randomFor(seed) {
  // SplitMix32: seed 0 and neighbouring sector numbers give independent layouts.
  let word = seed >>> 0;
  return (min, max) => {
    word = (word + 0x9e3779b9) >>> 0;
    let z = word ^ (word >>> 16);
    z = Math.imul(z, 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return min + Math.floor(((z ^ (z >>> 15)) >>> 0) / 4294967296 * (max - min + 1));
  };
}

const cell = (x, y) => y * WIDTH + x;
const column = point => point % WIDTH;
const row = point => Math.floor(point / WIDTH);
const distance = (a, b) => Math.abs(column(a) - column(b)) + Math.abs(row(a) - row(b));

// Each lane stays in its own depth band between the two endpoint columns.
// This keeps the return supplies out of the outbound lane for every seed.
function lane(start, target, top, bottom, upper, random) {
  const path = [start];
  let x = column(start);
  let y = row(start);
  function vertical(nextY) {
    while (y !== nextY) {
      y += Math.sign(nextY - y);
      path.push(cell(x, y));
    }
  }
  function entrance(endpointY) {
    return upper
      ? random(top, Math.min(bottom, endpointY - 1))
      : random(Math.max(top, endpointY + 1), bottom);
  }
  vertical(entrance(y));
  while (x < column(target)) {
    x++;
    path.push(cell(x, y));
    if (x === column(target)) break;
    if (x === column(target) - 1) {
      vertical(entrance(row(target)));
    } else if (random(0, 99) < 52) {
      vertical(Math.max(top, Math.min(bottom, y + random(-1, 1))));
    }
  }
  vertical(row(target));
  return path;
}

function neighbours(point) {
  const adjacent = [];
  if (column(point) > 0) adjacent.push(point - 1);
  if (column(point) < WIDTH - 1) adjacent.push(point + 1);
  if (row(point) > 0) adjacent.push(point - WIDTH);
  if (row(point) < HEIGHT - 1) adjacent.push(point + WIDTH);
  return adjacent;
}

function carveRelief(corridor, start, random) {
  const peaks = Array.from({length: random(9, 15)}, () => ({
    x: random(0, WIDTH - 1), y: random(0, HEIGHT - 1),
    rx: random(10, 31) / 10, ry: random(10, 24) / 10,
  }));
  const tiles = Array(SIZE).fill('.');
  const candidates = [];
  for (let p = 0; p < SIZE; p++) {
    if (corridor.has(p)) continue;
    const scores = peaks.map(peak =>
      ((column(p) - peak.x) / peak.rx) ** 2 + ((row(p) - peak.y) / peak.ry) ** 2
    );
    candidates.push({p, score: Math.min(...scores) + random(0, 40) / 100});
  }
  candidates.sort((a, b) => a.score - b.score);
  for (const {p} of candidates.slice(0, random(26, 36))) tiles[p] = '#';

  // Fill isolated pockets so every visible water cell is navigable.
  const reachable = new Set([start]);
  for (const p of reachable) {
    for (const next of neighbours(p)) {
      if (tiles[next] === '.') reachable.add(next);
    }
  }
  for (let p = 0; p < SIZE; p++) {
    if (!reachable.has(p)) tiles[p] = '#';
  }
  return tiles;
}

function supplies(outward, homeward, random) {
  const stations = [];
  const outLength = outward.length - 1;
  const homeLength = homeward.length - 1;
  // Leave enough oxygen at pickup for a search and up to seven towing moves.
  const lastOut = outLength - random(4, 7);
  if (lastOut > 18) stations.push(outward[Math.floor(lastOut / 2)]);
  stations.push(outward[lastOut]);

  let homeIndex = Math.min(random(4, 7), Math.floor(homeLength / 2));
  const firstHome = homeIndex;
  stations.push(homeward[homeIndex]);
  while (homeLength - homeIndex > 10) {
    const remaining = homeLength - homeIndex;
    homeIndex += Math.min(random(7, 9), Math.ceil(remaining / 2));
    stations.push(homeward[homeIndex]);
  }
  return {stations, scans: [lastOut - 2, outLength - 2, outLength + firstHome - 2]};
}

function routeFor(path, scans) {
  const commands = new Map([[1, 'R'], [-1, 'L'], [WIDTH, 'D'], [-WIDTH, 'U']]);
  let route = '';
  for (let index = 0; index < path.length - 1; index++) {
    if (scans.includes(index)) route += '?';
    route += commands.get(path[index + 1] - path[index]);
  }
  return route;
}

const sectors = ['Шельф', 'Каньон', 'Порог', 'Жёлоб', 'Гребень', 'Пролив', 'Склон', 'Бассейн'];
const landmarks = ['Авроры', 'Ориона', 'Тритона', 'Калипсо', 'Атласа', 'Веги', 'Нереиды', 'Кассиопеи'];

export function generateLevel(seed) {
  seed = seed >>> 0;
  const random = randomFor(seed);
  const west = random(0, 2);
  const east = random(Math.max(12, west + 11), WIDTH - 1);
  const start = cell(west, random(1, HEIGHT - 2));
  const target = cell(east, random(1, HEIGHT - 2));
  const split = random(2, 4);
  let outward = lane(start, target, 0, split, true, random);
  let returning = lane(start, target, split + 1, HEIGHT - 1, false, random);
  if (random(0, 1)) [outward, returning] = [returning, outward];
  const homeward = returning.reverse();
  const corridor = new Set([...outward, ...homeward]);
  const tiles = carveRelief(corridor, start, random);
  const {stations, scans} = supplies(outward, homeward, random);
  // A first survey near the station reveals a reserve for explorers. The
  // capsule sits at least nine columns beyond it, outside that sonar sweep.
  const earlyScan = outward.findIndex(p => column(p) === west + 2);
  const surveyPoint = outward[earlyScan];
  const alreadyVisited = new Set(outward.slice(0, earlyScan + 1));
  if (!stations.some(p => !alreadyVisited.has(p) && distance(surveyPoint, p) <= 2)) {
    const extra = [];
    for (let p = 0; p < SIZE; p++) {
      if (tiles[p] === '.' && !corridor.has(p) && distance(surveyPoint, p) <= 2) extra.push(p);
    }
    // Even a narrow pass has a guaranteed water cell ahead of the survey.
    stations.push(extra.length ? extra[random(0, extra.length - 1)] : outward[earlyScan + 1]);
  }
  if (!scans.includes(earlyScan)) scans.push(earlyScan);
  for (const supply of stations) tiles[supply] = 'B';
  tiles[start] = 'S';
  tiles[target] = 'C';

  const flipX = random(0, 1);
  const flipY = random(0, 1);
  const project = p => cell(flipX ? WIDTH - 1 - column(p) : column(p), flipY ? HEIGHT - 1 - row(p) : row(p));
  const rows = Array.from({length: HEIGHT}, (_, y) =>
    Array.from({length: WIDTH}, (_, x) => tiles[project(cell(x, y))]).join('')
  );
  const north = row(project(target)) < HEIGHT / 2;
  const quadrant = flipX
    ? (north ? 'северо-западном' : 'юго-западном')
    : (north ? 'северо-восточном' : 'юго-восточном');
  const path = [...outward, ...homeward.slice(1)].map(project);
  return {
    id: 'expedition-' + seed, seed, name: sectors[random(0, sectors.length - 1)] + ' ' + landmarks[random(0, landmarks.length - 1)],
    briefing: 'Последний сигнал капсулы принят в ' + quadrant + ' секторе. Обследуйте подходы гидролокатором и оставьте запасные баллоны на пути к станции.',
    depth: random(39, 236) * 10, rows, maxAir: MAX_AIR, maxCharges: 6, scanRadius: 2, route: routeFor(path, scans),
  };
}
