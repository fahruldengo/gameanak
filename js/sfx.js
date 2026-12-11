// Efek suara sintetis (Web Audio API) — tanpa file, ringan, langsung jalan.
(function () {
  let ctx = null;
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type = "sine", gain = 0.3, slideTo = null) {
    const s = window.Progress.settings;
    if (!s.sfxOn) return;
    const c = ac(); if (!c) return;
    const t = c.currentTime + start;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const v = gain * s.sfxVol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  window.Sfx = {
    unlock() { ac(); },
    tap() { tone(660, 0, 0.09, "triangle", 0.25, 990); },
    pop() { tone(520, 0, 0.12, "sine", 0.3, 1040); },
    correct() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, "triangle", 0.28)); },
    wrong() { tone(330, 0, 0.18, "sine", 0.25, 220); tone(262, 0.16, 0.25, "sine", 0.22, 196); },
    star() { tone(1318, 0, 0.12, "sine", 0.2); tone(1760, 0.07, 0.18, "sine", 0.18); },
    win() {
      const m = [523, 659, 784, 659, 784, 1047];
      m.forEach((f, i) => tone(f, i * 0.13, 0.26, "square", 0.12));
      tone(1047, 0.8, 0.6, "triangle", 0.25);
    },
  };
})();
