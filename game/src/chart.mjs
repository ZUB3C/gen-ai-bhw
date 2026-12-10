import { scanRadius } from './rules.mjs';

// Terrain and relief are sampled once when a sector opens.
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
      <g class="chart-propeller"><path d="M-30-1q-4-8 0-10 4 0 1 9m0 2q4 8 0 10-4 1-1-9" fill="#d6b582"/>
        <circle cx="-29" r="1.7" fill="#ffedb5"/></g>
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
  const phase = Number.isFinite(level.seed) ? (level.seed >>> 0) % 360 * Math.PI / 180
    : ({ training: 0, survey: 1.8, deep: 3.1 }[level.id] ?? 0);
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

function reliefImage(samples) {
  // Encode the calculated colors directly as a top-down, 24-bit BMP.
  const width = samples[0].length, height = samples.length;
  const rowBytes = Math.ceil(width * 3 / 4) * 4; // BMP rows are padded to four bytes.
  const pixelOffset = 14 + 40; // File header and BITMAPINFOHEADER.
  const bytes = new Uint8ClampedArray(pixelOffset + rowBytes * height);
  const header = new DataView(bytes.buffer);
  bytes.set([0x42, 0x4d]); // BM
  header.setUint32(2, bytes.length, true);
  header.setUint32(10, pixelOffset, true);
  header.setUint32(14, 40, true);
  header.setInt32(18, width, true);
  header.setInt32(22, -height, true);
  header.setUint16(26, 1, true); // One color plane.
  header.setUint16(28, 24, true);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const altitude = samples[j][i];
      const dx = altitude - samples[j][Math.max(0, i - 1)];
      const dy = altitude - samples[Math.max(0, j - 1)][i];
      // A low sun from the north-west separates trench walls from shoal tops.
      const shade = Math.max(-16, Math.min(24, (dx + dy) * 22));
      const depth = Math.max(0, Math.min(1, (altitude + 6) / 16));
      const p = pixelOffset + j * rowBytes + i * 3;
      bytes[p] = 55 + 37 * depth + shade * .85; // Blue, green, red.
      bytes[p + 1] = 42 + 48 * depth + shade;
      bytes[p + 2] = 6 + 25 * depth + shade * .7;
    }
  }
  return 'data:image/bmp;base64,' + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
}

