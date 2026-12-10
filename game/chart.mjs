// The survey plate is built once per sector. Only the contacts, track and craft
// change when the player sends a command.
const CELL = 80;
const charts = new WeakMap();
let nextId = 0;
const center = coordinate => (coordinate - 0.5) * CELL;
const fixed = value => Number(value.toFixed(1));

const symbols = {
  sub: `
    <g stroke-linejoin="round" stroke-linecap="round">
      <path d="M-16 9h29m-25-4v4m19-4v4" stroke="#092e35" stroke-width="5"/>
      <path d="M-16 9h29" stroke="#b79354" stroke-width="2"/>
      <path d="m-19-2-7-5v12l7-4" fill="#e09b4f" stroke="#132e32" stroke-width="2"/>
      <path d="M-29-7v14" stroke="#f2c478" stroke-width="2.7"/>
      <path d="M-11-8v-6h12l3 6" fill="#e8a54b" stroke="#18363a" stroke-width="2"/>
      <path d="M-6-14v-4h6" fill="none" stroke="#f4c777" stroke-width="2"/>
      <path d="M-20-6q2-3 7-3H7q13 0 19 9-3 8-17 9h-21q-7 0-9-5z" fill="#f6b754" stroke="#0c3036" stroke-width="2.4"/>
      <path d="M-20 2q3 5 10 5h18q10 0 15-5-4 7-16 7h-19q-7 0-9-5z" fill="#d37d35"/>
      <path d="M-13-5h18" stroke="#ffe2a2" stroke-width="2"/>
      <path d="M-14-1v3m4-3v3m4-3v3" stroke="#775a39" stroke-width="1.6"/>
      <circle cx="10" cy="-1" r="4.8" fill="#123d45" stroke="#fbe2a5" stroke-width="1.9"/>
      <path d="M8-2q0-2 3-2" fill="none" stroke="#8edadd" stroke-width="1.4"/>
      <path d="m23-2 3 1-1 3-3-1z" fill="#fff0bb"/>
    </g>`,
  station: `
    <g fill="none" stroke="#e7ebcf" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
      <path d="m-18-9 18-11 18 11v17L0 19-18 8z" fill="#214d4d"/>
      <path d="m-12 3 12-9 12 9m-20-1v9H8V2m-10 8V5h4v5"/>
      <path d="M0-15v4m-15 18 3-2m24 0 3 2" opacity=".7"/>
    </g>`,
  bottle: `
    <g stroke="#12363b" stroke-width="2" stroke-linejoin="round">
      <path d="M-5-15v-5H5v5m-9-5v-3h7" fill="#f4b958" stroke="#f8cb84"/>
      <rect x="-10" y="-15" width="20" height="37" rx="8" fill="#ffa757"/>
      <path d="M-9-5H9v5H-9zm1 19H8v4H-8z" fill="#7f5238" stroke="none"/>
      <path d="M-5 3v7" stroke="#ffe7ad" stroke-width="2.2" stroke-linecap="round"/>
    </g>`,
  capsule: `
    <g transform="rotate(-22)" stroke="#12363b" stroke-width="2.2" stroke-linejoin="round">
      <path d="M-16-6h-5v12h5" fill="#b87340"/>
      <rect x="-17" y="-13" width="38" height="26" rx="12" fill="#fa9f56"/>
      <path d="M-9-11v22" stroke="#9f623c" stroke-width="3"/>
      <path d="M-2-4h4v-4h5v4h4v5H7v4H2V1h-4z" fill="#fff1cf" stroke="none"/>
      <path d="M-7-10H6" stroke="#ffd290" stroke-width="1.5"/>
    </g>`,
  trail: `
    <path d="M-24 10h12L2-6h20" fill="none" stroke="#9ae4ca" stroke-width="3" stroke-dasharray="5 5" stroke-linecap="round"/>
    <circle cx="-24" cy="10" r="3" fill="#b2f0d5"/><circle cx="22" cy="-6" r="3" fill="#b2f0d5"/>`,
};

