/* Smart Planner — schedules built from exams, difficulty, available time and the Twin; plus the Procrastination Assistant. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D, date } = NL;

  function generatePlan(days = 14) {
    const s = store.state, P = s.planner, today = date.today();
    P.tasks = P.tasks.filter((x) => x.done || x.date < today);
    const cap = Math.round(P.hoursPerDay * 60);
    const counters = {};
    for (let d = 0; d < days; d++) {
      const day = date.addDays(today, d);
      const active = P.exams.filter((e) => e.date > day);
      const weights = {};
      if (active.length) {
        active.forEach((e) => {
          const left = date.diffDays(day, e.date);
          weights[e.sid] = (weights[e.sid] || 0) + e.difficulty * (1.25 - store.subjectMastery(e.sid)) * (1 + 6 / (left + 1));
        });
      } else D.subjects.forEach((sub) => (weights[sub.id] = 1.1 - store.subjectMastery(sub.id)));
      // exam tomorrow → light review & sleep
      const tomorrow = P.exams.filter((e) => date.diffDays(day, e.date) === 1);
      let left = cap;
      tomorrow.forEach((e) => { P.tasks.push(task(day, e.sid, `Light review of ${D.subject(e.sid).name} + sleep early 😴`, 25, "rest")); left -= 25; });
      const assigned = {};
      while (left >= 25) {
        const mins = left >= 50 ? 50 : 25;
        const sid = Object.keys(weights).sort((a, b) => weights[b] / ((assigned[b] || 0) + 1) - weights[a] / ((assigned[a] || 0) + 1))[0];
        assigned[sid] = (assigned[sid] || 0) + 1;
        const n = (counters[sid] = (counters[sid] || 0) + 1);
        const ex = active.find((e) => e.sid === sid);
        const dLeft = ex ? date.diffDays(day, ex.date) : 99;
        const weak = store.weakest(4, sid, true);
        const c = weak[(n - 1) % weak.length].c;
        let title, kind = "study";
        if (dLeft <= 3 && assigned[sid] === 1) { title = `Mock exam: ${D.subject(sid).name}`; kind = "exam"; }
        else title = [`Learn: ${store.nextToLearn(sid).name}`, `Practise: ${c.name}`, `Flashcards: ${D.subject(sid).name}`, `Revise: ${c.name}`, `Teach back: ${c.name}`][n % 5];
        P.tasks.push(task(day, sid, title, mins, kind, c.id));
        left -= mins;
      }
    }
  }
  const task = (day, sid, title, minutes, kind, cid) => ({ id: NL.uid(), date: day, sid, title, minutes, kind, cid: cid || null, done: false });

  function reschedule() {
    const P = store.state.planner, today = date.today(), cap = P.hoursPerDay * 60;
    const late = P.tasks.filter((x) => !x.done && x.date < today);
    late.forEach((tk) => {
      for (let d = 0; d < 21; d++) {
        const day = date.addDays(today, d);
        const load = P.tasks.filter((x) => x.date === day).reduce((a, x) => a + x.minutes, 0);
        if (load + tk.minutes <= cap + 25 || d === 20) { tk.date = day; break; }
      }
    });
    return late.length;
  }

  function offlineSteps(text, minutes, energy) {
    const unit = Math.max(5, Math.round(minutes / (energy === "low" ? 6 : energy === "high" ? 3 : 4) / 5) * 5);
    const steps = [{ title: `Open your material for “${text}” and write down 3 things you already know`, minutes: 5 }];
    let left = minutes - 5;
    const ideas = ["Skim the headings and highlight what looks hardest", "Do the first small piece — just one exercise, paragraph or section", "Check your work against the lesson or the AI tutor", "Do the next small piece", "Summarise what you did in 3 bullet points"];
    let i = 0;
    while (left >= unit && i < ideas.length) {
      steps.push({ title: ideas[i++], minutes: unit }); left -= unit;
      if (i === 2 && left >= unit + 5) { steps.push({ title: "Short break: stand up, water, no phone", minutes: 5 }); left -= 5; }
    }
    const enc = energy === "low" ? "Low energy is normal. Do only the first step — if you stop after 5 minutes, that still counts. Rest and sleep are part of learning." : "Starting is the hardest part. Commit to the 5-minute starter; momentum will do the rest.";
    return { starter: steps[0].title, steps, encouragement: enc };
  }

  NL.planner = { generatePlan, reschedule };

  NL.views.planner = {
    title: "Smart Planner", icon: "calendar", desc: "Study schedules from exams, difficulty and available time",
    render(root) {
      const s = store.state, P = s.planner;
      let offset = 0, proc = null;
      if (!P.tasks.length && P.exams.length) { generatePlan(); store.commit(); }

      root.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${icon("calendar", 14)} ${t("Organization Center")}</div><h1>${t("Smart Planner")}</h1>
        <p>Your schedule is built from your exams, how hard each subject is, the time you have — and your Learning Twin, so weak areas get more time.</p></div>
        <div class="row">
          <div class="card" style="padding:9px 14px;display:flex;align-items:center;gap:12px;border-radius:13px;box-shadow:none">${icon("clock", 16)}<span class="faint" style="font-size:12.5px">Hours / day</span>
            <input type="range" class="range" id="hours" min="1" max="8" step="0.5" value="${P.hoursPerDay}" style="width:110px"/><b id="hv">${P.hoursPerDay}h</b></div>
          <button class="btn ghost" id="resch">${icon("reset", 15)} ${t("Reschedule unfinished")}</button>
          <button class="btn primary" id="gen">${icon("sparkles", 15)} ${t("Generate plan")}</button>
        </div></div>
      <div class="row between" style="margin-bottom:12px">
        <div class="row"><button class="icon-btn" id="prev">${icon("chev", 16, "flip")}</button><button class="icon-btn" id="next">${icon("chev", 16)}</button><b id="range"></b></div>
        <span class="faint" style="font-size:12.5px">Click a task to mark it done · ${icon("play", 12)} starts it in the Focus Room</span>
      </div>
      <div class="week" id="week"></div>
      <section class="grid g-2" style="margin-top:18px">
        <div class="card">
          <div class="card-head">${icon("exam")}<h3>${t("Upcoming exams")}</h3></div>
          <form id="exf" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;align-items:end">
            <select class="select" name="sid">${D.subjects.map((x) => `<option value="${x.id}">${x.name}</option>`).join("")}</select>
            <input class="input" name="title" placeholder="Exam name" required/>
            <input class="input" type="date" name="date" required min="${date.today()}"/>
            <select class="select" name="difficulty" title="Difficulty">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 3 ? "selected" : ""}>${"★".repeat(n)}</option>`).join("")}</select>
            <button class="btn primary" type="submit">${icon("plus", 15)}</button>
          </form>
          <div class="list" id="exams" style="margin-top:14px"></div>
        </div>
        <div class="card">
          <div class="card-head">${icon("stairs")}<h3>${t("Procrastination Assistant")}</h3><span class="sub">big task → tiny steps</span></div>
          <form id="pf" class="stack">
            <input class="input" name="task" placeholder="What are you putting off? e.g. ‘Write my databases report’" required/>
            <div class="row">
              <label class="field" style="margin:0;flex:1"><span>Time available</span><select class="select" name="minutes">${[[15, "15 min"], [30, "30 min"], [60, "1 hour"], [90, "1.5 hours"]].map(([v, l]) => `<option value="${v}" ${v === 30 ? "selected" : ""}>${l}</option>`).join("")}</select></label>
              <label class="field" style="margin:0;flex:1"><span>Energy</span><div class="seg" id="energy"><button type="button" data-e="low">Low</button><button type="button" data-e="medium" class="on">Medium</button><button type="button" data-e="high">High</button></div></label>
            </div>
            <button class="btn primary" type="submit">${icon("zap", 15)} ${t("Break it down")}</button>
          </form>
          <div id="pout"></div>
        </div>
      </section>`;

      root.querySelector("#prev .ic").style.transform = "rotate(180deg)";
      const week = root.querySelector("#week");

      function drawWeek() {
        const today = date.today(), start = date.addDays(today, offset * 7);
        root.querySelector("#range").textContent = `${date.parseDay(start).toLocaleDateString(s.profile.lang, { day: "numeric", month: "short" })} – ${date.parseDay(date.addDays(start, 6)).toLocaleDateString(s.profile.lang, { day: "numeric", month: "short" })}`;
        let html = "";
        for (let i = 0; i < 7; i++) {
          const d = date.addDays(start, i), dt = date.parseDay(d);
          const tasks = P.tasks.filter((x) => x.date === d), exams = P.exams.filter((e) => e.date === d);
          const mins = tasks.reduce((a, x) => a + x.minutes, 0);
          html += `<div class="day ${d === today ? "today" : ""}"><div class="day-h"><b>${dt.toLocaleDateString(s.profile.lang, { weekday: "short" })} ${dt.getDate()}</b><small>${mins ? Math.round(mins / 6) / 10 + "h" : ""}</small></div>
            ${exams.map((e) => `<div class="task exam"><b>🎯 ${esc(e.title)}</b><small>${D.subject(e.sid).name}</small></div>`).join("")}
            ${tasks.map((x) => `<div class="task ${x.done ? "done" : ""}" data-t="${x.id}" style="--c:${D.subject(x.sid)?.color}"><b>${esc(x.title)}</b><div class="row between"><small>${x.minutes} min</small>${!x.done && d <= today ? `<a href="#/focus?task=${x.id}" title="Start in Focus Room" onclick="event.stopPropagation()">${icon("play", 12)}</a>` : ""}</div></div>`).join("")}
            ${!tasks.length && !exams.length ? `<div class="faint" style="font-size:12px;text-align:center;margin-top:30px">Free</div>` : ""}</div>`;
        }
        week.innerHTML = html;
      }
      function drawExams() {
        const today = date.today();
        const list = P.exams.slice().sort((a, b) => a.date.localeCompare(b.date));
        root.querySelector("#exams").innerHTML = list.length ? list.map((e) => { const d = date.diffDays(today, e.date); return `<div class="li"><span class="sw" style="background:${D.subject(e.sid).color}"></span><div class="grow"><b>${esc(e.title)}</b><small>${D.subject(e.sid).name} · ${"★".repeat(e.difficulty)} · ${store.assessedCount(e.sid) ? "mastery " + NL.pct(store.subjectMastery(e.sid)) : "not assessed yet"}</small></div>
          <span class="tag ${d < 0 ? "" : d <= 3 ? "revise" : d <= 10 ? "learning" : "mastered"}">${d < 0 ? "past" : d === 0 ? "today" : "in " + d + "d"}</span>
          <a class="btn sm ghost" href="#/exams?s=${e.sid}" title="Simulate">${icon("exam", 13)}</a><button class="icon-btn" data-del="${e.id}" style="width:30px;height:30px">${icon("trash", 14)}</button></div>`; }).join("")
          : `<div class="empty small">Add your exams and NeuroLearn will build a schedule around them.</div>`;
      }

      week.addEventListener("click", (e) => {
        const el = e.target.closest("[data-t]"); if (!el) return;
        const tk = P.tasks.find((x) => x.id === el.dataset.t);
        if (store.toggleTask(tk)) NL.toast("Task done ✦", "success");
        store.commit(); drawWeek();
      });
      root.querySelector("#prev").onclick = () => { offset--; drawWeek(); };
      root.querySelector("#next").onclick = () => { offset++; drawWeek(); };
      root.querySelector("#hours").addEventListener("input", (e) => { P.hoursPerDay = +e.target.value; root.querySelector("#hv").textContent = P.hoursPerDay + "h"; store.commit(); });
      root.querySelector("#gen").onclick = () => { generatePlan(); store.commit(); offset = 0; drawWeek(); NL.toast("New 14-day plan generated from your exams and Learning Twin", "success"); };
      root.querySelector("#resch").onclick = () => { const n = reschedule(); store.commit(); drawWeek(); NL.toast(n ? `${n} unfinished task${n > 1 ? "s" : ""} moved forward — no pressure.` : "Nothing to reschedule — you're on track!", "success"); };
      root.querySelector("#exf").addEventListener("submit", (e) => {
        e.preventDefault(); const f = new FormData(e.target);
        P.exams.push({ id: NL.uid(), sid: f.get("sid"), title: f.get("title").trim(), date: f.get("date"), difficulty: +f.get("difficulty") });
        generatePlan(); store.commit(); e.target.reset(); drawExams(); drawWeek(); NL.toast("Exam added — plan updated", "success");
      });
      root.querySelector("#exams").addEventListener("click", (e) => {
        const b = e.target.closest("[data-del]"); if (!b) return;
        P.exams = P.exams.filter((x) => x.id !== b.dataset.del); generatePlan(); store.commit(); drawExams(); drawWeek();
      });

      // procrastination assistant
      let energy = "medium";
      root.querySelector("#energy").addEventListener("click", (e) => { const b = e.target.closest("[data-e]"); if (!b) return; energy = b.dataset.e; root.querySelectorAll("#energy button").forEach((x) => x.classList.toggle("on", x === b)); });
      root.querySelector("#pf").addEventListener("submit", async (e) => {
        e.preventDefault(); const f = new FormData(e.target), text = f.get("task").trim(), minutes = +f.get("minutes");
        const out = root.querySelector("#pout"), btn = e.target.querySelector("button[type=submit]");
        btn.disabled = true; out.innerHTML = `<div class="empty small"><span class="typing"><i></i><i></i><i></i></span></div>`;
        try {
          if (NL.ai.online()) {
            proc = await NL.ai.json({
              system: "You are a kind study coach who helps students beat procrastination. Break tasks into tiny, concrete steps. Never guilt-trip; encourage rest and sleep when energy is low. Use the student's language.",
              prompt: `Task: ${text}\nTime available: ${minutes} minutes\nEnergy: ${energy}\nThe first step must be a 5-minute starter that is almost too easy to refuse. Step minutes must sum to at most ${minutes}.`,
              schema: { type: "object", additionalProperties: false, required: ["starter", "steps", "encouragement"], properties: { starter: { type: "string" }, encouragement: { type: "string" }, steps: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "minutes"], properties: { title: { type: "string" }, minutes: { type: "integer" } } } } } },
            });
          } else proc = offlineSteps(text, minutes, energy);
          proc.task = text;
          out.innerHTML = `<div class="steps">${proc.steps.map((x, i) => `<div class="step ${i === 0 ? "first" : ""}"><div><b>${esc(x.title)}</b><small>${x.minutes} min${i === 0 ? " · start here" : ""}</small></div></div>`).join("")}</div>
            <div class="callout" style="margin-top:12px">${icon("bulb")}<div>${esc(proc.encouragement)}</div></div>
            <div class="row" style="margin-top:12px"><a class="btn primary" href="#/focus?min=5&label=${encodeURIComponent(proc.steps[0].title)}">${icon("play", 14)} Start the 5-minute step</a><button class="btn ghost" id="addsteps">${icon("plus", 14)} Add to today</button></div>`;
          out.querySelector("#addsteps").onclick = () => { proc.steps.forEach((x) => P.tasks.push(task(date.today(), null, x.title, x.minutes, "step"))); store.commit(); drawWeek(); NL.toast("Steps added to today's plan", "success"); };
        } catch (err) { out.innerHTML = ""; NL.toast(err.message, "danger"); }
        btn.disabled = false;
      });

      drawWeek(); drawExams();
    },
  };
})();
