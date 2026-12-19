/* Challenges — quiz battles with friends.
   Create a challenge → share its 6-character code → everyone plays the same questions against the clock.
   Points: 100 per right answer + up to 100 for speed + a streak bonus. Live leaderboard, head-to-head records. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;
  const DU = () => NL.duels;
  const levelLbl = { mixed: "Mixed", 1: "Easy", 2: "Medium", 3: "Hard" };
  const fmtMs = (ms) => (ms / 1000).toFixed(1) + " s";

  function pick(sid, level, n) {
    let pool = D.questions.filter((q) => !sid || sid === "mixed" || D.concept(q.c)?.s === sid);
    const exact = level === "mixed" ? pool : pool.filter((q) => q.l === +level);
    const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    let out = shuffle(exact).slice(0, n);
    if (out.length < n) out = out.concat(shuffle(pool.filter((q) => !out.includes(q))).slice(0, n - out.length));
    return out.map((q) => q.id);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); NL.toast("Copied — paste it to your friends", "success"); }
    catch (e) { NL.modal({ title: "Share this", body: `<textarea class="input" rows="3" readonly id="cp">${esc(text)}</textarea><p class="faint" style="font-size:12px;margin-top:8px">Select and copy the text above.</p>`, onMount: (w) => setTimeout(() => w.querySelector("#cp").select(), 50), actions: [{ label: "Done", kind: "primary" }] }); }
  }
  const shareText = (d) => `⚡ Can you beat me? Join my NeuroLearn challenge “${d.title}” (${d.count} questions) — open NeuroLearn → Challenges and enter the code ${d.code}`;

  /** head-to-head records, updated once per challenge and opponent */
  function updateRivals(code, results) {
    const me = store.state.profile.memberId, mine = results.find((r) => r.id === me); if (!mine) return;
    const f = NL.fun.state(); f.rivals = f.rivals || {};
    let changed = false;
    results.forEach((r) => {
      if (r.id === me) return;
      const x = f.rivals[r.id] || (f.rivals[r.id] = { name: r.name, color: r.color, w: 0, l: 0, d: 0, seen: [] });
      x.name = r.name; x.color = r.color;
      if (x.seen.includes(code)) return;
      x.seen.push(code); if (x.seen.length > 60) x.seen.shift();
      if (mine.points > r.points) x.w++; else if (mine.points < r.points) x.l++; else x.d++;
      changed = true;
    });
    const ranked = results.slice().sort((a, b) => b.points - a.points || a.ms - b.ms);
    const rank = ranked.findIndex((r) => r.id === me) + 1;
    const rec = (store.state.duels || []).find((x) => x.code === code);
    if (rec && (rec.rank !== rank || rec.players !== results.length)) { rec.rank = rank; rec.players = results.length; changed = true; }
    if (changed) { NL.fun.checkBadges(); store.commit(); }
  }

  // ---------------- home
  function renderHome(root) {
    const cfg = { sid: "mixed", level: "mixed", count: 10, secs: 20 };
    const duels = store.state.duels || [];
    const rivals = Object.entries(NL.fun.state().rivals || {}).map(([id, r]) => ({ id, ...r })).sort((a, b) => (b.w + b.l + b.d) - (a.w + a.l + a.d)).slice(0, 8);
    root.innerHTML = `
      <section class="card hero duel-hero">
        <div class="duel-hero-grid">
          <div>
            <div class="eyebrow">${icon("zap", 14)} ${t("Collaboration Center")}</div>
            <h1>Challenge your <span class="grad-text">friends</span></h1>
            <p class="muted" style="max-width:520px">Create a quiz battle, send the code, and see who knows it best. Right answers score 100 points, speed adds up to 100 more, and streaks add a bonus. Every answer also trains your Learning Twin.</p>
            <div class="duel-steps"><span><b>1</b> Create</span>${icon("chev", 14)}<span><b>2</b> Share the code</span>${icon("chev", 14)}<span><b>3</b> Battle</span></div>
          </div>
          <form class="card join-card" id="join">
            <div class="card-head">${icon("users")}<h3>Join a challenge</h3></div>
            <input class="input code-input" name="code" maxlength="6" placeholder="ABC123" autocomplete="off" spellcheck="false"/>
            <button class="btn primary block" type="submit">${icon("zap", 16)} Join</button>
            <p class="faint" style="font-size:12px;margin-top:8px;text-align:center">Ask your friend for their 6-character code.</p>
          </form>
        </div>
      </section>

      <section class="grid g-3" style="margin-top:18px">
        <form class="card span-2" id="create">
          <div class="card-head">${icon("plus")}<h3>Create a challenge</h3></div>
          <label class="field"><span>Subject</span><div class="chips" id="c-sid"><button type="button" class="chip on" data-v="mixed">${icon("layers", 13)} All subjects</button>${D.subjects.map((s) => `<button type="button" class="chip" data-v="${s.id}"><i class="sw" style="background:${s.color}"></i>${s.name}</button>`).join("")}</div></label>
          <div class="grid g-3" style="gap:12px">
            <label class="field"><span>Difficulty</span><div class="seg" id="c-level">${Object.entries(levelLbl).map(([v, l]) => `<button type="button" data-v="${v}" class="${v === "mixed" ? "on" : ""}">${l}</button>`).join("")}</div></label>
            <label class="field"><span>Questions</span><div class="seg" id="c-count">${[5, 10, 15].map((n) => `<button type="button" data-v="${n}" class="${n === 10 ? "on" : ""}">${n}</button>`).join("")}</div></label>
            <label class="field"><span>Time per question</span><div class="seg" id="c-secs">${[10, 20, 30].map((n) => `<button type="button" data-v="${n}" class="${n === 20 ? "on" : ""}">${n}s</button>`).join("")}</div></label>
          </div>
          <label class="field"><span>Name (optional)</span><input class="input" name="title" maxlength="60" placeholder="Friday night battle"/></label>
          <button class="btn primary lg" type="submit">${icon("zap", 17)} Create & get the code</button>
        </form>
        <div class="stack" style="gap:18px">
          <div class="card"><div class="card-head">${icon("flame")}<h3>Rivals</h3><span class="sub">head-to-head</span></div>
            <div class="list">${rivals.length ? rivals.map((r) => `<div class="li">${NL.avatar(r, 32)}<div class="grow"><b>${esc(r.name || "Friend")}</b><small>${r.w + r.l + r.d} battle${r.w + r.l + r.d > 1 ? "s" : ""}</small></div><span class="h2h"><b class="w">${r.w}</b>–<b class="l">${r.l}</b></span></div>`).join("") : `<div class="empty small">Play a challenge to start your head-to-head records.</div>`}</div></div>
        </div>
      </section>

      <section class="card" style="margin-top:18px">
        <div class="card-head">${icon("clock")}<h3>My challenges</h3><span class="sub">${duels.length}</span></div>
        <div class="list">${duels.length ? duels.slice(0, 20).map((d) => `<a class="li" href="#/challenges?c=${d.code}"><span class="ico">${icon("zap")}</span><div class="grow"><b>${esc(d.title || "Challenge")}</b><small>Code ${d.code} · ${d.played ? `${d.points || 0} pts${d.rank ? ` · #${d.rank} of ${d.players}` : ""}` : "not played yet"}</small></div>${d.rank === 1 && d.players > 1 ? `<span class="tag mastered">🏆 Winner</span>` : d.played ? `<span class="tag">Played</span>` : `<span class="tag learning">Play now</span>`}${icon("chev", 16)}</a>`).join("") : `<div class="empty small">${icon("zap", 26)}<div>No challenges yet — create one above or join with a code.</div></div>`}</div>
      </section>`;

    const seg = (id, key, num) => root.querySelector(id).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; cfg[key] = num ? +b.dataset.v : b.dataset.v; b.parentElement.querySelectorAll("[data-v]").forEach((x) => x.classList.toggle("on", x === b)); });
    seg("#c-sid", "sid"); seg("#c-level", "level"); seg("#c-count", "count", true); seg("#c-secs", "secs", true);
    const codeIn = root.querySelector(".code-input");
    codeIn.addEventListener("input", () => (codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, "")));
    root.querySelector("#join").onsubmit = (e) => { e.preventDefault(); const c = codeIn.value.trim().toUpperCase(); if (!DU().valid(c)) return NL.toast("Codes have 6 letters and digits", "info"); NL.go("challenges?c=" + c); };
    root.querySelector("#create").onsubmit = async (e) => {
      e.preventDefault(); const btn = e.target.querySelector("[type=submit]"); btn.disabled = true;
      const me = NL.groups.me(), title = (e.target.title.value.trim() || `${cfg.sid === "mixed" ? "General knowledge" : D.subject(cfg.sid).name} battle`).slice(0, 60);
      try {
        const qids = pick(cfg.sid, cfg.level, cfg.count);
        const code = await DU().backend().create({ title, sid: cfg.sid, level: cfg.level, count: qids.length, secs: cfg.secs, qids, by: me.id, byName: me.name, byColor: me.color });
        DU().remember(code, { title, played: false });
        NL.go("challenges?c=" + code);
      } catch (err) { btn.disabled = false; NL.toast("Couldn't create the challenge: " + (err.message || err.code || "try again"), "danger"); }
    };
  }

  // ---------------- lobby / results
  function renderLobby(root, code) {
    const me = NL.groups.me(); let st = null, playing = false;
    root.innerHTML = `<div class="empty"><span class="spinner"></span><div>Loading challenge ${esc(code)}…</div></div>`;
    const timer = setTimeout(() => { if (!st) root.innerHTML = `<div class="empty">${icon("wifiOff", 30)}<div>This challenge can't be reached right now.</div><a class="btn ghost back" href="#/challenges" style="margin-top:12px">${icon("arrow", 15)} Challenges</a></div>`; }, 10000);

    function draw() {
      if (playing) return;
      const d = st.duel;
      if (!d) { root.innerHTML = `<div class="empty">${icon("zap", 32)}<div><b>No challenge with the code ${esc(code)}.</b></div><p class="muted" style="margin:6px 0 14px">Check the code with your friend${NL.groups.backend().kind === "local" ? " — with device accounts, challenges only exist in the browser they were created in" : ""}.</p><a class="btn ghost back" href="#/challenges">${icon("arrow", 15)} Challenges</a></div>`; return; }
      const qs = (Array.isArray(d.qids) ? d.qids : []).map((id) => D.questions.find((q) => q.id === id)).filter(Boolean).slice(0, 20);
      const ranked = st.results.slice().sort((a, b) => (+b.points || 0) - (+a.points || 0) || (+a.ms || 0) - (+b.ms || 0));
      const mine = st.results.find((r) => r.id === me.id), sub = D.subject(d.sid), myRank = ranked.indexOf(mine) + 1;
      const groups = (store.state.groups || []).filter((g) => g.status === "member" || g.status === "owner");
      root.innerHTML = `
        <a class="btn sm ghost back" href="#/challenges" style="margin-bottom:12px">${icon("arrow", 14)} Challenges</a>
        <section class="card hero duel-lobby">
          <div class="row" style="gap:18px;flex-wrap:wrap;align-items:flex-start">
            <div class="grow" style="min-width:260px">
              <div class="eyebrow">${icon("zap", 14)} Challenge · created by ${esc(d.byName || "a student")}</div>
              <h1 style="margin:4px 0 10px">${esc(d.title || "Challenge")}</h1>
              <div class="row" style="gap:6px;flex-wrap:wrap"><span class="tag">${sub ? `<i class="sw" style="background:${sub.color}"></i> ${sub.name}` : "All subjects"}</span><span class="tag">${levelLbl[d.level] || "Mixed"}</span><span class="tag">${qs.length} questions</span><span class="tag">${+d.secs || 20}s each</span><span class="tag">${st.results.length} player${st.results.length === 1 ? "" : "s"}</span></div>
            </div>
            <div class="code-box"><small>Challenge code</small><b>${esc(d.code || code)}</b>
              <div class="row" style="gap:6px;justify-content:center"><button class="btn sm ghost" id="copy">${icon("layers", 13)} Copy invite</button>${groups.length ? `<button class="btn sm ghost" id="togroup">${icon("users", 13)} Send to a group</button>` : ""}</div></div>
          </div>
          <div class="duel-cta">${mine
            ? `<div class="my-result"><span class="rank-medal r${Math.min(myRank, 4)}">#${myRank}</span><div><b>${+mine.points || 0} points</b><small>${+mine.correct || 0}/${+mine.total || qs.length} correct · ${fmtMs(+mine.ms || 0)}${myRank === 1 && ranked.length > 1 ? " · 🏆 you're leading!" : ""}</small></div></div>`
            : `<button class="btn primary lg pulse" id="play" ${qs.length ? "" : "disabled"}>${icon("play", 18)} Start the challenge</button><small class="faint">${qs.length} questions · ${+d.secs || 20} seconds each · no pausing</small>`}</div>
        </section>

        <section class="grid g-3" style="margin-top:18px">
          <div class="card span-2">
            <div class="card-head">${icon("flame")}<h3>Leaderboard</h3><span class="sub">updates live</span></div>
            ${ranked.length ? `<div class="board">${ranked.map((r, i) => `<div class="board-row ${r.id === me.id ? "me" : ""}"><span class="rank">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>${NL.avatar(r, 34)}<div class="grow"><b>${esc(r.name || "Student")}${r.id === me.id ? " (you)" : ""}</b><small class="faint">${+r.correct || 0}/${+r.total || 0} correct · best streak ${+r.streak || 0}</small></div><div class="bstat"><b>${+r.points || 0}</b><small>points</small></div><div class="bstat"><b>${fmtMs(+r.ms || 0)}</b><small>time</small></div></div>`).join("")}</div>`
              : `<div class="empty small">${icon("users", 26)}<div>Nobody has played yet. Be the first — then send the code to your friends.</div></div>`}
          </div>
          <div class="card">
            <div class="card-head">${icon("bulb")}<h3>How points work</h3></div>
            <div class="list">
              <div class="li"><span class="ico">${icon("check")}</span><div class="grow"><b>100 points</b><small>for each right answer</small></div></div>
              <div class="li"><span class="ico">${icon("zap")}</span><div class="grow"><b>+ up to 100</b><small>the faster you answer</small></div></div>
              <div class="li"><span class="ico">${icon("flame")}</span><div class="grow"><b>+ 25 per streak</b><small>from the 3rd right answer in a row</small></div></div>
            </div>
          </div>
        </section>
        ${mine && Array.isArray(mine.picks) ? `<section class="card" style="margin-top:18px"><div class="card-head">${icon("exam")}<h3>Your answers</h3></div><div class="stack">${qs.map((q, i) => { const v = mine.picks[i]; return `<div class="li" style="align-items:flex-start"><span class="tag ${v === q.a ? "mastered" : "revise"}">${v === q.a ? "✓" : "✗"}</span><div class="grow"><b>${esc(q.q)}</b><small>${v !== q.a ? `Your answer: ${v >= 0 ? esc(q.o[v]) : "no answer"} · ` : ""}Correct: ${esc(q.o[q.a])} — ${esc(q.e)}</small></div></div>`; }).join("")}</div></section>` : ""}`;
      root.querySelector("#play")?.addEventListener("click", () => play(d, qs));
      root.querySelector("#copy").onclick = () => copy(shareText({ ...d, count: qs.length }));
      root.querySelector("#togroup")?.addEventListener("click", () => NL.modal({
        title: icon("users") + " Send to a group", body: `<div class="list">${groups.map((g) => `<button class="li" data-g="${esc(g.gid)}" style="width:100%;text-align:start"><span class="ico">${icon("users")}</span><div class="grow"><b>${esc(g.name || "Group")}</b></div>${icon("send", 15)}</button>`).join("")}</div>`,
        onMount: (w, close) => w.addEventListener("click", async (e) => { const b = e.target.closest("[data-g]"); if (!b) return; close();
          try { await NL.groups.backend().post(b.dataset.g, { kind: "duel", by: me.id, name: me.name, color: me.color, code: d.code, title: d.title, count: qs.length }); NL.toast("Challenge sent to the group", "success"); } catch (err) { NL.toast("Couldn't send it", "danger"); } }),
      }));
      if (mine) updateRivals(code, st.results);
    }

    // ---------------- the game
    function play(d, qs) {
      playing = true;
      const secs = Math.min(60, Math.max(5, +d.secs || 20));
      let i = 0, points = 0, streak = 0, best = 0, correct = 0, totalMs = 0, picks = [], qStart = 0, tick = null, locked = false;
      const view = () => {
        const q = qs[i];
        root.innerHTML = `<section class="game">
          <div class="game-top"><span class="tag">Question ${i + 1}/${qs.length}</span><div class="game-dots">${qs.map((_, k) => `<i class="${k < i ? (picks[k] === qs[k].a ? "ok" : "bad") : k === i ? "cur" : ""}"></i>`).join("")}</div>
            <span class="game-score"><b id="pts">${points}</b> pts ${streak >= 2 ? `<span class="streak">🔥 ×${streak}</span>` : ""}</span></div>
          <div class="game-timer"><i id="bar"></i></div>
          <h2 class="game-q">${esc(q.q)}</h2>
          <div class="game-opts">${q.o.map((o, k) => `<button class="game-opt" data-k="${k}"><kbd>${k + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>
          <div class="game-foot" id="gfoot"><small class="faint">${D.concept(q.c)?.name || ""} · press 1–${q.o.length}</small></div></section>`;
        qStart = performance.now(); locked = false;
        const bar = root.querySelector("#bar");
        tick = setInterval(() => { const left = 1 - (performance.now() - qStart) / (secs * 1000); bar.style.width = Math.max(0, left * 100) + "%"; bar.classList.toggle("low", left < 0.3); if (left <= 0) answer(-1); }, 50);
        root.querySelectorAll(".game-opt").forEach((b) => (b.onclick = () => answer(+b.dataset.k)));
      };
      const answer = (k) => {
        if (locked) return; locked = true; clearInterval(tick);
        const q = qs[i], ms = Math.min(secs * 1000, performance.now() - qStart), ok = k === q.a;
        totalMs += ms; picks.push(k);
        let gain = 0;
        if (ok) { correct++; streak++; best = Math.max(best, streak); gain = 100 + Math.round(100 * (1 - ms / (secs * 1000))) + (streak >= 3 ? 25 : 0); points += gain; }
        else { streak = 0; NL.addMistake(q, k, "Friend challenge"); }
        store.record(q.c, ok, 0.25);
        root.querySelectorAll(".game-opt").forEach((b) => { const kk = +b.dataset.k; b.disabled = true; if (kk === q.a) b.classList.add("right"); else if (kk === k) b.classList.add("wrong"); });
        root.querySelector("#pts").textContent = points;
        root.querySelector("#gfoot").innerHTML = ok ? `<span class="gain">+${gain}${streak >= 3 ? " · streak bonus!" : ""}</span>` : `<span class="miss">${k < 0 ? "Time's up!" : "Not quite."} ${esc(q.e)}</span>`;
        setTimeout(() => { i++; if (i < qs.length) view(); else end(); }, ok ? 900 : 1900);
      };
      const onKey = (e) => { if (!playing || locked) return; const n = parseInt(e.key, 10); if (n >= 1 && n <= (qs[i]?.o.length || 0)) answer(n - 1); };
      document.addEventListener("keydown", onKey);
      stopGame = () => { clearInterval(tick); document.removeEventListener("keydown", onKey); };
      const end = async () => {
        stopGame(); playing = false;
        const result = { id: me.id, name: me.name, color: me.color, points, correct, total: qs.length, ms: Math.round(totalMs), streak: best, picks };
        store.logMinutes(Math.max(1, Math.round(totalMs / 60000)));
        DU().remember(code, { title: d.title, played: true, points });
        NL.fun.event("duel");
        try { await DU().backend().submit(code, result); } catch (err) { NL.toast("Couldn't save your score online — it's kept in your account", "danger"); }
        const others = st.results.filter((r) => r.id !== me.id);
        if (others.length && others.every((r) => points > (+r.points || 0))) { NL.fun.event("duelwin"); }
        NL.fun.confetti(correct === qs.length ? 200 : 110);
        NL.toast(`${points} points — ${correct}/${qs.length} correct`, "success", 4000);
        store.commit();
        if (st) { if (!st.results.some((r) => r.id === me.id)) st.results = st.results.concat(result); draw(); }
      };
      view();
    }

    let stopGame = () => {};
    const unsub = DU().backend().watch(code, (next) => { clearTimeout(timer); st = next; draw(); }, () => { clearTimeout(timer); if (!st) root.innerHTML = `<div class="empty">Couldn't load this challenge.</div>`; });
    return () => { clearTimeout(timer); unsub && unsub(); stopGame(); };
  }

  NL.views.challenges = {
    title: "Challenges", icon: "zap", desc: "Quiz battles with your friends",
    render(root, params) {
      const c = (params.c || "").toUpperCase();
      if (c && DU().valid(c)) return renderLobby(root, c);
      return renderHome(root);
    },
  };
})();