function rock(turn = 0, split = false) {
  if (split) return `<g transform="rotate(${turn})" stroke-linejoin="round">
    <path d="m-34 10 7-17 12-13 10 5L3-24l14 4 13 15 3 13-11 15-12 3-17-4-13 3z" fill="#082d35" opacity=".7"/>
    <path d="m-32 6 7-16 12-11 10 5 9-9 11 4 11 15 2 11-8 13-13 4-14-7-10 6-9-5z" fill="#566e70" stroke="#a0aea1" stroke-width="1.1"/>
    <path d="m-32 6 7-16 12-11-1 10-7 2-6 16z" fill="#899893"/>
    <path d="m-14-11 1-10 10 5-4 15-10 10-4-7z" fill="#788c87"/>
    <path d="m-3-16 9-9 11 4 1 5-11 1-9 11-5 3z" fill="#a1aaa0"/>
    <path d="m-7-1 5-3 9-11 11-1-3 13-9 7-11 11-7-3z" fill="#8b9b94"/>
    <path d="m15-3 3-13 10 10 2 11-11 1-8 8-2 8-14-7L6 4z" fill="#5b7476"/>
    <path d="m11 14 8-8 11-1-8 13-13 4z" fill="#425d60"/>
    <path d="m-31 6 5-15 13-12m26 21 4-4 10-1m-32 18L7 2l4-3" fill="none" stroke="#adbcad" stroke-width="1.1"/>
    <path d="m-29 22 4-2 5 4-1 3-7-1zm54-36 4-5 5 2-1 5-5 1z" fill="#83948c" stroke="#abb8aa" stroke-width=".6"/>
  </g>`;
  return `<g transform="rotate(${turn})" stroke-linejoin="round">
    <path d="m-34 20 4-22 10-15 14-8 15 4 13 15 6 20-12 12-31-1z" fill="#062b33" opacity=".65"/>
    <path d="m-33 13 6-17 12-13 13-9 14 5 4 10 13 8 3 13-12 10-13-2-11 4-11-4-12 1z" fill="#4b6467" stroke="#94a49b" stroke-width="1.2"/>
    <path d="m-33 13 6-17 12-13 13-9-6 14-8 4-5 14-8 7z" fill="#899895"/>
    <path d="m-15-17 13-9 14 5-2 8-13 4-5-3 6-12z" fill="#9ba6a0"/>
    <path d="m-16-8 8-4 5 3-3 11-9 7-6-3z" fill="#718482"/>
    <path d="m-3-9 13-4 2-8 4 10 13 8-13 3L8 8-6 2z" fill="#637a79"/>
    <path d="m-6 2 14 6-1 9-11 4-8-6-3-6z" fill="#405c60"/>
    <path d="m8 8 8-8 13-3-3 8-12 9-7 3z" fill="#81908b"/>
    <path d="m-28 7 7-4 5-11 8-4 6-13m16 39 12-9" fill="none" stroke="#afbcab" stroke-width="1.2" opacity=".8"/>
    <path d="m-33 23 4-4 5 1 1 4-6 2zm53-44 5-5 6 3 1 6-8 1z" fill="#7b8b85" stroke="#a4b1a2" stroke-width=".7"/>
    <path d="m20-21 5-5 1 5-3 3zm-53 44 4-4 1 3z" fill="#a6afa4"/>
  </g>`;
}

export function renderLegendIcon(svg, type) {
  svg.setAttribute('viewBox', '-35 -30 70 60');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = type === 'rock' ? rock() : symbols[type] || '';
}

// Height samples combine the sloping shelf, eroded ridges and each impassable
// outcrop. Marching squares draws true equal-depth lines across the grid.
function bathymetry(level, rocks) {
  const phase = { training: 0, survey: 1.8, deep: 3.1 }[level.id] ?? 0;
  return (x, y) => {
    const u = x + 0.18 * Math.sin(y * 2.2 + phase) + 0.09 * Math.cos(3.1 * x + y);
    const v = y + 0.17 * Math.sin(x * 1.7 + phase) + 0.06 * Math.sin(y * 3.8 + x * 1.4);
    let h = 0.35 * x - 0.51 * y + 2.85 * Math.sin(0.58 * u - 0.95 * v + phase)
      + 2.1 * Math.cos(0.46 * u + 1.23 * v - phase) + 0.45 * Math.sin(2.2 * u + 1.5 * v);
    for (const peak of rocks) {
      const dx = u - peak.x + 0.5;
      const dy = v - peak.y + 0.5;
      h += 4.0 * Math.exp(-1.5 * dx * dx - 2.0 * dy * dy + 0.6 * dx * dy);
    }
    return h;
  };
}

