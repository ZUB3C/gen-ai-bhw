import { levels } from './level.mjs';
import { applyCommand, createState, scanRadius } from './rules.mjs';
import { renderChart, renderLegendIcon } from './chart.mjs';

import { generateLevel } from './generator.mjs';
import { createProfile } from './profile.mjs';
import { createAudio } from './audio.mjs';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const format = number => String(number).padStart(2, '0');
const difficulty = { training: 'Учебное', survey: 'Проверочное', deep: 'Итоговое' };
const arrowCommands = new Map([['ArrowUp', 'U'], ['ArrowDown', 'D'], ['ArrowLeft', 'L'], ['ArrowRight', 'R']]);
const letterCommands = new Map([
  ['w', 'U'], ['ц', 'U'], ['a', 'L'], ['ф', 'L'],
  ['s', 'D'], ['ы', 'D'], ['d', 'R'], ['в', 'R'], ['e', '?'], ['у', '?'],
]);
const pilots = all('[data-command]');
const dives = new Map();
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const profile = createProfile(storage);
const Audio = window.AudioContext || window.webkitAudioContext;
let muted = false;
try { muted = storage?.getItem('obratny-kurs.muted') === 'true'; } catch { /* session only */ }
const sound = createAudio(Audio, !muted);
const statsDialog = $('#stats-dialog');
const isExpedition = level => Number.isInteger(level.seed);

function readSeed(text) {
  const value = String(text ?? '').trim();
  return /^\d{1,10}$/.test(value) && Number(value) <= 0xffffffff ? Number(value) : null;
}

function randomSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

const launchURL = new URL(location.href);
const launchSeed = readSeed(launchURL.searchParams.get('seed'));
const fixedStart = levels.find(level => level.id === launchURL.searchParams.get('mission'));
const firstLevel = launchSeed !== null ? generateLevel(launchSeed) : fixedStart ?? generateLevel(randomSeed());
let latestExpedition = isExpedition(firstLevel) ? firstLevel : null;
function setLevelURL(level) {
  const url = new URL(location.href);
  url.searchParams.delete('seed');
  url.searchParams.delete('mission');
  if (isExpedition(level)) url.searchParams.set('seed', level.seed);
  else url.searchParams.set('mission', level.id);
  window.history.replaceState(null, '', url);
}
const chart = $('#chart');
const missions = $('#missions');
const help = $('#help-dialog');
let state = createState(firstLevel);
setLevelURL(firstLevel);
let history = [];
let expanded = false;
let showOutcome = true;


