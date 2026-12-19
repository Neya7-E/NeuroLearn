/* Focus Room — pomodoro timer, generated ambient sounds, zen mode, break reminders. Timer keeps running across pages. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  // ---------- ambient audio (procedurally generated, works offline)
  const audio = { ctx: null, master: null, nodes: {}, vol: 0.5 };
  function ac() {
    if (!audio.ctx) { audio.ctx = new (window.AudioContext || window.webkitAudioContext)(); audio.master = audio.ctx.createGain(); audio.master.gain.value = audio.vol; audio.master.connect(audio.ctx.destination); }
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    return audio.ctx;
  }
  function noiseBuffer(kind) {
    const c = ac(), len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (kind === "pink") { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
      else d[i] = w * 0.5;
    }
    return buf;
  }
  const SOUNDS = {
    rain: { label: "Rain", emoji: "🌧️", build(c) { const s = src("pink"), hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900; const g = c.createGain(); g.gain.value = 0.9; s.connect(hp).connect(g); return [s, g]; } },
    ocean: { label: "Ocean waves", emoji: "🌊", build(c) { const s = src("brown"), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700; const g = c.createGain(); g.gain.value = 0.5; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.45; lfo.connect(lg).connect(g.gain); lfo.start(); s.connect(lp).connect(g); return [s, g, lfo]; } },
    wind: { label: "Forest wind", emoji: "🌲", build(c) { const s = src("white"), bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 450; bp.Q.value = 0.9; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 220; lfo.connect(lg).connect(bp.frequency); lfo.start(); const g = c.createGain(); g.gain.value = 0.55; s.connect(bp).connect(g); return [s, g, lfo]; } },
    brown: { label: "Deep focus noise", emoji: "🟤", build(c) { const s = src("brown"), g = c.createGain(); g.gain.value = 0.7; s.connect(g); return [s, g]; } },
  };
  function src(kind) { const c = ac(), s = c.createBufferSource(); s.buffer = noiseBuffer(kind); s.loop = true; s.start(); return s; }
  function toggleSound(id) {
    const c = ac();
    if (audio.nodes[id]) { const [s, g, lfo] = audio.nodes[id]; g.gain.setTargetAtTime(0, c.currentTime, 0.3); setTimeout(() => { s.stop(); lfo && lfo.stop(); g.disconnect(); }, 1200); delete audio.nodes[id]; return false; }
    const nodes = SOUNDS[id].build(c); const g = nodes[1]; const target = g.gain.value; g.gain.value = 0; g.connect(audio.master); g.gain.setTargetAtTime(target, c.currentTime, 0.5);
    audio.nodes[id] = nodes; return true;
  }
  function chime() {
    try {
      const c = ac(); [880, 1320, 660].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = f; const t0 = c.currentTime + i * 0.18; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.2); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 1.3); });
    } catch (e) { /* audio unavailable */ }
  }

  // ---------- global timer
  const T = (NL.timer = NL.timer || { mode: "focus", total: 25 * 60, left: 25 * 60, endAt: 0, running: false, label: "", taskId: null, ui: null });
  const MODES = { focus: "Focus", short: "Short break", long: "Long break" };
  function lengthOf(mode) { const f = store.state.focus; return (mode === "focus" ? f.work : mode === "short" ? f.brk : f.brk * 3) * 60; }
  function setMode(mode, secs) { T.mode = mode; T.total = T.left = secs || lengthOf(mode); T.running = false; }
  function remaining() { return T.running ? Math.max(0, Math.round((T.endAt - Date.now()) / 1000)) : T.left; }
  function start() { if (T.running) return; T.endAt = Date.now() + T.left * 1000; T.running = true; ac(); }
  function pause() { if (!T.running) return; T.left = remaining(); T.running = false; }
  function complete() {
    const wasFocus = T.mode === "focus";
    T.running = false; chime();
    if (wasFocus) {
      const min = Math.round(T.total / 60);
      store.logMinutes(min);
      store.state.focus.sessions.push({ date: NL.date.today(), min, label: T.label });
      if (T.taskId) { const tk = store.state.planner.tasks.find((x) => x.id === T.taskId); if (tk && !tk.done) { tk.done = true; } T.taskId = null; }
      store.commit();
      const n = store.state.focus.sessions.filter((s) => s.date === NL.date.today()).length;
      notify("Focus session complete ✦", `${min} minutes done. Time for a break — stretch, drink water, look away from the screen.`);
      setMode(n % 4 === 0 ? "long" : "short"); start();
    } else {
      notify("Break's over", "Ready for the next focus session?");
      setMode("focus");
    }
    T.ui && T.ui();
  }
  function notify(title, body) {
    NL.toast(title + " — " + body, "success", 6000);
    if ("Notification" in window && Notification.permission === "granted" && document.hidden) new Notification(title, { body, icon: "icons/icon.svg" });
  }
  if (!T.loop) T.loop = setInterval(() => { if (T.running && remaining() <= 0) complete(); }, 500);

  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");

  NL.views.focus = {
    title: "Focus Room", icon: "focus", desc: "Study timer, ambient sounds and distraction-free mode",
    render(root, params) {
      const s = store.state, f = s.focus;
      if (params.task) { const tk = s.planner.tasks.find((x) => x.id === params.task); if (tk) { T.label = tk.title; T.taskId = tk.id; if (!T.running) setMode("focus", tk.minutes * 60); } }
      if (params.min) { T.label = params.label || "Quick start"; T.taskId = null; setMode("focus", +params.min * 60); }

      root.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${icon("focus", 14)} ${t("Organization Center")}</div><h1>${t("Focus Room")}</h1>
        <p>One task, one timer, no distractions. Ambient sounds are generated on your device, and the timer keeps running while you use the rest of NeuroLearn.</p></div></div>
      <div class="focus-wrap">
        <section class="card focus-stage">
          <div class="seg" id="modes">${Object.entries(MODES).map(([k, v]) => `<button data-m="${k}">${v}</button>`).join("")}</div>
          <div class="timer" id="timer" style="margin:28px 0 10px"></div>
          <input class="input" id="label" placeholder="What are you working on?" value="${esc(T.label)}" style="max-width:380px;text-align:center;margin-bottom:22px"/>
          <div class="row" style="justify-content:center">
            <button class="icon-btn" id="reset" title="${t("Reset")}" style="width:48px;height:48px">${icon("reset", 18)}</button>
            <button class="btn primary lg" id="go" style="min-width:150px"></button>
            <button class="icon-btn" id="zen" title="Zen mode" style="width:48px;height:48px">${icon("expand", 18)}</button>
          </div>
          <div class="row" id="dots" style="justify-content:center;margin-top:22px"></div>
        </section>
        <aside class="stack" style="gap:18px">
          <div class="card">
            <div class="card-head">${icon("headphones")}<h3>Ambient sound</h3></div>
            <div class="stack" id="sounds">${Object.entries(SOUNDS).map(([k, v]) => `<div class="sound ${audio.nodes[k] ? "on" : ""}" data-s="${k}"><span class="ico">${v.emoji}</span><b style="flex:1;font-weight:600;font-size:13.5px">${v.label}</b>${icon(audio.nodes[k] ? "pause" : "play", 15)}</div>`).join("")}</div>
            <div class="row" style="margin-top:12px">${icon("volume", 16)}<input type="range" class="range" id="vol" min="0" max="1" step="0.01" value="${audio.vol}" style="flex:1"/></div>
          </div>
          <div class="card">
            <div class="card-head">${icon("settings")}<h3>Session lengths</h3></div>
            <div class="row between"><span class="muted">Focus</span><div class="seg" id="work">${[15, 25, 45, 50].map((m) => `<button data-v="${m}" class="${f.work === m ? "on" : ""}">${m}</button>`).join("")}</div></div>
            <div class="row between" style="margin-top:10px"><span class="muted">Break</span><div class="seg" id="brk">${[5, 10, 15].map((m) => `<button data-v="${m}" class="${f.brk === m ? "on" : ""}">${m}</button>`).join("")}</div></div>
            <button class="btn ghost sm" id="notif" style="margin-top:14px;width:100%">${icon("bulb", 14)} Enable break reminders</button>
          </div>
          <div class="card">
            <div class="card-head">${icon("flame")}<h3>Today</h3></div>
            <div class="row between"><span class="muted">Focus minutes</span><b>${s.activity[NL.date.today()] || 0}</b></div>
            <div class="row between"><span class="muted">${t("Day streak")}</span><b>${store.streak()} 🔥</b></div>
          </div>
        </aside>
      </div>`;

      const timerEl = root.querySelector("#timer");
      let zenEl = null;
      function ringSvg(size) {
        const rem = remaining(), pct = T.total ? rem / T.total : 0, r = 150, c = 2 * Math.PI * r;
        const col = T.mode === "focus" ? "url(#gradA)" : "#34d399";
        return `<svg viewBox="0 0 340 340"><circle cx="170" cy="170" r="${r}" stroke="var(--track)" stroke-width="12" fill="none"/>
          <circle class="glow-ring" cx="170" cy="170" r="${r}" stroke="${col}" stroke-width="22" fill="none" opacity=".12" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 170 170)"/>
          <circle cx="170" cy="170" r="${r}" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 170 170)" style="transition:stroke-dashoffset .5s linear"/></svg>
          <div class="tval"><small>${MODES[T.mode]}</small><b>${fmt(rem)}</b></div>`;
      }
      function draw() {
        timerEl.className = "timer" + (T.running ? " running" : "");
        timerEl.innerHTML = ringSvg();
        if (zenEl) { zenEl.querySelector(".timer").className = "timer" + (T.running ? " running" : ""); zenEl.querySelector(".timer").innerHTML = ringSvg(); }
        root.querySelector("#go").innerHTML = T.running ? `${icon("pause", 18)} ${t("Pause")}` : `${icon("play", 18)} ${t("Start")}`;
        root.querySelectorAll("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.m === T.mode));
        const n = s.focus.sessions.filter((x) => x.date === NL.date.today()).length;
        root.querySelector("#dots").innerHTML = Array.from({ length: Math.max(4, n + 1) }, (_, i) => `<span style="width:10px;height:10px;border-radius:50%;background:${i < n ? "var(--violet)" : "var(--track)"}"></span>`).join("") + `<span class="faint" style="font-size:12px;margin-inline-start:6px">${n} session${n === 1 ? "" : "s"} today</span>`;
        document.title = (T.running ? fmt(remaining()) + " · " : "") + t("Focus Room") + " · NeuroLearn";
      }
      T.ui = draw;
      const tick = setInterval(draw, 500);
      draw();

      root.querySelector("#go").onclick = () => { T.running ? pause() : start(); draw(); };
      root.querySelector("#reset").onclick = () => { setMode(T.mode); draw(); };
      root.querySelector("#modes").onclick = (e) => { const b = e.target.closest("[data-m]"); if (b) { setMode(b.dataset.m); draw(); } };
      root.querySelector("#label").oninput = (e) => (T.label = e.target.value);
      root.querySelector("#sounds").onclick = (e) => {
        const el = e.target.closest("[data-s]"); if (!el) return;
        const on = toggleSound(el.dataset.s); el.classList.toggle("on", on); el.querySelector("svg").outerHTML = icon(on ? "pause" : "play", 15);
      };
      root.querySelector("#vol").oninput = (e) => { audio.vol = +e.target.value; if (audio.master) audio.master.gain.value = audio.vol; };
      const lenSeg = (id, key) => root.querySelector(id).onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; f[key] = +b.dataset.v; store.commit(); root.querySelectorAll(id + " button").forEach((x) => x.classList.toggle("on", x === b)); if (!T.running) { setMode(T.mode); draw(); } };
      lenSeg("#work", "work"); lenSeg("#brk", "brk");
      root.querySelector("#notif").onclick = async () => {
        if (!("Notification" in window)) return NL.toast("Notifications aren't supported in this browser", "danger");
        const p = await Notification.requestPermission(); NL.toast(p === "granted" ? "Break reminders enabled" : "Notifications blocked — reminders will appear in the app", p === "granted" ? "success" : "info");
      };
      const keys = (e) => { if (e.code === "Space" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); root.querySelector("#go").click(); } if (e.key === "Escape" && zenEl) exitZen(); };
      document.addEventListener("keydown", keys);

      function exitZen() { zenEl && zenEl.remove(); zenEl = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
      root.querySelector("#zen").onclick = () => {
        zenEl = document.createElement("div"); zenEl.className = "zen";
        zenEl.innerHTML = `<div class="timer"></div><div class="ztask">${esc(T.label || "Deep focus")}</div><div class="row"><button class="btn ghost" id="zgo" style="color:#fff">${icon(T.running ? "pause" : "play", 16)}</button><button class="btn ghost" id="zx" style="color:#fff">${icon("x", 16)} Exit zen</button></div>`;
        document.body.appendChild(zenEl);
        zenEl.querySelector("#zx").onclick = exitZen;
        zenEl.querySelector("#zgo").onclick = (e) => { T.running ? pause() : start(); e.currentTarget.innerHTML = icon(T.running ? "pause" : "play", 16); draw(); };
        document.documentElement.requestFullscreen?.().catch(() => {});
        if (!T.running) { start(); zenEl.querySelector("#zgo").innerHTML = icon("pause", 16); }
        draw();
      };

      return () => { clearInterval(tick); T.ui = null; exitZen(); document.removeEventListener("keydown", keys); };
    },
  };
})();