function contourLines(elevation, width, height) {
  const stride = 8;
  const columns = width / stride;
  const rows = height / stride;
  const samples = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: columns + 1 }, (_, i) => elevation(i * stride / CELL, j * stride / CELL)));
  let markup = '';
  for (let band = -14; band <= 23; band += 1) {
    const limit = band * 0.54;
    const segments = [];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        const a = samples[j][i], b = samples[j][i + 1];
        const c = samples[j + 1][i + 1], d = samples[j + 1][i];
        const intersections = [];
        const px = i * stride, py = j * stride;
        if ((a < limit) !== (b < limit)) intersections.push([px + stride * (limit - a) / (b - a), py]);
        if ((b < limit) !== (c < limit)) intersections.push([px + stride, py + stride * (limit - b) / (c - b)]);
        if ((d < limit) !== (c < limit)) intersections.push([px + stride * (limit - d) / (c - d), py + stride]);
        if ((a < limit) !== (d < limit)) intersections.push([px, py + stride * (limit - a) / (d - a)]);
        if (intersections.length === 4 && (a < limit) === ((a + b + c + d) / 4 < limit)) {
          intersections.unshift(intersections.pop());
        }
        for (let k = 0; k < intersections.length; k += 2) {
          const [x1, y1] = intersections[k], [x2, y2] = intersections[k + 1];
          segments.push(`M${fixed(x1)} ${fixed(y1)}L${fixed(x2)} ${fixed(y2)}`);
        }
      }
    }
    if (segments.length) {
      const major = band % 4 === 0;
      markup += `<path d="${segments.join('')}" fill="none" stroke="${major ? '#66a69a' : '#518f88'}"
        stroke-width="${major ? 1.2 : 0.83}" opacity="${major ? 0.61 : 0.52}" stroke-linecap="round"/>`;
    }
  }
  return markup;
}

function gridAndFrame(width, height) {
  const lines = [], ticks = [], labels = [];
  const label = (x, y, n) => `<text x="${x}" y="${y}">${String(n).padStart(2, '0')}</text>`;
  for (let x = 0; x <= width; x += CELL) {
    lines.push(`M${x} 0v${height}`);
    ticks.push(`M${x} -5v5M${x} ${height}v5`);
    if (x < width) labels.push(label(x + CELL / 2, -10, x / CELL + 1));
  }
  for (let y = 0; y <= height; y += CELL) {
    lines.push(`M0 ${y}h${width}`);
    ticks.push(`M-5 ${y}h5M${width} ${y}h5`);
    if (y < height) labels.push(label(-19, y + CELL / 2 + 5, y / CELL + 1));
  }
  const crosses = [];
  for (let x = CELL; x < width; x += CELL) {
    for (let y = CELL; y < height; y += CELL) crosses.push(`M${x - 3} ${y}h6m-3-3v6`);
  }
  return `<path d="${lines.join('')}" fill="none" stroke="#a2c3b8" opacity=".41" stroke-width="1"/>
    <path d="${crosses.join('')}" fill="none" stroke="#b6cec0" opacity=".65" stroke-width=".9"/>
    <rect width="${width}" height="${height}" fill="none" stroke="#688d87" stroke-width="1.2"/>
    <path d="${ticks.join('')}" fill="none" stroke="#80a49a" stroke-width="1.3"/>
    <g class="chart-axis" text-anchor="middle" font-family="ui-monospace, monospace" font-size="15.5" font-weight="600"
      letter-spacing="1" fill="#a9c9bb">${labels.join('')}</g>`;
}