function setIcon(svg, name) {
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', './assets/instruments.svg#' + name);
  svg.setAttribute('viewBox', name === 'brand' ? '0 0 36 36' : '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.replaceChildren(use);
}
for (const svg of all('[data-icon]')) setIcon(svg, svg.dataset.icon);
for (const svg of all('[data-symbol]')) renderLegendIcon(svg, svg.dataset.symbol);

function renderSound() {
  const toggle = $('#sound');
  toggle.hidden = !Audio;
  toggle.setAttribute('aria-pressed', String(sound.enabled));
  toggle.title = sound.enabled ? 'Выключить звук' : 'Включить звук';
  setIcon(toggle.querySelector('svg'), sound.enabled ? 'volume' : 'mute');
}
$('#sound').addEventListener('click', () => {
  sound.setEnabled(!sound.enabled);
  try { storage?.setItem('obratny-kurs.muted', String(!sound.enabled)); } catch { /* session only */ }
  if (sound.enabled) sound.play({ command: '?' });
  renderSound();
});
renderSound();

function meter(selector, total, value) {
  const bar = $(selector);
  if (bar.childElementCount !== total) {
    bar.replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
  }
  [...bar.children].forEach((segment, index) => segment.classList.toggle('filled', index < value));
}

function renderLog(feedback = '') {
  $('#log-turn').textContent = 'Ход ' + format(state.turn);
  $('#last-action').textContent = feedback || state.lastAction;
  $('#log-toggle').hidden = !history.length;
  $('#log-toggle').textContent = expanded ? 'Свернуть' : 'Все записи';
  $('#log-toggle').setAttribute('aria-expanded', String(expanded));
  const older = $('#older-log');
  older.hidden = !expanded;
  older.replaceChildren();
  if (expanded) {
    for (const entry of [...history].reverse()) {
      const li = document.createElement('li');
      const stamp = document.createElement('span');
      stamp.className = 'log-stamp';
      stamp.textContent = 'Ход ' + format(entry.turn);
      li.append(stamp, document.createTextNode(entry.message));
      older.append(li);
    }
  }
}

function updateOutcome() {
  const over = state.status !== 'playing';
  document.body.dataset.status = state.status;
  $('#end-legend').hidden = !over;
  $('#outcome').hidden = !over || !showOutcome;
  $('#result-summary').hidden = !over || showOutcome;
  if (!over) return;
  const won = state.status === 'won';
  $('#outcome-title').textContent = won ? 'Капсула доставлена на станцию' : 'Воздуха недостаточно для следующего хода';
  $('#outcome').dataset.result = state.status;
  $('#outcome-kicker').textContent = won ? 'Стыковка завершена' : 'Аварийное прекращение рейса';
  $('#outcome-detail').textContent = won ? 'Спасательный отсек принят. Экипаж на борту станции.'
    : 'Остаток воздуха: ' + state.air + '. Для следующего манёвра нужно ' + (state.towing ? '2 единицы.' : '1 единица.');
  const stats = profile.stats();
  const cleared = won && !isExpedition(state.level) && levels.every(level => stats.bestByLevel[level.id]);
  $('#outcome-meta').textContent = 'Ход ' + state.turn + (won ? ' · Воздух ' + state.air + ' / ' + state.level.maxAir
    : ' · Клетка (' + state.x + ', ' + state.y + ')') + (cleared ? ' · Все 3 экипажа спасены' : '');
  $('#advance').textContent = won
    ? (isExpedition(state.level) ? 'Новая экспедиция' : levels.indexOf(state.level) < levels.length - 1 ? 'Следующее погружение' : 'Выбрать погружение')
    : 'Повторить рейс';
  setIcon($('#outcome-icon'), won ? 'flag' : 'alert');
}

function missionBriefing() {
  if (state.status === 'won') return 'Экипаж в безопасности. В бортовом журнале сохранены все команды этого рейса.';
  if (state.status === 'lost') return 'Рейс завершён. Изучите пройденный путь и выберите, где заправиться при следующей попытке.';
  if (state.towing) return 'Возвращайтесь на станцию с капсулой. Теперь и шаг, и поиск расходуют по две единицы воздуха.';
  const target = state.discovered.find(item => item.type === 'capsule');
  if (target) return 'Капсула обнаружена в клетке (' + target.x + ', ' + target.y + '). Войдите в неё, чтобы взять экипаж на буксир.';
  return state.level.briefing;
}

function renderBookmark() {
  const button = $('#save-current');
  button.hidden = !isExpedition(state.level);
  if (button.hidden) return;
  const saved = profile.seeds().includes(state.level.seed);
  button.setAttribute('aria-pressed', String(saved));
  button.setAttribute('aria-label', saved ? 'Убрать карту из сохранённых' : 'Сохранить карту по сиду');
  button.title = saved ? 'Убрать карту из сохранённых' : 'Сохранить карту по сиду';
  button.querySelector('span').textContent = 'Сид ' + state.level.seed + (saved ? ' · Сохранён' : ' · Сохранить');
}

function renderHydrophone() {
  const panel = $('#hydrophone');
  panel.hidden = !isExpedition(state.level);
  if (panel.hidden) return;
  const target = state.towing ? state.path[0] : state.remaining.find(item => item.type === 'capsule');
  const distance = Math.abs(state.x - target.x) + Math.abs(state.y - target.y);
  const band = distance <= 2 ? 3 : distance <= 5 ? 2 : distance <= 9 ? 1 : 0;
  $('#beacon-name').textContent = state.towing ? 'Маяк станции' : 'Маяк капсулы';
  $('#signal-strength').textContent = ['Слабый сигнал', 'Устойчивый сигнал', 'Сильный сигнал', 'Маяк рядом'][band];
  const points = [];
  for (let x = 0; x <= 130; x += 2) {
    const pulse = Math.sin(x * .76) * Math.pow(Math.cos(x * .049), 8);
    points.push((x ? 'L' : 'M') + x + ' ' + (17 + (band + 1) * 3.6 * pulse).toFixed(1));
  }
  $('#signal-wave').setAttribute('d', points.join(' '));
}

function render(scan = false, pickup) {
  const level = state.level;
  const generated = isExpedition(level);
  $('#dive-number').textContent = generated ? 'Экспедиция' : 'Погружение ' + format(levels.indexOf(level) + 1) + ' / ' + format(levels.length);
  $('#difficulty').textContent = generated ? 'Свободный поиск' : difficulty[level.id];
  $('#range-description').textContent = scanRadius(level) === 2 ? 'двух клеток' : 'трёх клеток';
  renderBookmark();
  renderHydrophone();
  $('#mission-name').textContent = level.name;
  $('#briefing').textContent = missionBriefing();
  $('#depth').textContent = level.depth.toLocaleString('ru-RU') + ' м';
  $('#turn').textContent = format(state.turn);
  $('#air').textContent = state.air;
  $('#air-max').textContent = level.maxAir;
  $('#charge').textContent = state.charges;
  $('#charge-max').textContent = level.maxCharges;
  meter('#air-bar', level.maxAir, state.air);
  meter('#charge-bar', level.maxCharges, state.charges);
  $('#air-bar').classList.toggle('low', state.air <= (state.towing ? 4 : 2));
  $('#tow').textContent = state.status === 'won' ? 'Доставлена' : state.towing ? 'На буксире' : 'Без капсулы';
  $('#tow').classList.toggle('active', state.towing);
  $('#position').textContent = 'Клетка ' + format(state.x) + ' / ' + format(state.y);
  for (const button of pilots) {
    button.disabled = state.status !== 'playing' || (button.dataset.command === '?' && !state.charges);
  }
  renderChart(chart, state, { scan, pickup });
  renderLog();
  updateOutcome();
}

function dispatch(cmd) {
  const before = state;
  const next = applyCommand(before, cmd);
  if (next === state) {
    if (state.status === 'playing') {
      if (cmd === '?') renderLog('Заряд гидролокатора исчерпан. Движение доступно.');
      else renderLog('Проход закрыт. Выберите другое направление.');
    }
    return;
  }
  if (cmd === 'restart') {
    history = [];
    expanded = false;
  } else {
    history.push({ turn: state.turn, message: state.lastAction });
  }
  state = next;
  if (state.status !== 'playing') profile.recordResult(state.level, state);
  const pickup = next.remaining.length < before.remaining.length
    ? before.remaining.find(item => item.x === next.x && item.y === next.y)?.type : undefined;
  showOutcome = true;
  render(cmd === '?', pickup);
  if (cmd !== 'restart') sound.play({ command: cmd, pickup, towing: before.towing, status: state.status,
    contact: next.discovered.length > before.discovered.length });
  if (state.status !== 'playing') $('#outcome-title').focus();
}

function selectLevel(level) {
  if (level.id !== state.level.id) {
    // Keep the campaign and the last expedition in progress in this tab.
    if (isExpedition(level) && latestExpedition && latestExpedition.id !== level.id) dives.delete(latestExpedition.id);
    if (!isExpedition(state.level) || !isExpedition(level)) dives.set(state.level.id, { state, history });
    const saved = dives.get(level.id);
    state = saved?.state ?? createState(level);
    history = saved?.history ?? [];
    expanded = false;
    if (isExpedition(level)) latestExpedition = state.level;
    setLevelURL(state.level);
  }
  showOutcome = true;
  render();
  chart.focus({ preventScroll: true });
}

function openMissions() {
  const best = profile.stats().bestByLevel;
  const choices = levels.map((level, index) => {
    const button = document.createElement('button');
    button.className = 'level-choice';
    button.dataset.level = level.id;
    button.setAttribute('aria-current', String(level === state.level));
    const number = document.createElement('span');
    number.className = 'level-number';
    number.textContent = format(index + 1);
    const name = document.createElement('strong');
    name.className = 'level-name';
    name.textContent = level.name;
    const meta = document.createElement('span');
    meta.className = 'level-meta';
    meta.textContent = difficulty[level.id] + ' · ' + level.depth + ' м';
    if (best[level.id]) meta.textContent += ' · Лучший рейс: ' + best[level.id] + ' ход.';
    const body = document.createElement('span');
    body.append(name, meta);
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('class', 'icon');
    setIcon(arrow, Boolean(best[level.id]) ? 'check' : 'right');
    button.append(number, body, arrow);
    button.addEventListener('click', () => { missions.close(); selectLevel(level); });
    return button;
  });
  $('#level-list').replaceChildren(...choices);
  renderSavedSeeds();
  $('#seed-error').hidden = true;
  $('#seed-input').removeAttribute('aria-invalid');
  $('#seed-input').value = '';
  $('#return-expedition').hidden = !latestExpedition || isExpedition(state.level);
  if (latestExpedition) $('#return-expedition').textContent = 'Вернуться в экспедицию · ' + latestExpedition.name;
  missions.showModal();
  (missions.querySelector('[aria-current="true"]') ?? $('#random-level')).focus();
}

function storageNotes() {
  for (const note of all('.storage-note')) note.hidden = profile.persistent();
}

function renderSavedSeeds() {
  const seeds = profile.seeds();
  $('#saved-section').hidden = seeds.length === 0;
  const rows = seeds.map(seed => {
    const row = document.createElement('li');
    const open = document.createElement('button');
    open.className = 'saved-open';
    open.textContent = 'Сид ' + seed;
    open.addEventListener('click', () => { missions.close(); selectLevel(generateLevel(seed)); });
    const remove = document.createElement('button');
    remove.className = 'remove-seed';
    remove.textContent = 'Убрать';
    remove.setAttribute('aria-label', 'Убрать сид ' + seed);
    remove.addEventListener('click', () => {
      profile.removeSeed(seed);
      renderSavedSeeds();
      renderBookmark();
      ($('#saved-list button') ?? $('#random-level')).focus();
    });
    row.append(open, remove);
    return row;
  });
  $('#saved-list').replaceChildren(...rows);
  storageNotes();
}

$('#save-current').addEventListener('click', () => {
  if (!isExpedition(state.level)) return;
  const seed = state.level.seed;
  if (profile.seeds().includes(seed)) profile.removeSeed(seed);
  else profile.saveSeed(seed);
  renderBookmark();
  renderLog(profile.persistent() ? $('#save-current').getAttribute('aria-pressed') === 'true'
    ? 'Карта сохранена. Она доступна в списке погружений.' : 'Карта убрана из сохранённых.'
    : 'Хранилище недоступно. Скопируйте ссылку или запишите сид ' + seed + '.');
});

$('#random-level').addEventListener('click', () => { missions.close(); selectLevel(generateLevel(randomSeed())); });
$('#return-expedition').addEventListener('click', () => { missions.close(); selectLevel(latestExpedition); });
$('#seed-form').addEventListener('submit', event => {
  event.preventDefault();
  const seed = readSeed($('#seed-input').value);
  if (seed === null) {
    $('#seed-error').hidden = false;
    $('#seed-input').setAttribute('aria-invalid', 'true');
    $('#seed-input').focus();
    return;
  }
  missions.close();
  selectLevel(generateLevel(seed));
});

function renderStats() {
  const stats = profile.stats();
  $('#stats-played').textContent = stats.played;
  $('#stats-won').textContent = stats.won;
  $('#stats-lost').textContent = stats.lost;
  const entries = Object.entries(stats.bestByLevel);
  $('#stats-empty').hidden = entries.length > 0;
  $('#best-list').replaceChildren(...entries.sort((a, b) => a[1] - b[1]).map(([id, turns]) => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    const fixed = levels.find(level => level.id === id);
    name.textContent = fixed?.name ?? 'Экспедиция · ' + id.replace(/^expedition-/, '');
    const record = document.createElement('strong');
    record.textContent = 'Ход ' + turns;
    row.append(name, record);
    return row;
  }));
  $('#reset-stats').hidden = stats.played === 0 || !$('#confirm-stats').hidden;
  storageNotes();
}

