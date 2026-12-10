import { levels } from './level.mjs';
import { applyCommand, createState } from './rules.mjs';
import { renderChart, renderLegendIcon } from './chart.mjs';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const format = number => String(number).padStart(2, '0');
const difficulty = { training: 'Учебное', survey: 'Проверочное', deep: 'Итоговое' };
const arrowCommands = new Map([['ArrowUp', 'U'], ['ArrowDown', 'D'], ['ArrowLeft', 'L'], ['ArrowRight', 'R']]);
const pilots = all('[data-command]');
const dives = new Map();
const rescues = new Map();
const chart = $('#chart');
const missions = $('#missions');
const help = $('#help-dialog');
let state = createState(levels[0]);
let history = [];
let expanded = false;
let showOutcome = true;
let sound = false;
let audio;

function setIcon(svg, name) {
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', './assets/instruments.svg#' + name);
  svg.setAttribute('viewBox', name === 'brand' ? '0 0 36 36' : '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.replaceChildren(use);
}
for (const svg of all('[data-icon]')) setIcon(svg, svg.dataset.icon);
for (const svg of all('[data-symbol]')) renderLegendIcon(svg, svg.dataset.symbol);

function tone(frequency, delay, length) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime + delay;
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(.001, start);
  gain.gain.exponentialRampToValueAtTime(.075, start + .012);
  gain.gain.exponentialRampToValueAtTime(.001, start + length);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

function signal(event) {
  if (!sound || !audio) return;
  if (event === 'won') {
    tone(392, 0, .16); tone(494, .12, .16); tone(587, .24, .35);
  } else if (event === 'lost') {
    tone(196, 0, .22); tone(130, .18, .36);
  } else if (event === '?') {
    tone(720, 0, .28); tone(720, .3, .18);
  } else {
    tone(185, 0, .07);
  }
}

$('#sound').addEventListener('click', async () => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!audio) audio = new Audio();
    if (!sound && audio.state === 'suspended') await audio.resume();
    sound = !sound;
  } catch {
    sound = false;
    $('#sound').title = 'Браузер не может воспроизвести звук';
    return;
  }
  $('#sound').setAttribute('aria-pressed', String(sound));
  $('#sound').title = sound ? 'Выключить звук' : 'Включить звук';
  setIcon($('#sound svg'), sound ? 'volume' : 'mute');
  if (sound) signal('?');
});
if (!(window.AudioContext || window.webkitAudioContext)) $('#sound').hidden = true;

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
  $('#outcome').hidden = !over || !showOutcome;
  $('#result-summary').hidden = !over || showOutcome;
  if (!over) return;
  const won = state.status === 'won';
  $('#outcome-title').textContent = won ? 'Капсула доставлена на станцию' : 'Воздуха недостаточно для следующего хода';
  $('#outcome-kicker').textContent = won ? 'Экипаж спасён' : 'Рейс завершён';
  const cleared = won && rescues.size === levels.length;
  $('#outcome-meta').textContent = 'Ход ' + state.turn + ' · Воздух ' + state.air + ' / ' + state.level.maxAir +
    (cleared ? ' · Все 3 экипажа спасены' : '');
  $('#advance').textContent = won
    ? (levels.indexOf(state.level) < levels.length - 1 ? 'Следующее погружение' : 'Выбрать погружение')
    : 'Попробовать снова';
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

function render(scan = false) {
  const level = state.level;
  $('#dive-number').textContent = 'Погружение ' + format(levels.indexOf(level) + 1) + ' / ' + format(levels.length);
  $('#difficulty').textContent = difficulty[level.id];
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
  renderChart(chart, state, { scan });
  renderLog();
  updateOutcome();
}

function dispatch(cmd) {
  const next = applyCommand(state, cmd);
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
  if (state.status === 'won') {
    const previous = rescues.get(state.level.id) ?? Infinity;
    rescues.set(state.level.id, Math.min(previous, state.turn));
  }
  showOutcome = true;
  render(cmd === '?');
  if (cmd !== 'restart') signal(state.status === 'playing' ? cmd : state.status);
  if (state.status !== 'playing') $('#outcome-title').focus();
}

function selectLevel(level) {
  if (level.id !== state.level.id) {
    dives.set(state.level.id, { state, history });
    const saved = dives.get(level.id);
    state = saved?.state ?? createState(level);
    history = saved?.history ?? [];
    expanded = false;
  }
  showOutcome = true;
  render();
  chart.focus({ preventScroll: true });
}

function openMissions() {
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
    if (rescues.has(level.id)) meta.textContent += ' · Лучший рейс: ' + rescues.get(level.id) + ' ход.';
    const body = document.createElement('span');
    body.append(name, meta);
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('class', 'icon');
    setIcon(arrow, rescues.has(level.id) ? 'check' : 'right');
    button.append(number, body, arrow);
    button.addEventListener('click', () => { missions.close(); selectLevel(level); });
    return button;
  });
  $('#level-list').replaceChildren(...choices);
  missions.showModal();
  missions.querySelector('[aria-current="true"]').focus();
}

for (const button of pilots) button.addEventListener('click', () => dispatch(button.dataset.command));
$('#choose-level').addEventListener('click', openMissions);
$('#help').addEventListener('click', () => help.showModal());
for (const close of all('[data-close]')) close.addEventListener('click', () => close.closest('dialog').close());
for (const dialog of [missions, help]) {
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
  const button = event.target.closest?.('button');
  if (event.repeat && button && [' ', 'Enter'].includes(event.key)) {
    event.preventDefault();
    return;
  }
  if (missions.open || help.open) return;
  const command = arrowCommands.get(event.key) ?? (event.key === ' ' && !button ? '?' : null);
  if (!command) return;
  event.preventDefault();
  if (event.repeat || state.status !== 'playing') return;
  dispatch(command);
});
render();
