import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfile } from '../src/profile.mjs';

function memoryStorage() {
  const items = new Map();
  return {
    getItem: key => items.get(key) ?? null,
    setItem: (key, raw) => items.set(key, raw),
    removeItem: key => items.delete(key),
  };
}
const training = { id: 'training' };
const survey = { id: 'survey' };
const initial = { played: 0, won: 0, lost: 0, bestByLevel: {} };
const win = turn => ({ status: 'won', turn });
const loss = turn => ({ status: 'lost', turn });

test('обучение запоминается после закрытия и не зависит от очистки статистики', () => {
  const storage = memoryStorage();
  const profile = createProfile(storage);
  profile.recordResult(training, win(9));
  profile.saveSeed(42);
  assert.equal(profile.tutorialCompleted(), false);
  assert.equal(createProfile(storage).tutorialCompleted(), false);
  profile.completeTutorial();
  const reloaded = createProfile(storage);
  assert.equal(reloaded.tutorialCompleted(), true);
  assert.equal(reloaded.stats().won, 1);
  reloaded.clearStats();
  assert.equal(profile.tutorialCompleted(), true);
  assert.deepEqual(profile.seeds(), [42]);
});

test('считает только завершённые рейсы и сохраняет лучшие результаты после перезагрузки', () => {
  const storage = memoryStorage();
  const profile = createProfile(storage);
  assert.equal(profile.persistent(), true);
  profile.recordResult(training, { status: 'playing', turn: 3 });
  const first = win(12);
  profile.recordResult(training, first);
  profile.recordResult(training, first);
  profile.recordResult(training, loss(10));
  profile.recordResult(training, win(9));
  profile.recordResult(training, win(11));
  profile.recordResult(survey, win(17));
  const reloaded = createProfile(storage);
  assert.deepEqual(reloaded.stats(), { played: 5, won: 4, lost: 1, bestByLevel: { training: 9, survey: 17 } });
  reloaded.stats().bestByLevel.training = 1;
  assert.equal(reloaded.stats().bestByLevel.training, 9);
});

test('сохранённые карты упорядочены по добавлению; очистка статистики сохраняет карты и чужие ключи', () => {
  const storage = memoryStorage();
  storage.setItem('another-app', 'preserve');
  const profile = createProfile(storage);
  profile.recordResult(survey, win(17));
  for (const seed of [0, 81, 0xffffffff, 0, -1, 2 ** 32, '181', NaN, 1.5]) profile.saveSeed(seed);
  const anotherTab = createProfile(storage);
  assert.deepEqual(anotherTab.seeds(), [0xffffffff, 81, 0]);
  anotherTab.clearStats();
  assert.deepEqual(profile.stats(), initial);
  assert.deepEqual(profile.seeds(), [0xffffffff, 81, 0]);
  anotherTab.removeSeed(0xffffffff);
  profile.removeSeed(7);
  profile.saveSeed(7);
  assert.deepEqual(anotherTab.seeds(), [7, 81, 0]);
  [7, 81, 0].forEach(seed => profile.removeSeed(seed));
  assert.deepEqual(createProfile(storage).seeds(), []);
  assert.equal(storage.getItem('another-app'), 'preserve');
  assert.equal(storage.getItem('obratny-kurs.stats.v1'), null);
  assert.equal(storage.getItem('obratny-kurs.seeds.v1'), null);
});

test('вкладки видят последовательные изменения статистики', () => {
  const storage = memoryStorage();
  const first = createProfile(storage);
  const second = createProfile(storage);
  first.recordResult(training, win(9));
  second.recordResult(survey, loss(16));
  first.recordResult(survey, win(17));
  assert.deepEqual(second.stats(), { played: 3, won: 2, lost: 1, bestByLevel: { training: 9, survey: 17 } });
});

test('неверный JSON и некорректные поля не прерывают игру', () => {
  const storage = memoryStorage();
  storage.setItem('obratny-kurs.stats.v1', '{bad');
  storage.setItem('obratny-kurs.seeds.v1', '[0,0,1.5,"7",2,-100,4294967296]');
  const profile = createProfile(storage);
  assert.deepEqual(profile.stats(), initial);
  assert.deepEqual(profile.seeds(), [0, 2]);
  storage.setItem('obratny-kurs.stats.v1', '{"played":120,"won":2,"lost":-4,"bestByLevel":{"training":9,"bad":-1}}');
  assert.deepEqual(profile.stats(), { played: 2, won: 2, lost: 0, bestByLevel: { training: 9 } });
  storage.setItem('obratny-kurs.stats.v1', '{"won":0,"bestByLevel":{"training":9}}');
  assert.deepEqual(profile.stats(), initial);
  storage.setItem('obratny-kurs.stats.v1', '{"won":9007199254740991,"lost":2}');
  assert.deepEqual(profile.stats(), initial);
});

test('отказ хранилища оставляет статистику и карты доступными до закрытия страницы', () => {
  const denied = () => { throw new Error('Storage unavailable'); };
  for (const storage of [null, { getItem: denied, setItem: denied, removeItem: denied }]) {
    const profile = createProfile(storage);
    assert.equal(profile.persistent(), false);
    profile.completeTutorial();
    assert.equal(profile.tutorialCompleted(), true);
    profile.recordResult(training, win(9));
    profile.saveSeed(42);
    assert.deepEqual(profile.stats(), { played: 1, won: 1, lost: 0, bestByLevel: { training: 9 } });
    profile.clearStats();
    assert.deepEqual(profile.stats(), initial);
    assert.deepEqual(profile.seeds(), [42]);
    profile.removeSeed(42);
    assert.deepEqual(profile.seeds(), []);
  }
});

test('при временной нехватке места изменения переживают повторное чтение и затем объединяются с другой вкладкой', () => {
  const storage = memoryStorage();
  let full = true;
  const limited = {
    ...storage,
    setItem(key, raw) {
      if (full) throw new Error('QuotaExceededError');
      storage.setItem(key, raw);
    },
  };
  const profile = createProfile(limited);
  profile.recordResult(training, win(9));
  profile.saveSeed(4);
  assert.equal(profile.persistent(), false);
  const second = createProfile(storage);
  second.recordResult(survey, win(17));
  second.saveSeed(7);
  assert.equal(profile.stats().won, 2);
  assert.deepEqual(profile.seeds(), [4, 7]);
  full = false;
  assert.deepEqual(profile.stats(), { played: 2, won: 2, lost: 0, bestByLevel: { training: 9, survey: 17 } });
  assert.deepEqual(profile.seeds(), [4, 7]);
  assert.equal(profile.persistent(), true);
  assert.deepEqual(second.stats(), profile.stats());
  assert.deepEqual(second.seeds(), [4, 7]);
});
