/* Exam Simulator — timed practice exams with correction, error analysis and revision recommendations. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;
  const LEVELS = [["mixed", "Mixed"], ["1", "Easy"], ["2", "Medium"], ["3", "Hard"]];

  function pickQuestions(sid, cid, level, count) {
    let pool = cid ? D.questions.filter((q) => q.c === cid).concat(D.questions.filter((q) => D.concept(q.c).s === D.concept(cid).s && q.c !== cid)) : D.questions.filter((q) => D.concept(q.c).s === sid);
    if (level !== "mixed") {
      const L = +level, exact = pool.filter((q) => q.l === L), near = pool.filter((q) => Math.abs(q.l - L) <= 1);
      pool = exact.length >= Math.min(count, 4) ? exact : near.length >= 3 ? near : pool;
    }
    // weak concepts first, with some randomness
    return pool.map((q) => ({ q, k: store.mastery(q.c) + Math.random() * 0.35 - (cid && q.c === cid ? 1 : 0) })).sort((a, b) => a.k - b.k).slice(0, count).map((x) => x.q).sort(() => Math.random() - 0.5);
  }

  async function aiQuestions(sid, level, count) {
    const cs = D.conceptsOf(sid);
    const res = await NL.ai.json({
      system: "You write accurate university-level multiple-choice exam questions. Each question has exactly 4 options and one correct answer.",
      prompt: `Subject: ${D.subject(sid).name}. Difficulty: ${level === "mixed" ? "mixed" : ["", "easy", "medium", "hard"][+level]}.\nConcept ids you must tag questions with: ${cs.map((c) => `${c.id} (${c.name})`).join(", ")}.\nStudent's weakest here: ${store.weakest(3, sid).map((w) => w.c.name).join(", ")} — favour these.\nWrite ${count} questions. 'answer' is the 0-based index of the correct option.`,
      schema: { type: "object", additionalProperties: false, required: ["questions"], properties: { questions: { type: "array", items: { type: "object", additionalProperties: false, required: ["concept", "q", "options", "answer", "explanation"], properties: { concept: { type: "string", enum: cs.map((c) => c.id) }, q: { type: "string" }, options: { type: "array", items: { type: "string" } }, answer: { type: "integer" }, explanation: { type: "string" } } } } } },
    });
    return res.questions.filter((x) => x.options.length >= 2).map((x, i) => ({ id: "ai" + Date.now() + i, c: D.concept(x.concept) ? x.concept : cs[0].id, l: 2, q: x.q, o: x.options.slice(0, 4), a: Math.min(x.answer, x.options.length - 1), e: x.explanation }));
  }

  NL.views.exams = {
    title: "Exam Simulator", icon: "exam", desc: "Practice exams with timers, corrections and error analysis",
    render(root, params) {
      const s = store.state;
      const diag = params.diag === "1";
      const cfg = { sid: params.s || (params.c && D.concept(params.c)?.s) || store.weakest(1)[0]?.c.s || (D.subjects.find((x) => !store.assessedCount(x.id)) || D.subjects[0]).id, cid: params.c && D.concept(params.c) ? params.c : null, level: "mixed", count: diag ? 5 : 10, pace: 60, ai: false };
      let run = null, tick = 0;

      function setup() {
        clearInterval(tick);
        root.innerHTML = `
        <div class="page-head"><div><div class="eyebrow">${icon("exam", 14)} ${t("Assessment Center")}</div><h1>${t("Exam Simulator")}</h1>
          <p>Simulate the real thing: a timer, no hints, then a full correction with error analysis. Results feed your Learning Twin and your Mistake Notebook.</p></div></div>
        <section class="grid g-3">
          <div class="card span-2 glow">
            <div class="card-head">${icon("target")}<h3>${diag ? "Find your level" : "New exam"}</h3></div>${diag ? `<p class="muted" style="font-size:13px;margin:-6px 0 14px">A short diagnostic: 5 questions across ${esc(D.subject(cfg.sid).name)}. Your Learning Twin starts from these real answers.</p>` : ""}
            ${cfg.cid ? `<div class="callout" style="margin:0 0 14px">${icon("orbit")}<div>Focused on <b>${esc(D.concept(cfg.cid).name)}</b> (plus related ${D.subject(cfg.sid).name} questions). <a href="#/exams" style="text-decoration:underline">Clear focus</a></div></div>` : ""}
            <label class="field"><span>Subject</span><div class="chips" id="subj">${D.subjects.map((x) => `<button class="chip ${cfg.sid === x.id ? "on" : ""}" data-s="${x.id}"><i class="sw" style="background:${x.color}"></i>${x.name} <span class="faint">${store.assessedCount(x.id) ? NL.pct(store.subjectMastery(x.id)) : "new"}</span></button>`).join("")}</div></label>
            <div class="grid g-3" style="gap:14px">
              <label class="field"><span>Level</span><div class="seg" id="lvl">${LEVELS.map(([v, l]) => `<button data-v="${v}" class="${cfg.level === v ? "on" : ""}">${l}</button>`).join("")}</div></label>
              <label class="field"><span>Questions</span><div class="seg" id="cnt">${[5, 10, 15].map((v) => `<button data-v="${v}" class="${cfg.count === v ? "on" : ""}">${v}</button>`).join("")}</div></label>
              <label class="field"><span>Time per question</span><div class="seg" id="pace">${[[0, "None"], [45, "45s"], [60, "1m"], [90, "1.5m"]].map(([v, l]) => `<button data-v="${v}" class="${cfg.pace === v ? "on" : ""}">${l}</button>`).join("")}</div></label>
            </div>
            ${NL.ai.online() ? `<label class="row" style="margin:4px 0 14px;cursor:pointer"><input type="checkbox" id="ai" ${cfg.ai ? "checked" : ""} style="accent-color:var(--violet);width:16px;height:16px"/> <span>${icon("sparkles", 14)} Generate fresh questions with Claude <span class="faint">(otherwise uses the built-in question bank)</span></span></label>` : ""}
            <button class="btn primary lg" id="start">${icon("play", 16)} ${t("Start exam")}</button>
          </div>
          <div class="card">
            <div class="card-head">${icon("clock")}<h3>History</h3></div>
            <div class="list">${s.exams.slice(-8).reverse().map((e) => `<div class="li"><span class="sw" style="background:${D.subject(e.sid).color}"></span><div class="grow"><b>${D.subject(e.sid).name}</b><small>${e.date} · ${e.total} questions</small></div><span class="tag ${e.score >= .75 ? "mastered" : e.score >= .5 ? "learning" : "revise"}">${NL.pct(e.score)}</span></div>`).join("") || `<div class="empty small">No exams yet. Your first one is a baseline — no pressure.</div>`}</div>
          </div>
        </section>`;
        const seg = (id, key, num) => root.querySelector(id).onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; cfg[key] = num ? +b.dataset.v : b.dataset.v; root.querySelectorAll(id + " button").forEach((x) => x.classList.toggle("on", x === b)); };
        seg("#lvl", "level"); seg("#cnt", "count", true); seg("#pace", "pace", true);
        root.querySelector("#subj").onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; cfg.sid = b.dataset.s; cfg.cid = null; setup(); };
        root.querySelector("#ai")?.addEventListener("change", (e) => (cfg.ai = e.target.checked));
        root.querySelector("#start").onclick = async (e) => {
          let qs;
          if (cfg.ai) {
            e.currentTarget.disabled = true; e.currentTarget.innerHTML = `<span class="typing"><i></i><i></i><i></i></span> Claude is writing your exam…`;
            try { qs = await aiQuestions(cfg.sid, cfg.level, cfg.count); } catch (err) { NL.toast(err.message + " — using the question bank instead.", "danger"); }
          }
          if (!qs || !qs.length) qs = pickQuestions(cfg.sid, cfg.cid, cfg.level, cfg.count);
          run = { qs, ans: Array(qs.length).fill(null), cur: 0, start: Date.now(), limit: cfg.pace ? cfg.pace * qs.length : 0 };
          exam();
        };
      }

      function exam() {
        root.innerHTML = `<div class="exam-run">
          <div class="exam-top"><div class="qdots" id="dots"></div><span class="timer-chip" id="tm">${icon("clock", 15)} <span></span></span></div>
          <div class="card qcard" id="qc"></div>
          <div class="row between" style="margin-top:16px"><button class="btn ghost" id="prev">${t("Previous")}</button>
            <div class="row"><button class="btn ghost" id="quit">${icon("x", 14)} Quit</button><button class="btn ghost" id="next">${t("Next")} ${icon("arrow", 14)}</button><button class="btn primary" id="submit">${icon("check", 15)} ${t("Submit")}</button></div></div></div>`;
        const draw = () => {
          const q = run.qs[run.cur], c = D.concept(q.c);
          root.querySelector("#dots").innerHTML = run.qs.map((_, i) => `<button data-i="${i}" class="${run.ans[i] != null ? "ans" : ""} ${i === run.cur ? "cur" : ""}">${i + 1}</button>`).join("");
          root.querySelector("#qc").innerHTML = `<div class="row between"><span class="tag">${esc(c.name)}</span><span class="faint" style="font-size:12px">Question ${run.cur + 1} of ${run.qs.length}</span></div>
            <h2>${esc(q.q)}</h2>${q.o.map((o, i) => `<button class="opt ${run.ans[run.cur] === i ? "picked" : ""}" data-o="${i}"><span class="k">${"ABCD"[i]}</span>${esc(o)}</button>`).join("")}`;
          root.querySelector("#prev").disabled = run.cur === 0;
          root.querySelector("#next").style.display = run.cur === run.qs.length - 1 ? "none" : "";
        };
        const timer = () => {
          const el = root.querySelector("#tm span"); if (!el) return;
          const used = Math.round((Date.now() - run.start) / 1000);
          if (run.limit) { const left = run.limit - used; el.textContent = `${Math.floor(Math.max(0, left) / 60)}:${String(Math.max(0, left) % 60).padStart(2, "0")}`; root.querySelector("#tm").classList.toggle("low", left < 30); if (left <= 0) { NL.toast("Time's up!", "info"); finish(); } }
          else el.textContent = `${Math.floor(used / 60)}:${String(used % 60).padStart(2, "0")}`;
        };
        tick = setInterval(timer, 500); timer(); draw();
        root.querySelector("#qc").onclick = (e) => { const b = e.target.closest("[data-o]"); if (!b) return; run.ans[run.cur] = +b.dataset.o; draw(); if (run.cur < run.qs.length - 1) setTimeout(() => { run.cur++; draw(); }, 260); };
        root.querySelector("#dots").onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) { run.cur = +b.dataset.i; draw(); } };
        root.querySelector("#prev").onclick = () => { run.cur = Math.max(0, run.cur - 1); draw(); };
        root.querySelector("#next").onclick = () => { run.cur = Math.min(run.qs.length - 1, run.cur + 1); draw(); };
        root.querySelector("#quit").onclick = async () => { if (await NL.confirm("Quit this exam?", "Your answers won't be saved.", "Quit")) { clearInterval(tick); setup(); } };
        root.querySelector("#submit").onclick = async () => {
          const missing = run.ans.filter((a) => a == null).length;
          if (missing && !(await NL.confirm("Submit now?", `${missing} question${missing > 1 ? "s are" : " is"} unanswered and will count as wrong.`, t("Submit")))) return;
          finish();
        };
      }

      function finish() {
        clearInterval(tick);
        const per = {}; let correct = 0;
        run.qs.forEach((q, i) => {
          const ok = run.ans[i] === q.a; if (ok) correct++;
          (per[q.c] = per[q.c] || { ok: 0, n: 0 }).n++; if (ok) per[q.c].ok++;
          store.record(q.c, ok, 0.35);
          if (!ok) NL.addMistake(q, run.ans[i] ?? -1, "Exam Simulator");
        });
        const score = correct / run.qs.length, secs = Math.round((Date.now() - run.start) / 1000);
        const sid = D.concept(run.qs[0].c).s;
        s.exams.push({ id: NL.uid(), date: NL.date.today(), sid, score, total: run.qs.length, correct, secs });
        store.logMinutes(Math.max(1, Math.round(secs / 60)));
        NL.fun.event("exam");
        if (score === 1) NL.fun.confetti(180);
        store.commit();
        const weakC = Object.entries(per).filter(([, v]) => v.ok < v.n).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
        const verdict = score >= 0.85 ? "Excellent — you're exam-ready on this material." : score >= 0.65 ? "Solid. A few targeted reviews will push you higher." : score >= 0.4 ? "Good baseline. Focus your revision on the concepts below." : "This is useful data, not a verdict. Start with the first recommendation below.";

        root.innerHTML = `
        <div class="page-head"><div><div class="eyebrow">${icon("exam", 14)} Results · ${D.subject(sid).name}</div><h1>Exam <span class="grad-text">correction</span></h1></div>
          <div class="row"><button class="btn ghost" id="again">${icon("reset", 15)} New exam</button><a class="btn primary" href="#/mistakes">${icon("mistake", 15)} ${t("Mistake Notebook")}</a></div></div>
        <section class="card hero"><div class="result-hero">
          ${NL.chart.ring(score, 190, 15, score >= .65 ? "url(#gradA)" : "#fb7185", NL.pct(score))}
          <div><h2 style="font-size:22px;margin-bottom:8px">${correct} / ${run.qs.length} correct</h2>
            <p class="muted">${verdict}</p>
            <div class="row" style="margin-top:14px"><span class="tag">${icon("clock", 12)} ${Math.floor(secs / 60)}m ${secs % 60}s</span><span class="tag">${Math.round(secs / run.qs.length)}s / question</span><span class="tag">Twin updated</span></div></div></div></section>
        <section class="grid g-2" style="margin-top:18px">
          <div class="card"><div class="card-head">${icon("layers")}<h3>Error analysis by concept</h3></div>
            ${Object.entries(per).map(([cid, v]) => `<div class="subj-row" style="grid-template-columns:1fr 120px 50px"><span>${esc(D.concept(cid).name)}</span><div class="meter ${v.ok === v.n ? "ok" : v.ok ? "warn" : "bad"}"><i style="width:${(v.ok / v.n) * 100}%"></i></div><b>${v.ok}/${v.n}</b></div>`).join("")}</div>
          <div class="card"><div class="card-head">${icon("bulb")}<h3>Revision recommendations</h3></div>
            <div class="stack">${weakC.length ? weakC.slice(0, 4).map(([cid]) => `<div class="next-action"><span class="ico">${icon("orbit")}</span><span class="grow"><b>${esc(D.concept(cid).name)}</b><small>now estimated at ${NL.pct(store.mastery(cid))}</small></span>
              <a class="btn sm ghost" href="#/universe?c=${cid}">Lesson</a><a class="btn sm ghost" href="#/tutor?c=${cid}">${t("Explain")}</a></div>`).join("") : `<div class="empty small">Perfect score — try a harder level or a new subject.</div>`}</div></div>
        </section>
        <section class="card" style="margin-top:18px"><div class="card-head">${icon("check")}<h3>Full correction</h3></div>
          ${run.qs.map((q, i) => { const ok = run.ans[i] === q.a; return `<div class="review-item ${ok ? "" : "bad"}"><b>${i + 1}. ${esc(q.q)}</b>
            <div style="margin-top:6px;font-size:13px">${ok ? `✅ ${esc(q.o[q.a])}` : `❌ Your answer: ${run.ans[i] == null ? "<i>none</i>" : esc(q.o[run.ans[i]])}<br/>✔ Correct: <b>${esc(q.o[q.a])}</b>`}</div>
            <small>${esc(q.e)}</small></div>`; }).join("")}</section>`;
        root.querySelector("#again").onclick = setup;
      }

      setup();
      return () => clearInterval(tick);
    },
  };
})();
