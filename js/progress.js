// Penyimpanan progress & pengaturan (localStorage) + sinkron opsional ke Google Sheets.
(function () {
  const KEY = "kla-progress-v1";
  const D = window.KLA_DATA;

  const defaults = () => ({
    deviceId: "dev-" + Math.random().toString(36).slice(2, 10),
    learned: { animals: [], letters: [], numbers: [] },
    games: {
      sound: { best: 0, plays: 0 },
      letter: { best: 0, plays: 0 },
      count: { best: 0, plays: 0 },
    },
    quiz: { best: 0, plays: 0, last: 0 },
    stars: 0,
    settings: {
      voOn: true, voVol: 1,
      sfxOn: true, sfxVol: 0.6,
      animalVol: 1,
      rate: 1,
      ttsFallback: true,
    },
  });

  function merge(base, saved) {
    for (const k in saved) {
      if (saved[k] && typeof saved[k] === "object" && !Array.isArray(saved[k]) && base[k]) merge(base[k], saved[k]);
      else base[k] = saved[k];
    }
    return base;
  }

  let state;
  try { state = merge(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { state = defaults(); }

  let syncTimer = null;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* mode privat */ }
    const url = window.KLA_CONFIG && window.KLA_CONFIG.SHEETS_URL;
    if (!url) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      const s = stats();
      const q = new URLSearchParams({
        action: "save", device: state.deviceId,
        animals: s.animals, letters: s.letters, numbers: s.numbers, percent: s.percent,
        stars: state.stars, quiz: state.quiz.best,
        games: JSON.stringify(state.games),
      });
      fetch(url + "?" + q.toString()).catch(() => {});
    }, 1500);
  }

  function stats() {
    const a = state.learned.animals.length, l = state.learned.letters.length, n = state.learned.numbers.length;
    const total = D.animals.length + D.letters.length + D.numbers.length;
    return {
      animals: a, letters: l, numbers: n,
      animalsTotal: D.animals.length, lettersTotal: D.letters.length, numbersTotal: D.numbers.length,
      percent: Math.round(((a + l + n) / total) * 100),
    };
  }

  window.Progress = {
    get state() { return state; },
    get settings() { return state.settings; },
    setSetting(k, v) { state.settings[k] = v; save(); },
    markLearned(type, id) {
      const list = state.learned[type];
      if (!list.includes(id)) { list.push(id); save(); return true; }
      return false;
    },
    isLearned(type, id) { return state.learned[type].includes(id); },
    recordGame(game, score, total) {
      const g = game === "quiz" ? state.quiz : state.games[game];
      g.plays += 1;
      g.best = Math.max(g.best, score);
      if (game === "quiz") g.last = score;
      state.stars += score;
      save();
      return { best: g.best, total };
    },
    stats,
    reset() {
      const keep = state.settings, id = state.deviceId;
      state = defaults(); state.settings = keep; state.deviceId = id; save();
    },
  };
})();
