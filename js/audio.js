// Pemutar audio: VO ElevenLabs (MP3 tersimpan) + suara asli hewan.
// VO tidak pernah di-generate saat tombol ditekan — hanya memutar file di assets/audio/vo/.
(function () {
  const D = window.KLA_DATA;
  const VO_DIR = "assets/audio/vo/";
  const voEl = new Audio();
  const animalEl = new Audio();
  voEl.preload = animalEl.preload = "auto";

  let session = 0;          // naik setiap ada aksi baru → urutan lama berhenti
  let pending = [];         // resolver promise yang sedang menunggu
  const missingVo = new Set();
  const soundCache = {};    // id hewan → Promise<boolean>
  let warnedVo = false;

  const S = () => window.Progress.settings;

  function settle(value) {
    const list = pending; pending = [];
    list.forEach((r) => r(value));
  }

  function stop() {
    session++;
    voEl.pause(); animalEl.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    settle(false);
  }

  function playEl(el, src, volume, rate) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return; done = true;
        el.onended = el.onerror = null;
        pending = pending.filter((r) => r !== finish);
        resolve(v);
      };
      pending.push(finish);
      el.onended = () => finish(true);
      el.onerror = () => finish("missing");
      el.src = src;
      el.volume = volume;
      el.playbackRate = rate;
      el.preservesPitch = true;
      const p = el.play();
      if (p) p.catch((e) => finish(e && e.name === "NotAllowedError" ? false : "missing"));
    });
  }

  function speakFallback(text, rate) {
    return new Promise((resolve) => {
      const synth = window.speechSynthesis;
      if (!synth || !window.SpeechSynthesisUtterance) {
        setTimeout(() => resolve(true), Math.min(4000, text.length * 55));
        return;
      }
      let done = false;
      const finish = (v) => { if (!done) { done = true; pending = pending.filter((r) => r !== finish); resolve(v); } };
      pending.push(finish);
      const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ", "));
      u.lang = "id-ID";
      const v = synth.getVoices().find((x) => /^id/i.test(x.lang));
      if (v) u.voice = v;
      u.rate = 0.9 * rate; u.pitch = 1.15; u.volume = S().voVol;
      u.onend = () => finish(true);
      u.onerror = () => finish(true);
      // Pengaman: beberapa browser tidak pernah memanggil onend
      setTimeout(() => finish(true), 2500 + text.length * 110);
      synth.speak(u);
    });
  }

  async function sayOne(key, mySession) {
    const s = S();
    if (!s.voOn || mySession !== session) return mySession === session;
    const text = D.vo[key];
    if (!text) { console.warn("[VO] kunci tidak dikenal:", key); return true; }
    if (!missingVo.has(key)) {
      const r = await playEl(voEl, VO_DIR + key + ".mp3", s.voVol, s.rate);
      if (r === true || r === false) return r;
      missingVo.add(key);
      if (!warnedVo) {
        warnedVo = true;
        console.warn("[VO] File MP3 belum ada. Jalankan: python tools/generate_vo.py");
      }
    }
    if (mySession !== session) return false;
    if (!s.ttsFallback) return true;
    return speakFallback(text, s.rate);
  }

  window.AudioMgr = {
    stop,
    /** Putar satu atau beberapa klip VO berurutan. Memotong audio sebelumnya. */
    async say(keys, opts = {}) {
      if (!opts.queue) stop();
      const mySession = session;
      for (const k of [].concat(keys)) {
        const ok = await sayOne(k, mySession);
        if (!ok || mySession !== session) return false;
      }
      return true;
    },
    /** Sesi saat ini — dipakai animasi berurutan untuk tahu kapan harus berhenti. */
    session() { return session; },
    alive(id) { return id === session; },
    /** Suara ASLI hewan. Tidak pernah diganti suara narator. */
    async animal(id, opts = {}) {
      if (!opts.queue) stop();
      const a = D.animals.find((x) => x.id === id);
      const r = await playEl(animalEl, a.sound, S().animalVol, 1);
      if (r === "missing") {
        soundCache[id] = Promise.resolve(false);
        window.App && window.App.toast("Suara asli " + a.name.toLowerCase() + " belum diunduh");
        return false;
      }
      return r;
    },
    /** Cek apakah file suara hewan tersedia (untuk permainan Tebak Suara). */
    hasAnimalSound(id) {
      if (soundCache[id]) return soundCache[id];
      const a = D.animals.find((x) => x.id === id);
      soundCache[id] = new Promise((resolve) => {
        const probe = new Audio();
        const t = setTimeout(() => resolve(false), 5000);
        probe.preload = "metadata";
        probe.onloadedmetadata = () => { clearTimeout(t); resolve(true); };
        probe.onerror = () => { clearTimeout(t); resolve(false); };
        probe.src = a.sound;
      });
      return soundCache[id];
    },
    praiseKey() { return "praise-" + (1 + Math.floor(Math.random() * 4)); },
  };

  // Hentikan suara saat tab disembunyikan
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  if (window.speechSynthesis) window.speechSynthesis.getVoices();
})();
