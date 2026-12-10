const statsKey = 'obratny-kurs.stats.v1';
const seedsKey = 'obratny-kurs.seeds.v1';
const tutorialKey = 'obratny-kurs.tutorial.v1';

function emptyStats() {
  return { played: 0, won: 0, lost: 0, bestByLevel: {} };
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function cleanStats(value) {
  const won = count(value?.won);
  const lost = count(value?.lost);
  if (!Number.isSafeInteger(won + lost)) return emptyStats();
  const best = value?.bestByLevel;
  const entries = won > 0 && best && typeof best === 'object' && !Array.isArray(best)
    ? Object.entries(best).filter(([id, turns]) => id && count(turns) > 0)
    : [];
  return { played: won + lost, won, lost, bestByLevel: Object.fromEntries(entries) };
}

function validSeed(value) {
  return Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

function cleanSeeds(value) {
  return Array.isArray(value) ? [...new Set(value.filter(validSeed))] : [];
}

function decode(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

// Reapply uncommitted edits to the latest available version. A full disk or a
// temporary access failure keeps the current session usable without hiding
// changes made in another tab while this tab was unable to write.
function collection(storage, key, clean, isEmpty) {
  let lastRead = null;
  let pending = [];
  let persistent = Boolean(storage);

  function access(edit) {
    if (edit) pending.push(edit);
    if (storage) {
      try {
        lastRead = storage.getItem(key);
        persistent = true;
      } catch {
        persistent = false;
      }
    }
    const value = pending.reduce((data, change) => change(data), clean(decode(lastRead)));
    if (pending.length && (persistent || !storage)) {
      const raw = isEmpty(value) ? null : JSON.stringify(value);
      try {
        if (storage && raw !== lastRead) {
          if (raw === null) storage.removeItem(key);
          else storage.setItem(key, raw);
        }
        lastRead = raw;
        pending = [];
      } catch {
        persistent = false;
      }
    }
    return value;
  }
  // A browser may expose the Storage object but deny even a read from it.
  access();
  return { access, persistent: () => persistent };
}

export function createProfile(storage) {
  const stats = collection(storage, statsKey, cleanStats, value => value.played === 0);
  const seeds = collection(storage, seedsKey, cleanSeeds, value => value.length === 0);
  const tutorial = collection(storage, tutorialKey, value => value === true, done => !done);
  const recorded = new WeakSet();

  return {
    stats: () => stats.access(),
    seeds: () => seeds.access(),
    tutorialCompleted: () => tutorial.access(),
    completeTutorial: () => tutorial.access(() => true),
    persistent: () => stats.persistent() && seeds.persistent(),
    clearStats: () => stats.access(emptyStats),
    recordResult(level, state) {
      if (state?.status !== 'won' && state?.status !== 'lost') return;
      if (!level?.id || !Number.isSafeInteger(state.turn) || state.turn < 1 || recorded.has(state)) return;
      recorded.add(state);
      const { id } = level;
      const { status, turn } = state;
      stats.access(data => {
        data.played++;
        if (status === 'won') {
          data.won++;
          const previous = Object.hasOwn(data.bestByLevel, id) ? data.bestByLevel[id] : Infinity;
          data.bestByLevel = { ...data.bestByLevel, [id]: Math.min(turn, previous) };
        } else {
          data.lost++;
        }
        return data;
      });
    },
    saveSeed(seed) {
      if (!validSeed(seed)) return;
      seeds.access(list => list.includes(seed) ? list : [seed, ...list]);
    },
    removeSeed(seed) {
      if (!validSeed(seed)) return;
      seeds.access(list => list.filter(saved => saved !== seed));
    },
  };
}
