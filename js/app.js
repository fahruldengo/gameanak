// Router & halaman aplikasi Kids Learning Adventure.
(function () {
  const D = window.KLA_DATA;
  const app = document.getElementById("app");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = () => window.Progress;
  const A = () => window.AudioMgr;

  let started = false;
  const introduced = new Set();

  /* ---------- Util tampilan ---------- */
  const COLORS = ["#FF9B85", "#FFE58F", "#9EE6C3", "#8ED1FC", "#C9B6F2"];
  function wordmark(id = "") {
    let i = 0;
    const words = ["Kids", "Learning", "Adventure"].map((w) =>
      `<span class="word">${[...w].map((ch) => {
        const k = i++;
        const r = ((k * 37) % 9) - 4, y = ((k * 53) % 7) - 3;
        return `<span class="ch" style="--c:${COLORS[k % 5]};--r:${r}deg;--y:${y}px;--i:${k}">${ch}</span>`;
      }).join("")}</span>`).join("");
    return `<h1 class="wordmark" ${id ? `id="${id}"` : ""}>${words}</h1>`;
  }

  function topbar(title, sub, back = "#/home") {
    return `<div class="topbar">
      <button class="btn-round" data-go="${back}" aria-label="Kembali">⬅️</button>
      <h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>
      <button class="btn-round" data-go="#/home" aria-label="Beranda">🏠</button>
    </div>`;
  }

  function photo(a) {
    return `<img src="${a.photo}" alt="Foto ${esc(a.name.toLowerCase())}" loading="lazy" decoding="async" data-fallback="${a.emoji}">`;
  }

  async function withClass(el, cls, promise) {
    el && el.classList.add(cls);
    try { return await promise; } finally { el && el.classList.remove(cls); }
  }

  function introOnce(key) {
    if (introduced.has(key)) return;
    introduced.add(key);
    A().say(key);
  }

  // Gambar yang belum diunduh → tampilkan emoji besar
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (t.tagName === "IMG" && t.dataset.fallback) {
      const s = document.createElement("span");
      s.className = "emo"; s.textContent = t.dataset.fallback; s.setAttribute("aria-hidden", "true");
      t.replaceWith(s);
    }
  }, true);

  /* ---------- Halaman ---------- */
  const pages = {
    splash() {
      return {
        html: `<section class="splash"><div class="splash-inner">
          <div class="splash-mascot" aria-hidden="true">🦉</div>
          ${wordmark()}
          <button class="btn btn-sun" id="start"><span class="ico">▶️</span> Ayo Mulai!</button>
          <p class="splash-note">Nyalakan suara perangkat, ya!</p>
        </div></section>`,
        init() {
          document.getElementById("start").addEventListener("click", () => {
            window.Sfx.unlock(); window.Sfx.pop();
            started = true;
            const target = location.hash && location.hash !== "#/" ? location.hash : "#/home";
            history.replaceState(null, "", target);
            route();
            if (target === "#/home") A().say("ui-welcome");
          });
        },
      };
    },

    home() {
      const s = P().stats();
      return {
        html: `<section class="screen fade-in">
          <div class="home-top">
            <span class="star-pill" aria-label="${P().state.stars} bintang">⭐ ${P().state.stars}</span>
            <button class="btn-round" data-go="#/settings" aria-label="Pengaturan suara">🔊</button>
          </div>
          <header class="home-hero">
            <button class="wm-btn" id="wm" aria-label="Dengarkan sapaan">${wordmark()}</button>
            <p>Mau belajar apa hari ini?</p>
          </header>
          <div class="tiles-main">
            <button class="tile tile-animals" data-go="#/animals">
              <div><h2>Suara Hewan</h2><p>Yuk, kenali suara hewan!</p><span class="tile-badge">${s.animals}/${s.animalsTotal} hewan</span></div>
              <div class="tile-art art-animals" aria-hidden="true"><span>🐮</span><span>🦁</span><span>🐔</span></div>
            </button>
            <button class="tile tile-letters" data-go="#/letters">
              <div><h2>Belajar Huruf</h2><p>Ayo belajar huruf A sampai Z!</p><span class="tile-badge">${s.letters}/${s.lettersTotal} huruf</span></div>
              <div class="tile-art art-type" aria-hidden="true"><span style="--c:#FF9B85">A</span><span style="--c:#8ED1FC">B</span><span style="--c:#9EE6C3">C</span></div>
            </button>
            <button class="tile tile-numbers" data-go="#/numbers">
              <div><h2>Belajar Angka</h2><p>Mari berhitung dari 1 sampai 20!</p><span class="tile-badge">${s.numbers}/${s.numbersTotal} angka</span></div>
              <div class="tile-art art-type" aria-hidden="true"><span style="--c:#FFE58F">1</span><span style="--c:#C9B6F2">2</span><span style="--c:#8ED1FC">3</span></div>
            </button>
          </div>
          <nav class="tiles-more" aria-label="Menu lainnya">
            <button class="tile-sm" data-go="#/games"><span class="ico">🎮</span>Mini Games</button>
            <button class="tile-sm" data-go="#/quiz"><span class="ico">🧠</span>Kuis Pintar</button>
            <button class="tile-sm" data-go="#/progress"><span class="ico">🏆</span>Progress Belajar</button>
            <button class="tile-sm" data-go="#/settings"><span class="ico">🔊</span>Pengaturan Suara</button>
          </nav>
        </section>`,
        init() {
          const wm = document.getElementById("wm");
          wm.addEventListener("click", () => {
            window.Sfx.tap();
            withClass(wm.querySelector(".wordmark"), "is-speaking", A().say("ui-welcome"));
          });
        },
      };
    },

    animals() {
      return {
        html: `<section class="screen fade-in">
          ${topbar("Suara Hewan", "Ketuk hewan yang kamu suka")}
          <div class="grid grid-animals">
            ${D.animals.map((a) => `<button class="card acard" style="--c:${a.color}" data-go="#/animals/${a.id}" aria-label="${esc(a.name)}">
              ${P().isLearned("animals", a.id) ? `<span class="done-mark" aria-hidden="true">⭐</span>` : ""}
              <span class="ph">${photo(a)}</span><span class="nm">${esc(a.name.toUpperCase())}</span>
            </button>`).join("")}
          </div></section>`,
        init() { introOnce("ui-animals"); },
      };
    },

    animal(id) {
      const idx = D.animals.findIndex((a) => a.id === id);
      if (idx < 0) return pages.animals();
      const a = D.animals[idx];
      const prev = D.animals[(idx - 1 + D.animals.length) % D.animals.length];
      const next = D.animals[(idx + 1) % D.animals.length];
      return {
        html: `<section class="screen fade-in">
          ${topbar("Suara Hewan", `Hewan ${idx + 1} dari ${D.animals.length}`, "#/animals")}
          <div class="detail">
            <button class="photo-frame" id="frame" style="--c:${a.color}" aria-label="Ketuk untuk mendengar cerita ${esc(a.name.toLowerCase())}">
              <span class="inner">${photo(a)}</span>
              <span class="waves" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="tap-hint" aria-hidden="true">👆 Ketuk aku!</span>
            </button>
            <div>
              <h2 class="detail-name">${esc(a.name)}</h2>
              <p class="detail-desc">${esc(a.desc)}</p>
              <div class="actions">
                <button class="btn btn-mint" id="b-sound"><span class="ico">🔊</span> Dengarkan Suara</button>
                <button class="btn btn-sun" id="b-name"><span class="ico">🗣️</span> Dengarkan Nama</button>
              </div>
            </div>
          </div>
          <div class="pager">
            <button class="btn" data-go="#/animals/${prev.id}"><span class="ico">⬅️</span> ${esc(prev.name)}</button>
            <button class="btn" data-go="#/animals/${next.id}">${esc(next.name)} <span class="ico">➡️</span></button>
          </div></section>`,
        init() {
          if (P().markLearned("animals", a.id)) window.Sfx.star();
          const frame = document.getElementById("frame");
          const story = async () => {
            A().stop();
            const sid = A().session();
            const ok = await withClass(frame, "is-speaking", A().say("animal-story-" + a.id, { queue: true }));
            if (ok && A().alive(sid)) await withClass(frame, "is-sounding", A().animal(a.id, { queue: true }));
          };
          frame.addEventListener("click", () => { window.Sfx.tap(); story(); });
          document.getElementById("b-sound").addEventListener("click", () => {
            window.Sfx.tap(); withClass(frame, "is-sounding", A().animal(a.id));
          });
          document.getElementById("b-name").addEventListener("click", () => {
            window.Sfx.tap(); withClass(frame, "is-speaking", A().say("animal-name-" + a.id));
          });
          withClass(frame, "is-speaking", A().say("animal-name-" + a.id));
        },
      };
    },

    letters() {
      return {
        html: `<section class="screen fade-in">
          ${topbar("Belajar Huruf", "Pilih satu huruf")}
          <div class="grid grid-letters">
            ${D.letters.map((l) => `<button class="card lcard" style="--c:${l.color}" data-go="#/letters/${l.id}" aria-label="Huruf ${l.upper}">
              ${P().isLearned("letters", l.id) ? `<span class="done-mark" aria-hidden="true">⭐</span>` : ""}
              <span class="lt">${l.upper}<small>${l.lower}</small></span><span class="em" aria-hidden="true">${l.emoji}</span>
            </button>`).join("")}
          </div></section>`,
        init() { introOnce("ui-letters"); },
      };
    },

    letter(id) {
      const idx = D.letters.findIndex((l) => l.id === id);
      if (idx < 0) return pages.letters();
      const l = D.letters[idx];
      const prev = D.letters[(idx - 1 + D.letters.length) % D.letters.length];
      const next = D.letters[(idx + 1) % D.letters.length];
      const word = esc(l.word);
      return {
        html: `<section class="screen fade-in">
          ${topbar("Belajar Huruf", `Huruf ${idx + 1} dari ${D.letters.length}`, "#/letters")}
          <div class="detail">
            <button class="letter-stage" id="stage" style="--c:${l.color}" aria-label="Ketuk untuk mendengar huruf ${l.upper}">
              <div class="big-letter" aria-hidden="true"><span>${l.upper}</span><span class="lo">${l.lower}</span></div>
              <div class="letter-obj"><span class="emo" aria-hidden="true">${l.emoji}</span><span class="wd"><b>${word.charAt(0)}</b>${word.slice(1)}</span></div>
            </button>
            <div>
              <h2 class="detail-name">${l.upper} untuk ${word}</h2>
              <p class="detail-desc">Huruf besar <b>${l.upper}</b> dan huruf kecil <b>${l.lower}</b>.</p>
              <div class="actions">
                <button class="btn btn-sun" id="b-letter"><span class="ico">🔤</span> Dengarkan Huruf</button>
                <button class="btn btn-mint" id="b-story"><span class="ico">📖</span> Contoh Kata</button>
              </div>
            </div>
          </div>
          <div class="pager">
            <button class="btn" data-go="#/letters/${prev.id}"><span class="ico">⬅️</span> ${prev.upper}</button>
            <button class="btn" data-go="#/letters/${next.id}">${next.upper} <span class="ico">➡️</span></button>
          </div></section>`,
        init() {
          if (P().markLearned("letters", l.id)) window.Sfx.star();
          const stage = document.getElementById("stage");
          const story = () => withClass(stage, "is-speaking", A().say("letter-story-" + l.id));
          stage.addEventListener("click", () => { window.Sfx.tap(); story(); });
          document.getElementById("b-story").addEventListener("click", () => { window.Sfx.tap(); story(); });
          document.getElementById("b-letter").addEventListener("click", () => {
            window.Sfx.tap(); withClass(stage, "is-speaking", A().say("letter-" + l.id));
          });
          story();
        },
      };
    },

    numbers() {
      return {
        html: `<section class="screen fade-in">
          ${topbar("Belajar Angka", "Pilih satu angka")}
          <div class="grid grid-numbers">
            ${D.numbers.map((n) => `<button class="card ncard" style="--c:${n.color}" data-go="#/numbers/${n.n}" aria-label="Angka ${n.n}">
              ${P().isLearned("numbers", n.n) ? `<span class="done-mark" aria-hidden="true">⭐</span>` : ""}
              <span class="nb">${n.n}</span><span class="em" aria-hidden="true">${n.emoji}</span>
            </button>`).join("")}
          </div></section>`,
        init() { introOnce("ui-numbers"); },
      };
    },

    number(nStr) {
      const n = parseInt(nStr, 10);
      const item = D.numbers.find((x) => x.n === n);
      if (!item) return pages.numbers();
      const rows = [];
      for (let i = 0; i < n; i += 5) rows.push(Array.from({ length: Math.min(5, n - i) }, (_, k) => i + k + 1));
      return {
        html: `<section class="screen fade-in">
          ${topbar("Belajar Angka", `Angka ${n} dari 20`, "#/numbers")}
          <div class="detail">
            <button class="number-stage" id="stage" style="--c:${item.color}" aria-label="Ketuk untuk menghitung sampai ${n}">
              <div class="big-number" aria-hidden="true"><span>${n}</span></div>
              <div class="number-word">${esc(item.word)}</div>
              <div class="count-badge" aria-live="polite"><span id="cnt">0</span></div>
            </button>
            <div>
              <h2 class="detail-name" style="font-size:clamp(2rem,6vw,3rem)">${esc(item.word)} ${esc(item.unit)} ${esc(item.object)}</h2>
              <div class="objects" id="objs" aria-hidden="true" style="margin-top:16px">
                ${rows.map((r) => `<div class="obj-row">${r.map((k) => `<span class="obj" data-k="${k}">${item.emoji}</span>`).join("")}</div>`).join("")}
              </div>
              <div class="actions">
                <button class="btn btn-sun" id="b-say"><span class="ico">🔁</span> Ulangi Suara</button>
                <button class="btn btn-mint" id="b-count"><span class="ico">🧮</span> Hitung Lagi</button>
              </div>
            </div>
          </div>
          <div class="pager">
            ${n > 1 ? `<button class="btn" data-go="#/numbers/${n - 1}"><span class="ico">⬅️</span> ${n - 1}</button>` : "<span></span>"}
            ${n < 20 ? `<button class="btn" data-go="#/numbers/${n + 1}">${n + 1} <span class="ico">➡️</span></button>` : "<span></span>"}
          </div></section>`,
        init() {
          if (P().markLearned("numbers", n)) window.Sfx.star();
          const stage = document.getElementById("stage");
          const cnt = document.getElementById("cnt");
          const objs = [...document.querySelectorAll("#objs .obj")];
          const count = async () => {
            A().stop();
            const sid = A().session();
            objs.forEach((o) => o.classList.remove("on")); cnt.textContent = "0";
            stage.classList.add("is-speaking");
            await A().say("number-intro-" + n, { queue: true });
            stage.classList.remove("is-speaking");
            for (let k = 1; k <= n; k++) {
              if (!A().alive(sid)) return;
              objs[k - 1].classList.add("on"); cnt.textContent = k; window.Sfx.pop();
              await Promise.all([A().say("number-" + k, { queue: true }), sleep(650)]);
            }
            if (!A().alive(sid)) return;
            window.App.burst(stage);
            await A().say("count-done", { queue: true });
          };
          stage.addEventListener("click", () => { window.Sfx.tap(); count(); });
          document.getElementById("b-count").addEventListener("click", () => { window.Sfx.tap(); count(); });
          document.getElementById("b-say").addEventListener("click", () => {
            window.Sfx.tap(); withClass(stage, "is-speaking", A().say("number-" + n));
          });
          count();
        },
      };
    },

    games(mode) {
      const titles = { sound: "Tebak Suara Hewan", letter: "Tebak Huruf", count: "Berhitung" };
      if (mode && titles[mode]) {
        return {
          html: `<section class="screen fade-in">${topbar(titles[mode], "Mini Games", "#/games")}<div id="game"></div></section>`,
          init() { window.Games.run(document.getElementById("game"), mode); },
        };
      }
      const g = P().state.games, R = window.KLA_CONFIG.GAME_ROUNDS;
      const card = (m, ico, color, h, p) => `<button class="game-card" style="background:${color}" data-go="#/games/${m}">
        <span class="ico" aria-hidden="true">${ico}</span><h2>${h}</h2><p>${p}</p>
        <span class="best">${g[m].plays ? `Skor terbaik: ${g[m].best}/${R}` : "Belum dimainkan"}</span></button>`;
      return {
        html: `<section class="screen fade-in">
          ${topbar("Mini Games", "Bermain sambil belajar")}
          <div class="menu-games">
            ${card("sound", "🔊", "var(--mint)", "Tebak Suara Hewan", "Dengarkan suaranya, lalu pilih hewannya.")}
            ${card("letter", "🔤", "var(--sun)", "Tebak Huruf", "Lihat gambarnya, pilih huruf depannya.")}
            ${card("count", "🧮", "var(--coral)", "Berhitung", "Hitung bendanya, pilih angkanya.")}
          </div></section>`,
        init() { introOnce("ui-games"); },
      };
    },

    quiz() {
      return {
        html: `<section class="screen fade-in">${topbar("Kuis Pintar", `${window.KLA_CONFIG.QUIZ_ROUNDS} soal campuran`)}<div id="game"></div></section>`,
        init() { window.Games.run(document.getElementById("game"), "quiz"); },
      };
    },

    progress() {
      const s = P().stats(), st = P().state, R = window.KLA_CONFIG.GAME_ROUNDS, QR = window.KLA_CONFIG.QUIZ_ROUNDS;
      const learned = s.animals + s.letters + s.numbers, total = s.animalsTotal + s.lettersTotal + s.numbersTotal;
      const item = (ico, label, v, max, c) => `<div class="prog-item"><div class="hd"><span>${ico} ${label}</span><span>${v}/${max}</span></div>
        <div class="bar" role="progressbar" aria-valuenow="${v}" aria-valuemax="${max}" aria-label="${label}"><i style="width: ${Math.round((v / max) * 100)}%; --c:${c}"></i></div></div>`;
      return {
        html: `<section class="screen fade-in">
          ${topbar("Progress Belajar", "Lihat seberapa jauh kamu belajar")}
          <div class="prog-hero">
            <div class="ring" style="--p:${s.percent}"><span>${s.percent}%</span></div>
            <p>Sudah belajar ${learned} dari ${total} materi</p><span class="star-pill">⭐ ${st.stars} bintang</span>
          </div>
          <div class="prog-list">
            ${item("🔤", "Huruf dipelajari", s.letters, s.lettersTotal, "var(--sun)")}
            ${item("🔢", "Angka dipelajari", s.numbers, s.numbersTotal, "var(--coral)")}
            ${item("🐾", "Hewan dikenal", s.animals, s.animalsTotal, "var(--mint)")}
            ${item("🔊", "Tebak Suara (skor terbaik)", st.games.sound.best, R, "var(--sky)")}
            ${item("🔤", "Tebak Huruf (skor terbaik)", st.games.letter.best, R, "var(--lav)")}
            ${item("🧮", "Berhitung (skor terbaik)", st.games.count.best, R, "var(--coral)")}
            ${item("🧠", "Kuis Pintar (skor terbaik)", st.quiz.best, QR, "var(--mint)")}
          </div></section>`,
        init() {},
      };
    },

    settings() {
      const s = P().settings;
      const sw = (k, label, hint) => `<div class="set-row"><label for="s-${k}">${label}${hint ? `<span class="hint">${hint}</span>` : ""}</label>
        <span class="switch"><input type="checkbox" id="s-${k}" data-set="${k}" ${s[k] ? "checked" : ""}><span></span></span></div>`;
      const rg = (k, label) => `<div class="set-row"><label for="s-${k}">${label}</label>
        <input type="range" id="s-${k}" data-set="${k}" min="0" max="1" step="0.1" value="${s[k]}"></div>`;
      const cr = window.KLA_CREDITS || {};
      const credits = Object.keys(cr).length
        ? Object.values(cr).map((c) => `<p><b>${esc(c.name)}</b> — ${["photo", "sound"].filter((t) => c[t]).map((t) =>
            `${t === "photo" ? "Foto" : "Suara"}: <a href="${esc(c[t].url)}" target="_blank" rel="noopener">${esc(c[t].artist)}</a> (${esc(c[t].license || "lisensi bebas")})`).join("; ")}</p>`).join("")
        : `<p>Foto dan suara hewan belum diunduh. Jalankan <code>python tools/download_animal_assets.py</code>.</p>`;
      return {
        html: `<section class="screen fade-in">
          ${topbar("Pengaturan Suara", "Untuk ayah dan ibu")}
          <div class="panel"><h2>Suara</h2>
            ${sw("voOn", "Narasi kakak", "Suara pemandu dari ElevenLabs")}
            ${rg("voVol", "Volume narasi")}
            ${rg("animalVol", "Volume suara hewan")}
            ${sw("sfxOn", "Efek suara tombol", "Bunyi saat tombol ditekan dan saat menang")}
            ${rg("sfxVol", "Volume efek suara")}
            <div class="set-row"><span class="lbl">Kecepatan narasi</span>
              <div class="seg" role="group" aria-label="Kecepatan narasi">
                ${[[0.85, "Pelan"], [1, "Normal"], [1.15, "Cepat"]].map(([v, t]) => `<button data-rate="${v}" aria-pressed="${s.rate === v}">${t}</button>`).join("")}
              </div></div>
            ${sw("ttsFallback", "Suara cadangan", "Dipakai hanya jika file MP3 narasi belum dibuat")}
            <div class="set-row"><span class="lbl">Coba suara</span><button class="btn btn-sky" id="b-test"><span class="ico">🔊</span> Putar</button></div>
          </div>
          <div class="panel"><h2>Data belajar</h2>
            <div class="set-row"><span class="lbl">Hapus semua progress<span class="hint">Bintang, skor, dan materi yang sudah dipelajari</span></span>
              <button class="btn btn-coral" id="b-reset">Hapus</button></div>
          </div>
          <div class="panel"><h2>Kredit</h2><div class="credits">
            <p><b>Narasi:</b> dibuat dengan ElevenLabs.</p>${credits}
          </div></div>
        </section>`,
        init() {
          app.querySelectorAll("[data-set]").forEach((el) => {
            el.addEventListener(el.type === "checkbox" ? "change" : "input", () => {
              P().setSetting(el.dataset.set, el.type === "checkbox" ? el.checked : parseFloat(el.value));
              if (el.type === "checkbox") window.Sfx.tap();
            });
            if (el.type === "range") el.addEventListener("change", () => {
              if (el.dataset.set === "sfxVol") window.Sfx.correct();
              if (el.dataset.set === "voVol") A().say("praise-1");
            });
          });
          app.querySelectorAll("[data-rate]").forEach((b) => b.addEventListener("click", () => {
            P().setSetting("rate", parseFloat(b.dataset.rate));
            app.querySelectorAll("[data-rate]").forEach((x) => x.setAttribute("aria-pressed", x === b));
            window.Sfx.tap(); A().say("praise-1");
          }));
          document.getElementById("b-test").addEventListener("click", () => { window.Sfx.tap(); A().say("ui-welcome"); });
          document.getElementById("b-reset").addEventListener("click", async () => {
            window.Sfx.tap();
            if (await window.App.confirm("Hapus progress?", "Semua bintang dan skor akan kembali ke nol.", "Ya, hapus")) {
              P().reset(); window.App.toast("Progress sudah dihapus");
            }
          });
        },
      };
    },
  };

  /* ---------- Router ---------- */
  function route() {
    A().stop();
    if (!started) { render(pages.splash()); return; }
    const parts = (location.hash || "#/home").replace(/^#\/?/, "").split("/");
    const [name, arg] = parts;
    const map = {
      home: () => pages.home(), animals: () => (arg ? pages.animal(arg) : pages.animals()),
      letters: () => (arg ? pages.letter(arg) : pages.letters()),
      numbers: () => (arg ? pages.number(arg) : pages.numbers()),
      games: () => pages.games(arg), quiz: () => pages.quiz(), progress: () => pages.progress(), settings: () => pages.settings(),
    };
    render((map[name] || map.home)());
  }

  function render(page) {
    document.getElementById("fx").innerHTML = "";
    document.getElementById("toast").classList.remove("show");
    app.innerHTML = page.html;
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
    page.init && page.init();
  }

  // Navigasi lewat atribut data-go (berlaku juga untuk tombol di dalam permainan)
  app.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (!go) return;
    window.Sfx.tap();
    if (location.hash === go.dataset.go) route(); else location.hash = go.dataset.go;
  });
  window.addEventListener("hashchange", route);

  /* ---------- API global kecil ---------- */
  let toastTimer;
  window.App = {
    toast(msg) {
      const t = document.getElementById("toast");
      t.textContent = msg; t.classList.add("show");
      clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
    },
    confetti(count = 60) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const fx = document.getElementById("fx");
      const colors = ["#FF9B85", "#FFE58F", "#9EE6C3", "#8ED1FC", "#C9B6F2", "#2E2B5F"];
      for (let i = 0; i < count; i++) {
        const c = document.createElement("span");
        c.className = "confetti";
        c.style.left = Math.random() * 100 + "vw";
        c.style.background = colors[i % colors.length];
        c.style.setProperty("--dx", (Math.random() * 160 - 80) + "px");
        c.style.setProperty("--rot", (Math.random() * 900 - 450) + "deg");
        c.style.animationDuration = 1.8 + Math.random() * 1.6 + "s";
        c.style.animationDelay = Math.random() * 0.5 + "s";
        fx.appendChild(c);
        setTimeout(() => c.remove(), 4200);
      }
    },
    burst(el) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const r = el.getBoundingClientRect(), fx = document.getElementById("fx");
      for (let i = 0; i < 8; i++) {
        const s = document.createElement("span");
        const ang = (i / 8) * Math.PI * 2;
        s.className = "burst-star"; s.textContent = "⭐";
        s.style.left = r.left + r.width / 2 - 16 + "px";
        s.style.top = r.top + r.height / 2 - 16 + "px";
        s.style.setProperty("--dx", Math.cos(ang) * 110 + "px");
        s.style.setProperty("--dy", Math.sin(ang) * 110 + "px");
        fx.appendChild(s);
        setTimeout(() => s.remove(), 1000);
      }
    },
    confirm(title, text, okLabel) {
      return new Promise((resolve) => {
        const back = document.createElement("div");
        back.className = "modal-back";
        back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-t">
          <h2 id="m-t">${esc(title)}</h2><p>${esc(text)}</p>
          <div class="row"><button class="btn" data-v="0">Batal</button><button class="btn btn-coral" data-v="1">${esc(okLabel)}</button></div></div>`;
        document.body.appendChild(back);
        back.querySelector('[data-v="0"]').focus();
        back.addEventListener("click", (e) => {
          const b = e.target.closest("[data-v]");
          if (!b && e.target !== back) return;
          back.remove(); resolve(b ? b.dataset.v === "1" : false);
        });
      });
    },
  };

  route();
})();