function terrain(elevation, width, height) {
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
  return `<image href="${reliefImage(samples)}" width="${width}" height="${height}" preserveAspectRatio="none"/>${markup}`;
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

function seafloorLife(level, rocks, width, height) {
  const turn = (level.seed ?? level.depth) >>> 0;
  // Anchor sea fans to actual outcrops. The fish follow a depth contour.
  const fans = rocks.filter((_, i) => (i + turn) % Math.max(2, Math.ceil(rocks.length / 7)) === 0)
    .map(({ x, y }, index) => `<g transform="translate(${center(x) + (index % 2 ? -22 : 19)} ${center(y) + 23})
        rotate(${index % 2 ? -12 : 16}) scale(${index % 2 ? '.76' : '.9'})">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 5Q-1-12-6-25M-1-3q-11-3-14-14m12 7q7-4 9-15m-8 21q14-2 20-14"
          stroke="#153e44" stroke-width="5"/>
        <path d="M0 5Q-1-12-6-25M-1-3q-11-3-14-14m12 7q7-4 9-15m-8 21q14-2 20-14"
          stroke="#63a788" stroke-width="2.1"/>
        <path d="m-5-18-6-8m7 12 3-10m-11 13-8-4m9 4-1-9m15 2 5-6m-5 6-1-9m10 16 6-4m-8 6 1-9m-21 1-7-1"
          stroke="#7fb898" stroke-width="1.35"/>
      </g></g>`).join('');
  const schools = [[.27, .25], [.72, .77], [.90, .36]].map(([x, y], index) => {
    const fish = [[0,0,1], [-12,8,.74], [-24,1,.82], [-28,13,.58], [10,9,.6], [-47,5,.55]];
    const shift = (turn % 29 - 14) * (index + 1);
    return `<g transform="translate(${fixed(x * width + shift)} ${fixed(y * height)}) rotate(${index % 2 ? 12 : -17})"
      fill="#93c6b9" opacity=".49">${fish.map(([x, y, size]) =>
        `<path transform="translate(${x} ${y}) scale(${size})" d="M8 0Q3-4-3-1l-4-2 1 6 3-2Q2 4 8 0Z"/>`).join('')}</g>`;
  }).join('');
  return `<g aria-hidden="true">${schools}${fans}</g>`;
}

const chartStyles = `
  @media(max-width:600px){.chart-axis{font-size:22px}}
  .chart-bubble{opacity:.48}
  @media(prefers-reduced-motion:no-preference){
    .chart-moving{transition:transform 230ms cubic-bezier(.22,.77,.36,1)}
    .chart-piloted .chart-bob{animation:bathy-bob 3.6s ease-in-out infinite}
    .chart-piloted .chart-propeller{animation:bathy-spin .36s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
    .chart-piloted .chart-bubble{animation:bathy-bubble 2.7s ease-out infinite}
    .chart-piloted .chart-bubble:nth-child(2){animation-delay:-.9s}
    .chart-piloted .chart-bubble:nth-child(3){animation-delay:-1.8s}
    .chart-scan-wave{animation:bathy-wave 1.15s cubic-bezier(.16,.65,.25,1) both;transform-origin:0 0}
    .chart-echo{animation:bathy-echo 1.45s ease-out both}
    .chart-pickup-ring{animation:bathy-flare .9s ease-out both;transform-origin:0 0}
    .chart-pickup-tag{animation:bathy-tag 1.5s ease-out both}
    @keyframes bathy-bob{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-2px) rotate(1.1deg)}}
    @keyframes bathy-spin{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.18)}}
    @keyframes bathy-bubble{0%{opacity:0;transform:translate(0,0) scale(.65)}17%{opacity:.7}100%{opacity:0;transform:translate(-23px,-18px)}}
    @keyframes bathy-wave{0%{transform:scale(.035);opacity:.95}80%{opacity:.85}100%{transform:scale(1);opacity:0}}
    @keyframes bathy-echo{0%{opacity:.3}18%{opacity:1}68%{opacity:.8}100%{opacity:0}}
    @keyframes bathy-flare{from{transform:scale(.35);opacity:1}to{transform:scale(1.3);opacity:0}}
    @keyframes bathy-tag{0%{opacity:0;transform:translateY(7px)}22%,76%{opacity:1}100%{opacity:0;transform:translateY(-6px)}}
  }`;

function makePlate(svg, level) {
  const id = `bathy-${++nextId}`;
  const width = level.rows[0].length * CELL, height = level.rows.length * CELL;
  const rocks = [];
  const supplies = [];
  let station;
  level.rows.forEach((row, j) => [...row].forEach((cell, i) => {
    const xy = { x: i + 1, y: j + 1 };
    if (cell === '#') rocks.push(xy);
    if (cell === 'S') station = xy;
    if (cell === 'B' || cell === 'C') supplies.push({ ...xy, type: cell === 'B' ? 'bottle' : 'capsule' });
  }));
  const elevation = bathymetry(level, rocks);
  const outcrops = rocks.map(({ x, y }) => `<g transform="translate(${center(x)} ${center(y)})">
    <title>Скала (${x}, ${y})</title>${rock((x * 19 + y * 7) % 47 - 23, (x + y) % 2 === 0)}</g>`).join('');
  const soundings = [[.035,.15], [.29,.54], [.475,.16], [.675,.74], [.875,.36], [.91,.94]]
    .map(([x, y]) => [x * width / CELL, y * height / CELL])
    .filter(([x, y]) => !['S', '#'].includes(level.rows[Math.floor(y)][Math.floor(x)]))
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
      <linearGradient id="${id}-headlight" x1="0" x2="1" y1="0" y2="0">
        <stop stop-color="#fff1ab" stop-opacity=".72"/><stop offset=".24" stop-color="#f2eca1" stop-opacity=".37"/>
        <stop offset=".72" stop-color="#c6efc2" stop-opacity=".12"/><stop offset="1" stop-color="#a3e6c2" stop-opacity="0"/>
      </linearGradient>
      <pattern id="${id}-silt" patternUnits="userSpaceOnUse" width="29" height="31">
        <path d="M2 1v.7m11 8v.9m9 14v.9m-17-5v.6m4 10v.7m18-24v.8" stroke="#b2ccc0" stroke-width=".9" opacity=".32"/>
      </pattern>
    </defs>
    <style>${chartStyles}</style>
    <rect x="-36" y="-28" width="${width + 48}" height="${height + 40}" fill="#0b3039"/>
    <g clip-path="url(#${id}-clip)">
      <rect width="${width}" height="${height}" fill="url(#${id}-water)"/>
      ${terrain(elevation, width, height)}
      <rect width="${width}" height="${height}" fill="url(#${id}-silt)"/>
      ${seafloorLife(level, rocks, width, height)}
      <g text-anchor="middle" fill="#8bb5a8" opacity=".63" font-family="ui-monospace, monospace"
        font-size="10.5" font-style="italic" paint-order="stroke" stroke="#163f45" stroke-width="3">${soundings}</g>
    </g>
    ${gridAndFrame(width, height)}
    <g>${outcrops}${stationDock(station.x, station.y)}</g>
    <g clip-path="url(#${id}-clip)">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <polyline data-guide="" stroke="#092f37" stroke-width="4.7" opacity=".7"/>
        <polyline data-trail="" stroke="#b1efce" stroke-width="2.9" stroke-dasharray="4 6"/>
      </g>
      <g data-items=""></g><g data-sonar=""></g>
      <g data-carrier="">${craft(id)}</g>
      <g data-pickups="" pointer-events="none"></g>
    </g>`;
  const plate = {
    id, level, station, supplies,
    obstacles: rocks.map(({ x, y }) => `(${x}, ${y})`).join(', '),
  };
  for (const part of ['dock','guide','trail','items','sonar','carrier','heading','gear','tow','hull','brackets','pickups']) {
    plate[part] = svg.querySelector(`[data-${part}]`);
  }
  charts.set(svg, plate);
  return plate;
}

function sonar(state) {
  const radius = scanRadius(state.level);
  const left = [], right = [];
  for (let row = -radius; row <= radius; row++) {
    const halfWidth = (radius - Math.abs(row) + .5) * CELL;
    const top = (row - .5) * CELL;
    left.push(`${-halfWidth} ${top}`, `${-halfWidth} ${top + CELL}`);
    right.push(`${halfWidth} ${top}`, `${halfWidth} ${top + CELL}`);
  }
  const boundary = `M${left.join('L')}L${right.reverse().join('L')}Z`;
  const reach = (radius + 1) * CELL;
  const wave = `M0 ${-reach}L${reach} 0 0 ${reach} ${-reach} 0Z`;
  const clipId = `ping-${++nextId}`;
  return `<g transform="translate(${center(state.x)} ${center(state.y)})" class="chart-echo" aria-hidden="true">
    <defs><clipPath id="${clipId}"><path d="${boundary}"/></clipPath></defs>
    <path d="${boundary}" fill="#8ef5d9" fill-opacity=".13" stroke="#a5f3d8" stroke-width="2" stroke-dasharray="8 5"/>
    <g clip-path="url(#${clipId})"><g class="chart-scan-wave" stroke-linejoin="round">
      <path d="${wave}" fill="none" stroke="#8bf7d4" stroke-opacity=".32" stroke-width="18"/>
      <path d="${wave}" fill="none" stroke="#c4ffe3" stroke-width="3"/>
    </g></g></g>`;
}

function pickupSignal(state, kind) {
  const bottle = kind === 'bottle';
  const color = bottle ? '#a9ffe3' : '#ffdd8f';
  // Keep the confirmation plate inside the sea even at the edge of a sector.
  const labelX = state.x === 1 ? 16 : state.x === state.level.rows[0].length ? -16 : 0;
  const labelY = state.y === 1 ? 36 : -35;
  return `<g transform="translate(${center(state.x)} ${center(state.y)})" aria-hidden="true">
    <g class="chart-pickup-ring" fill="none" stroke="${color}">
      <circle r="34" stroke-width="2"/><circle r="39" stroke-opacity=".58" stroke-dasharray="5 8"/>
      <path d="M0-45v-6m45 51h6M0 45v6m-45-51h-6" stroke-width="2.4"/>
    </g>
    <g transform="translate(${labelX} ${labelY})"><g class="chart-pickup-tag">
      <rect x="-43" y="-10" width="86" height="20" rx="4" fill="#092e36" stroke="${color}"/>
      <text text-anchor="middle" dominant-baseline="central" fill="${color}" font-family="system-ui,sans-serif"
        font-size="11" letter-spacing=".75" font-weight="700">${bottle ? 'ВОЗДУХ ↑' : 'НА БУКСИРЕ'}</text>
    </g></g></g>`;
}

function craft(id) {
  return `<g data-gear="">
    <ellipse cy="6" rx="28" ry="12" fill="#082a32" fill-opacity=".53"/>
    <path data-brackets="" d="M-31-13v-10h10m42 0h10v10m0 26v10H21m-42 0h-10v-10"
      fill="none" stroke="#ffda96" stroke-width="1.7" opacity=".9"/>
    <g data-heading=""><g class="chart-bob">
      <g data-tow=""><path d="m-23 10 17-7" fill="none" stroke="#ffe0a3" stroke-width="1.6"/>
        <g transform="translate(-25 12) scale(.5)">${symbols.capsule}</g></g>
      <g data-hull="">
        <path d="M23-1 143-39q14 39 0 76L23 2Z" fill="url(#${id}-headlight)"/>
        <path d="m22-1 101-14v29L22 2Z" fill="url(#${id}-headlight)" opacity=".57"/>
        <g fill="none" stroke="#b4e9ce" stroke-width="1.45">
          <circle class="chart-bubble" cx="-32" cy="0" r="2.1"/>
          <circle class="chart-bubble" cx="-39" cy="-4" r="3"/>
          <circle class="chart-bubble" cx="-35" cy="3" r="1.6"/>
        </g>
        ${symbols.sub}
      </g>
    </g></g></g>`;
}

function updateCraft(plate, state) {
  const { x, y, path, towing } = state;
  const docked = x === plate.station.x && y === plate.station.y;
  const previousPosition = path[path.length - 2];
  if (!state.turn || !plate.state) {
    const row = state.level.rows[y - 1];
    plate.facing = row[x] && row[x] !== '#' ? 1 : -1;
  }
  if (previousPosition && x !== previousPosition.x) plate.facing = Math.sign(x - previousPosition.x);
  const pitch = !docked && previousPosition ? Math.sign(y - previousPosition.y) * 90 : 0;
  plate.dock.setAttribute('transform', docked ? 'translate(0 -12) scale(.74)' : 'scale(1)');
  plate.carrier.setAttribute('class', [
    state.turn && plate.state ? 'chart-moving' : '',
    state.status === 'playing' ? 'chart-piloted' : '',
  ].join(' '));
  const px = center(x), py = center(y) + (docked ? 13 : 0);
  plate.carrier.style.transform = `translate(${px}px, ${py}px)`;
  plate.gear.setAttribute('transform', docked ? 'scale(.82)' : 'scale(1)');
  plate.brackets.setAttribute('display', docked ? 'none' : 'inline');
  plate.heading.setAttribute('transform', `scale(${plate.facing} 1) rotate(${pitch})`);
  plate.tow.setAttribute('display', towing ? 'inline' : 'none');
  plate.hull.setAttribute('transform', towing ? 'translate(7 -4) scale(.84)' : 'scale(1)');
}

function showEffect(layer, markup, duration) {
  layer.insertAdjacentHTML('beforeend', markup);
  const event = layer.lastElementChild;
  // The timeout only clears feedback, including in reduced-motion mode.
  setTimeout(() => event.remove(), duration);
}

function updateItems(plate, state) {
  const final = state.status !== 'playing';
  const visible = final ? plate.supplies : state.discovered;
  const descriptions = [];
  plate.items.innerHTML = visible.map(({ x, y, type }) => {
    const collected = final && !state.remaining.some(item => item.x === x && item.y === y);
    const label = (type === 'bottle' ? 'Баллон' : 'Капсула') + ` (${x}, ${y})`;
    const description = final ? label + (collected ? ' — взято' : ' — осталось') : label;
    descriptions.push(description);
    // A last-air pickup can strand the craft on top of the resource it just collected.
    const corner = final && x === state.x && y === state.y;
    const transform = `translate(${center(x)} ${center(y)})` + (corner ? ' translate(22 -23) scale(.68)' : '');
    const marker = final ? '' : '<circle r="25" fill="#163f43" stroke="#f0b77c" stroke-width="1.5" stroke-dasharray="3 5"/>';
    return `<g transform="${transform}" opacity="${collected ? .42 : 1}" data-item="${type}" data-collected="${collected}"><title>${description}</title>${marker}${symbols[type]}</g>`;
  }).join('');
  if (final) plate.contacts = 'Итог рейса. ' + descriptions.join(', ') + '.';
  else plate.contacts = visible.length ? 'Обнаружены ' + descriptions.join(', ') + '.' : 'Обнаруженных объектов нет.';
}

export function renderChart(svg, state, { scan = false, pickup } = {}) {
  let plate = charts.get(svg);
  if (plate?.level !== state.level) plate = makePlate(svg, state.level);
  if (plate.state === state && !scan && !pickup) return;
  if (!state.turn || state.status !== 'playing') {
    plate.sonar.replaceChildren();
    plate.pickups.replaceChildren();
  }
  if (plate.state?.discovered !== state.discovered || plate.state?.status !== state.status) updateItems(plate, state);
  if (plate.state?.path !== state.path) {
    const points = state.path.map(({ x, y }) => `${center(x)},${center(y)}`).join(' ');
    plate.guide.setAttribute('points', points);
    plate.trail.setAttribute('points', points);
  }
  updateCraft(plate, state);
  if (state.status === 'playing') {
    if (scan) showEffect(plate.sonar, sonar(state), 1450);
    if (pickup === 'bottle' || pickup === 'capsule') showEffect(plate.pickups, pickupSignal(state, pickup), 1500);
  }
  svg.setAttribute('aria-label', `Карта сектора «${state.level.name}». Аппарат (${state.x}, ${state.y}). Станция (${plate.station.x}, ${plate.station.y}). Скалы ${plate.obstacles}. ${plate.contacts}`);
  plate.state = state;
}