function stationDock(x, y) {
  return `<g transform="translate(${center(x)} ${center(y)})">
    <path d="M-30-15v-10l8-5h10m24 0h10l8 5v10m0 30v10l-8 5H12m-24 0h-10l-8-5V15"
      fill="none" stroke="#102f35" stroke-width="5"/>
    <path d="M-30-15v-10l8-5h10m24 0h10l8 5v10m0 30v10l-8 5H12m-24 0h-10l-8-5V15"
      fill="none" stroke="#e4e8c7" stroke-width="2"/>
    <g data-dock="">${symbols.station}</g></g>`;
}

function makePlate(svg, level) {
  const id = `bathy-${++nextId}`;
  const width = level.rows[0].length * CELL, height = level.rows.length * CELL;
  const rocks = [];
  let station;
  level.rows.forEach((row, j) => [...row].forEach((cell, i) => {
    const xy = { x: i + 1, y: j + 1 };
    if (cell === '#') rocks.push(xy);
    if (cell === 'S') station = xy;
  }));
  const elevation = bathymetry(level, rocks);
  const shoals = rocks.map(({ x, y }) => `
    <ellipse cx="${center(x)}" cy="${center(y)}" rx="109" ry="89" fill="url(#${id}-shoal)"/>`).join('');
  const outcrops = rocks.map(({ x, y }) => `<g transform="translate(${center(x)} ${center(y)})">
    <title>Скала (${x}, ${y})</title>${rock((x * 19 + y * 7) % 47 - 23, (x + y) % 2 === 0)}</g>`).join('');
  const soundings = [[0.35, 0.75], [2.9, 2.7], [4.75, 0.8], [6.75, 3.7], [8.75, 1.8], [9.1, 4.7]]
    .filter(([x, y]) => level.rows[Math.floor(y)]?.[Math.floor(x)] === '.')
    .map(([x, y]) => `<text x="${x * CELL}" y="${y * CELL}">${Math.round(level.depth - 3.7 * elevation(x, y))}</text>`).join('');
  svg.setAttribute('viewBox', `-36 -28 ${width + 48} ${height + 40}`);
  svg.setAttribute('role', 'img');
  svg.innerHTML = `
    <defs>
      <clipPath id="${id}-clip"><rect width="${width}" height="${height}"/></clipPath>
      <linearGradient id="${id}-water" x1="0" y1=".15" x2=".9" y2=".9" gradientUnits="objectBoundingBox">
        <stop stop-color="#164d52"/><stop offset=".41" stop-color="#10444d"/>
        <stop offset=".71" stop-color="#123b45"/><stop offset="1" stop-color="#0c3540"/>
      </linearGradient>
      <radialGradient id="${id}-shoal"><stop stop-color="#528a77" stop-opacity=".39"/><stop offset="1" stop-color="#528a77" stop-opacity="0"/></radialGradient>
      <pattern id="${id}-silt" patternUnits="userSpaceOnUse" width="29" height="31">
        <path d="M2 1v.7m11 8v.9m9 14v.9m-17-5v.6m4 10v.7m18-24v.8" stroke="#b2ccc0" stroke-width=".9" opacity=".32"/>
      </pattern>
    </defs>
    <style>
      @media(max-width:600px){.chart-axis{font-size:22px}}
      @media(prefers-reduced-motion:no-preference){
        .chart-pulse{animation:chart-pulse 1.35s ease-out forwards}
        @keyframes chart-pulse{0%{opacity:.95}60%{opacity:.58}100%{opacity:0}}
      }
    </style>
    <rect x="-36" y="-28" width="${width + 48}" height="${height + 40}" fill="#0b3039"/>
    <g clip-path="url(#${id}-clip)">
      <rect width="${width}" height="${height}" fill="url(#${id}-water)"/>${shoals}
      ${contourLines(elevation, width, height)}
      <rect width="${width}" height="${height}" fill="url(#${id}-silt)"/>
      <g text-anchor="middle" fill="#8bb5a8" opacity=".63" font-family="ui-monospace, monospace"
        font-size="10.5" font-style="italic" paint-order="stroke" stroke="#163f45" stroke-width="3">${soundings}</g>
    </g>
    ${gridAndFrame(width, height)}
    <g>${outcrops}${stationDock(station.x, station.y)}</g>
    <g data-contacts="" clip-path="url(#${id}-clip)"></g>`;
  const plate = {
    level, station, rocks,
    contacts: svg.querySelector('[data-contacts]'),
    dock: svg.querySelector('[data-dock]'),
  };
  charts.set(svg, plate);
  return plate;
}

