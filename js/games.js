// Mesin permainan: Tebak Suara Hewan, Tebak Huruf, Berhitung, dan Kuis Pintar (campuran).
(function () {
  const D = window.KLA_DATA;
  const CFG = window.KLA_CONFIG;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // Huruf dengan gambar yang tidak ambigu untuk permainan tebak huruf
  const LETTER_POOL = D.letters.filter((l) => !["o", "q", "v", "x", "t"].includes(l.id));

  function avoidRepeat(pool, used, keyFn) {
    let fresh = pool.filter((x) => !used.has(keyFn(x)));
    if (!fresh.length) { used.clear(); fresh = pool; }
    const p = pick(fresh); used.add(keyFn(p)); return p;
  }

  const generators = {
    sound(ctx) {
      const target = avoidRepeat(ctx.animals, ctx.used.sound, (a) => a.id);
      const others = shuffle(ctx.animals.filter((a) => a.id !== target.id)).slice(0, 2);
      return {
        type: "sound", instr: "game-sound", answer: target.id,
        prompt: `<button class="speaker" data-replay aria-label="Putar suara hewan lagi">🔊</button>
                 <p class="q">Hewan apa ini?</p>`,
        options: shuffle([target, ...others]).map((a) => ({
          id: a.id, cls: "img",
          html: `<span style="display:grid;place-items:center;width:100%;aspect-ratio:1;background:${a.color}">
                   <img src="${a.photo}" alt="" loading="lazy" data-fallback="${a.emoji}"></span>
                 <span class="cap">${esc(a.name)}</span>`,
          label: a.name,
        })),
        play: () => window.AudioMgr.animal(target.id, { queue: true }),
        after: () => window.AudioMgr.say([window.AudioMgr.praiseKey(), "animal-name-" + target.id]),
      };
    },
    letter(ctx) {
      const target = avoidRepeat(LETTER_POOL, ctx.used.letter, (l) => l.id);
      const others = shuffle(D.letters.filter((l) => l.id !== target.id)).slice(0, 2);
      return {
        type: "letter", instr: "game-letter", answer: target.id,
        prompt: `<div class="big-emo" aria-hidden="true">${target.emoji}</div>
                 <p class="q" data-reveal>Huruf apa di depan namanya?</p>`,
        reveal: `${target.upper} untuk ${esc(target.word)}!`,
        options: shuffle([target, ...others]).map((l) => ({ id: l.id, html: l.upper, label: "Huruf " + l.upper })),
        after: () => window.AudioMgr.say([window.AudioMgr.praiseKey(), "letter-" + target.id]),
      };
    },
    count(ctx) {
      const n = avoidRepeat(Array.from({ length: 10 }, (_, i) => i + 1), ctx.used.count, (x) => x);
      const obj = pick(D.numbers);
      const near = shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x >= 1 && x <= 20)).slice(0, 2);
      return {
        type: "count", instr: "game-count", answer: String(n),
        prompt: `<div class="count-field" aria-label="${n} ${esc(obj.object)}">${Array.from({ length: n }, () => `<span>${obj.emoji}</span>`).join("")}</div>
                 <p class="q">Ada berapa ${esc(obj.object)}?</p>`,
        options: shuffle([n, ...near]).map((x) => ({ id: String(x), html: x, label: "Angka " + x })),
        after: () => window.AudioMgr.say(["number-" + n, window.AudioMgr.praiseKey()]),
      };
    },
  };

  async function availableAnimals() {
    const checks = await Promise.all(D.animals.map((a) => window.AudioMgr.hasAnimalSound(a.id)));
    return D.animals.filter((_, i) => checks[i]);
  }

  let runId = 0;

  async function run(root, mode, opts = {}) {
    const myRun = ++runId;
    const alive = () => myRun === runId && root.isConnected;
    const isQuiz = mode === "quiz";
    const rounds = isQuiz ? CFG.QUIZ_ROUNDS : CFG.GAME_ROUNDS;

    root.innerHTML = `<div class="game-box"><div class="empty"><div class="ico">⏳</div><p>Menyiapkan permainan...</p></div></div>`;
    const animals = (mode === "sound" || isQuiz) ? await availableAnimals() : [];
    if (!alive()) return;

    if (mode === "sound" && animals.length < 3) {
      root.innerHTML = `<div class="game-box"><div class="empty"><div class="ico">🔇</div>
        <p>Suara asli hewan belum tersedia. Minta ayah atau ibu menjalankan
        <code>python tools/download_animal_assets.py</code> terlebih dahulu.</p>
        <button class="btn btn-sun" data-go="#/games"><span class="ico">🎮</span> Pilih permainan lain</button></div></div>`;
      return;
    }

    let types;
    if (isQuiz) {
      const kinds = ["letter", "count"].concat(animals.length >= 3 ? ["sound"] : []);
      types = shuffle(Array.from({ length: rounds }, (_, i) => kinds[i % kinds.length]));
    } else {
      types = Array(rounds).fill(mode);
    }

    const ctx = { animals, used: { sound: new Set(), letter: new Set(), count: new Set() } };
    const results = [];
    let score = 0;

    if (isQuiz) { await window.AudioMgr.say("ui-quiz"); if (!alive()) return; }

    for (let i = 0; i < rounds; i++) {
      const q = generators[types[i]](ctx);
      const dots = Array.from({ length: rounds }, (_, k) =>
        `<span class="dot ${results[k] || (k === i ? "now" : "")}"></span>`).join("");
      root.innerHTML = `
        <div class="game-head" aria-label="Soal ${i + 1} dari ${rounds}">${dots}</div>
        <div class="game-box fade-in">
          <div class="prompt">${q.prompt}</div>
          <div class="options">${q.options.map((o) =>
            `<button class="opt ${o.cls || ""}" data-opt="${esc(o.id)}" aria-label="${esc(o.label)}">${o.html}</button>`).join("")}
          </div>
        </div>`;

      const speaker = root.querySelector("[data-replay]");
      const playSound = async () => {
        if (!q.play) return;
        speaker && speaker.classList.add("is-sounding");
        await q.play();
        speaker && speaker.classList.remove("is-sounding");
      };
      if (speaker) speaker.addEventListener("click", () => { window.Sfx.tap(); window.AudioMgr.stop(); playSound(); });

      // Instruksi suara: di soal pertama permainan, atau setiap soal pada kuis
      (async () => {
        if (i === 0 || isQuiz) await window.AudioMgr.say(q.instr);
        else window.AudioMgr.stop();
        if (alive()) await playSound();
      })();

      const firstTry = await new Promise((resolve) => {
        let tries = 0;
        root.querySelectorAll("[data-opt]").forEach((btn) => {
          btn.addEventListener("click", () => {
            if (btn.disabled) return;
            tries++;
            if (btn.dataset.opt === q.answer) {
              root.querySelectorAll("[data-opt]").forEach((b) => (b.disabled = true));
              btn.classList.add("right");
              window.Sfx.correct();
              window.App.burst(btn);
              resolve(tries === 1);
            } else {
              btn.disabled = true;
              btn.classList.add("nope");
              window.Sfx.wrong();
              window.AudioMgr.say("retry-1");
            }
          });
        });
      });
      if (!alive()) return;

      if (firstTry) score++;
      results[i] = firstTry ? "ok" : "miss";
      const rv = root.querySelector("[data-reveal]");
      if (rv && q.reveal) rv.textContent = q.reveal;
      await Promise.all([q.after(), sleep(1300)]);
      if (!alive()) return;
      await sleep(250);
    }

    // Hasil akhir
    window.Progress.recordGame(mode, score, rounds);
    const stars = Math.max(1, Math.round((score / rounds) * 3));
    root.innerHTML = `
      <div class="game-box fade-in"><div class="result">
        <div class="stars" aria-label="${stars} bintang">${[1, 2, 3].map((s) => `<span class="${s <= stars ? "" : "off"}">⭐</span>`).join("")}</div>
        <h2>Hore, selesai!</h2>
        <p>Benar di percobaan pertama: ${score} dari ${rounds}</p>
        <div class="row">
          <button class="btn btn-mint" data-again><span class="ico">🔁</span> Main lagi</button>
          ${isQuiz
            ? `<button class="btn btn-sun" data-go="#/home"><span class="ico">🏠</span> Beranda</button>`
            : `<button class="btn btn-sun" data-go="#/games"><span class="ico">🎮</span> Permainan lain</button>`}
        </div>
      </div></div>`;
    root.querySelector("[data-again]").addEventListener("click", () => { window.Sfx.tap(); run(root, mode, opts); });
    window.Sfx.win();
    window.App.confetti(90);
    window.AudioMgr.say("finish");
  }

  window.Games = { run };
})();