$('#open-stats').addEventListener('click', () => {
  $('#confirm-stats').hidden = true;
  renderStats();
  statsDialog.showModal();
});
$('#reset-stats').addEventListener('click', () => {
  $('#confirm-stats').hidden = false;
  $('#reset-stats').hidden = true;
  $('#cancel-reset').focus();
});
$('#cancel-reset').addEventListener('click', () => {
  $('#confirm-stats').hidden = true;
  renderStats();
  $('#reset-stats').focus();
});
$('#confirm-reset').addEventListener('click', () => {
  profile.clearStats();
  $('#confirm-stats').hidden = true;
  renderStats();
  updateOutcome();
  statsDialog.querySelector('[data-close]').focus();
});
window.addEventListener('storage', () => {
  renderBookmark();
  if (missions.open) renderSavedSeeds();
  if (statsDialog.open) renderStats();
});

for (const button of pilots) button.addEventListener('click', event => {
  dispatch(button.dataset.command);
  if (event.detail > 0 && state.status === 'playing') chart.focus({ preventScroll: true });
});
$('#choose-level').addEventListener('click', openMissions);
function openHelp() {
  help.querySelector('details').open = false;
  help.showModal();
  help.scrollTop = 0;
  help.querySelector('.help-body').scrollTop = 0;
}
$('#help').addEventListener('click', openHelp);
help.addEventListener('close', () => profile.completeTutorial());
for (const close of all('[data-close]')) close.addEventListener('click', () => close.closest('dialog').close());
for (const dialog of [missions, help, statsDialog]) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
$('#log-toggle').addEventListener('click', () => { expanded = !expanded; renderLog(); });
$('#restart').addEventListener('click', () => { dispatch('restart'); chart.focus({ preventScroll: true }); });
$('#advance').addEventListener('click', () => {
  if (state.status === 'lost') {
    dispatch('restart');
    chart.focus({ preventScroll: true });
  } else {
    if (isExpedition(state.level)) { selectLevel(generateLevel(randomSeed())); return; }
    const next = levels[levels.indexOf(state.level) + 1];
    if (next) selectLevel(next);
    else openMissions();
  }
});
$('#view-map').addEventListener('click', () => {
  showOutcome = false;
  updateOutcome();
  chart.focus({ preventScroll: true });
});
$('#result-summary').addEventListener('click', () => {
  showOutcome = true;
  updateOutcome();
  $('#outcome-title').focus();
});

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
  if (document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if (event.repeat && event.key === 'Enter' && event.target.closest?.('button')) {
    event.preventDefault();
    return;
  }
  const letter = event.code ? event.code.replace(/^Key/, '') : event.key;
  const command = arrowCommands.get(event.key) ?? letterCommands.get(letter.toLowerCase());
  if (!command) return;
  event.preventDefault();
  if (event.repeat || state.status !== 'playing') return;
  dispatch(command);
});
render();
if (!profile.tutorialCompleted()) {
  chart.focus({ preventScroll: true });
  openHelp();
}