function sonar(state) {
  const tiles = [];
  state.level.rows.forEach((row, j) => [...row].forEach((_, i) => {
    if (Math.abs(i + 1 - state.x) + Math.abs(j + 1 - state.y) <= 3) {
      tiles.push(`M${i * CELL} ${j * CELL}h${CELL}v${CELL}h-${CELL}z`);
    }
  }));
  return `<path class="chart-pulse" d="${tiles.join('')}" fill="#8decce" fill-opacity=".13"
    stroke="#8edac6" stroke-opacity=".44" stroke-width="1"/>`;
}

function craft(state, docked) {
  const { x, y, towing, path } = state;
  let facing = 1;
  for (let i = path.length - 1; i > 0; i--) {
    if (path[i].x !== path[i - 1].x) {
      facing = Math.sign(path[i].x - path[i - 1].x);
      break;
    }
  }
  const trailer = towing ? `<g transform="translate(-21 10) scale(.48)">${symbols.capsule}</g>
    <path d="m-13 9 6-5" fill="none" stroke="#f9d28f" stroke-width="1.7"/>` : '';
  const brackets = docked ? '' : `<path d="M-30-13v-9h10m40 0h10v9m0 26v9H20m-40 0h-10v-9"
    fill="none" stroke="#ffd792" stroke-width="1.5" opacity=".85"/>`;
  return `<g transform="translate(${center(x)} ${center(y) + (docked ? 13 : 0)}) scale(${docked ? '.82' : '1'})">
    <rect x="-32" y="-25" width="64" height="50" rx="13" fill="#10373e" opacity=".48"/>
    ${brackets}<g transform="scale(${facing} 1)">${trailer}
    <g transform="translate(${towing ? 7 : 0} ${towing ? -4 : 0}) scale(${towing ? '.83' : '1'})">${symbols.sub}</g>
    </g></g>`;
}

export function renderChart(svg, state, { scan = false } = {}) {
  let plate = charts.get(svg);
  if (plate?.level !== state.level) plate = makePlate(svg, state.level);
  const items = state.discovered.map(({ x, y, type }) =>
    `<g transform="translate(${center(x)} ${center(y)})"><title>${type === 'bottle' ? 'Баллон' : 'Капсула'} (${x}, ${y})</title>
      <circle r="25" fill="#163f43" stroke="#e6af70" stroke-opacity=".8" stroke-width="1.3" stroke-dasharray="3 5"/>${symbols[type]}</g>`).join('');
  const points = state.path.map(({ x, y }) => `${center(x)},${center(y)}`).join(' ');
  const trail = state.path.length > 1 ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="${points}" stroke="#092f37" stroke-width="4.7" opacity=".7"/>
    <polyline points="${points}" stroke="#a2dfc7" stroke-width="2.6" stroke-dasharray="4 6"/></g>` : '';
  const docked = state.x === plate.station.x && state.y === plate.station.y;
  plate.dock.setAttribute('transform', docked ? 'translate(0 -12) scale(.74)' : 'scale(1)');
  plate.contacts.innerHTML = `${scan ? sonar(state) : ''}${trail}${items}${craft(state, docked)}`;
  const contacts = state.discovered.map(({ x, y, type }) => `${type === 'bottle' ? 'баллон' : 'капсула'} (${x}, ${y})`);
  const obstacles = plate.rocks.map(({ x, y }) => `(${x}, ${y})`).join(', ');
  svg.setAttribute('aria-label', `Карта сектора «${state.level.name}». Аппарат (${state.x}, ${state.y}). Станция (${plate.station.x}, ${plate.station.y}). Скалы ${obstacles}. ${contacts.length ? 'Обнаружены ' + contacts.join(', ') + '.' : 'Обнаруженных объектов нет.'}`);
}
