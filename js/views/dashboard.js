/* Dashboard — overview of the whole workspace. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D, date } = NL;

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? t("Good morning") : h < 18 ? t("Good afternoon") : t("Good evening");
  }

  function nextActions() {
    const s = store.state, acts = [];
    const due = store.dueCards().length;
    if (due) acts.push({ ic: "cards", title: `Review ${due} flashcard${due > 1 ? "s" : ""}`, sub: "Memory Engine · spaced repetition keeps them fresh", go: "memory" });
    const weak = store.weakest(1)[0];
    if (weak) acts.push({ ic: "orbit", title: `Strengthen “${weak.c.name}”`, sub: `${D.subject(weak.c.s).name} · estimated ${NL.pct(weak.m)} — open the lesson & practise`, go: "universe?c=" + weak.c.id });
    const ex = s.planner.exams.filter((e) => e.date >= date.today()).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (ex) { const d = date.diffDays(date.today(), ex.date); acts.push({ ic: "exam", title: `Mock exam: ${D.subject(ex.sid).name}`, sub: `${esc(ex.title)} in ${d} day${d === 1 ? "" : "s"} — simulate it now`, go: "exams?s=" + ex.sid }); }
    const untested = D.subjects.find((x) => !store.assessedCount(x.id));
    if (untested) acts.splice(weak ? 1 : 0, 0, { ic: "target", title: `Find your level in ${untested.name}`, sub: "5-question diagnostic · gives your twin real evidence", go: "exams?diag=1&s=" + untested.id });
    const learning = D.concepts.filter((c) => store.status(store.mastery(c.id)) === "learning");
    if (learning.length) { const c = learning[new Date().getDate() % learning.length]; acts.push({ ic: "reverse", title: `Teach back “${c.name}”`, sub: "Reverse Learning · explain it to the AI student", go: "reverse?c=" + c.id }); }
    const mis = s.mistakes.filter((m) => !m.resolved).length;
    if (mis) acts.push({ ic: "mistake", title: `Revisit ${mis} past mistake${mis > 1 ? "s" : ""}`, sub: "Mistake Notebook · turn errors into wins", go: "mistakes" });
    return acts.slice(0, 4);
  }

  function heatmap() {
    const today = date.today();
    const dow = (date.parseDay(today).getDay() + 6) % 7; // Monday = 0
    const total = 7 * 15 + dow + 1;
    let cells = "";
    for (let i = total - 1; i >= 0; i--) {
      const d = date.addDays(today, -i), m = store.state.activity[d] || 0;
      const l = m === 0 ? "" : m < 30 ? "l1" : m < 60 ? "l2" : m < 100 ? "l3" : "l4";
      cells += `<i class="${l} ${i === 0 ? "today" : ""}" title="${d}: ${m} min"></i>`;
    }
    return cells;
  }

  function onboardingSteps(s) {
    const steps = [
      { done: store.assessedCount() > 0, ic: "target", title: "Take a 5-question diagnostic", sub: "Your Learning Twin starts from real answers", go: "exams?diag=1" },
      { done: s.planner.exams.length > 0, ic: "calendar", title: "Add your exam dates", sub: "The planner builds a daily schedule around them", go: "planner" },
      { done: false, ic: "upload", title: "Upload a course file", sub: "PDF, Word, PowerPoint or a photo → summary, quiz, flashcards", go: "library", key: "docs" },
      { done: s.cards.some((c) => c.reps > 0), ic: "cards", title: "Review your first flashcards", sub: "20 new cards a day, spaced repetition after that", go: "memory" },
    ];
    return steps;
  }

  function funCard() {
    const f = NL.fun.state(), l = NL.fun.levelOf(f.xp), qs = NL.fun.todaysQuests();
    const earned = Object.keys(f.badges || {}).length;
    return `<section class="card quest-card" style="margin-top:18px">
      <div class="quest-grid">
        <a class="lvl-box" href="#/account">
          <div class="lvl-medal"><b>${l.level}</b></div>
          <div class="grow"><small class="faint">Level ${l.level}</small><b>${l.title}</b>
            <div class="xpbar big"><i style="width:${Math.round((l.into / l.need) * 100)}%"></i></div>
            <small class="faint">${f.xp} XP · ${l.need - l.into} to level ${l.level + 1} · ${earned} badge${earned === 1 ? "" : "s"}</small></div>
        </a>
        <div>
          <div class="card-head" style="margin-bottom:10px">${icon("target")}<h3>Today's quests</h3><span class="sub">new ones every day</span></div>
          <div class="quests">${qs.map((q) => { const n = Math.min(q.goal, f.counts[q.id] || 0), done = !!f.claimed[q.id]; return `<a class="quest ${done ? "done" : ""}" href="#/${q.go}"><span class="ico">${icon(done ? "check" : q.ic)}</span><div class="grow"><b>${q.text}</b><div class="qbar"><i style="width:${(n / q.goal) * 100}%"></i></div></div><span class="qxp">${done ? "Done" : "+" + q.xp + " XP"}</span></a>`; }).join("")}</div>
        </div>
      </div></section>`;
  }

  NL.views.dashboard = {
    title: "Dashboard", icon: "home", desc: "Overview, today's plan and recommendations",
    render(root) {
      const s = store.state, today = date.today();
      const overall = store.overall();
      const hist = s.history.map((h) => h.overall);
      const fresh = !store.assessedCount();
      const delta = hist.length > 1 ? overall - hist[Math.max(0, hist.length - 30)] : null;
      const steps = onboardingSteps(s);
      const tasks = s.planner.tasks.filter((x) => x.date === today);
      const quote = D.quotes[new Date().getDate() % D.quotes.length];
      const exams = s.planner.exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));

      root.innerHTML = `
      <section class="card hero" style="margin-top:8px">
        <div class="hero-grid">
          <div>
            <div class="eyebrow">${icon("sparkles", 14)} ${new Date().toLocaleDateString(s.profile.lang, { weekday: "long", day: "numeric", month: "long" })}</div>
            <h1>${greeting()}, <span class="grad-text">${esc(s.profile.name || "Student")}</span></h1>
            <p class="quote">“${esc(quote)}”</p>
            <div class="row">
              <a class="btn primary" href="#/tutor">${icon("chat", 16)} ${t("Ask the tutor")}</a>
              <a class="btn ghost" href="#/focus">${icon("focus", 16)} ${t("Focus Room")}</a>
              <a class="btn ghost" href="#/universe">${icon("orbit", 16)} ${t("Knowledge Universe")}</a>
            </div>
          </div>
          <div class="row" style="justify-content:center;gap:22px">
            ${NL.chart.ring(overall, 150, 13, "url(#gradA)", NL.pct(overall))}
            <div>
              <div class="faint" style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.08em">${t("Overall mastery")}</div>
              <div style="font-size:13px;margin:4px 0 10px;max-width:210px" class="muted">${fresh ? "No evidence yet — your twin learns from your answers" : `Based on ${store.assessedCount()} of ${D.concepts.length} concepts practised`}</div>
              ${fresh ? `<a class="btn sm primary" href="#/exams?diag=1">${icon("target", 14)} Find my level</a>`
                : delta !== null ? `<span class="tag ${delta >= 0 ? "mastered" : "revise"}">${delta >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(delta * 100))} pts</span><div style="width:180px;margin-top:12px">${NL.chart.spark(hist)}</div>` : ""}
            </div>
          </div>
        </div>
      </section>

      ${steps.every((x) => x.done) ? "" : `<section class="card" style="margin-top:18px" id="getting-started">
        <div class="card-head">${icon("sparkles")}<h3>${t("Get started")}</h3><span class="sub">${steps.filter((x) => x.done).length}/${steps.length}</span></div>
        <div class="grid g-4" style="gap:10px">${steps.map((x) => `<a class="next-action ${x.done ? "done" : ""}" href="#/${x.go}" data-step="${x.key || ""}" style="${x.done ? "opacity:.55" : ""}"><span class="ico">${icon(x.done ? "check" : x.ic)}</span><span class="grow"><b>${x.title}</b><small>${x.sub}</small></span></a>`).join("")}</div>
      </section>`}

      ${funCard()}

      <section class="grid g-4" style="margin-top:18px">
        <div class="card stat"><div class="ico c3">${icon("flame", 22)}</div><div><b>${store.streak()}</b><small>${t("Day streak")}</small></div></div>
        <a class="card stat link" href="#/memory"><div class="ico">${icon("cards", 22)}</div><div><b>${store.dueCards().length}</b><small>${t("Cards due")}</small></div></a>
        <a class="card stat link" href="#/twin"><div class="ico c2">${icon("radar", 22)}</div><div><b>${NL.pct(overall)}</b><small>${t("Overall mastery")}</small></div></a>
        <a class="card stat link" href="#/focus"><div class="ico c4">${icon("clock", 22)}</div><div><b>${Math.round(store.weekMinutes() / 6) / 10}h</b><small>${t("Focus this week")}</small></div></a>
      </section>

      <section class="grid g-3" style="margin-top:18px">
        <div class="card span-2">
          <div class="card-head">${icon("calendar")}<h3>${t("Today's plan")}</h3><span class="sub">${tasks.filter((x) => x.done).length}/${tasks.length} done</span>
            <div class="right"><a class="btn sm ghost" href="#/planner">${t("Open planner")} ${icon("arrow", 14)}</a></div></div>
          <div class="list" id="today-tasks">
            ${tasks.length ? tasks.map((x) => `<div class="li ${x.done ? "done" : ""}" data-task="${x.id}" style="cursor:pointer">
                <span class="check ${x.done ? "on" : ""}">${icon("check", 14)}</span>
                <span class="sw" style="background:${D.subject(x.sid)?.color || "var(--violet)"}"></span>
                <div class="grow"><b>${esc(x.title)}</b><small>${D.subject(x.sid)?.name || ""} · ${x.minutes} min</small></div>
                <a class="btn sm ghost" href="#/focus?task=${x.id}" onclick="event.stopPropagation()">${icon("play", 13)}</a></div>`).join("")
              : `<div class="empty small">${icon("calendar", 28)}<div>No tasks planned for today.</div><a class="btn sm primary" style="margin-top:12px" href="#/planner">${t("Generate plan")}</a></div>`}
          </div>
        </div>
        <div class="card">
          <div class="card-head">${icon("zap")}<h3>${t("Next best actions")}</h3></div>
          <div class="stack">${nextActions().map((a) => `<a class="next-action" href="#/${a.go}"><span class="ico">${icon(a.ic)}</span><span class="grow"><b>${a.title}</b><small>${a.sub}</small></span>${icon("chev", 16)}</a>`).join("") || `<div class="empty small">You're all caught up ✦</div>`}</div>
        </div>
      </section>

      <section class="grid g-3" style="margin-top:18px">
        <a class="card link" href="#/twin">
          <div class="card-head">${icon("radar")}<h3>${t("Your Learning Twin")}</h3><span class="right">${icon("chev", 16)}</span></div>
          ${D.subjects.map((sub) => { const v = store.subjectMastery(sub.id), n = store.assessedCount(sub.id); return `<div class="subj-row"><span><i class="sw" style="background:${sub.color}"></i> ${sub.name}</span><div class="meter ${v >= .75 ? "ok" : v >= .5 ? "warn" : "bad"}"><i style="width:${v * 100}%"></i></div><b>${n ? NL.pct(v) : "—"}</b></div>`; }).join("")}
        </a>
        <div class="card span-2">
          <div class="card-head">${icon("flame")}<h3>${t("Study activity")}</h3><span class="sub">last 16 weeks</span>
            <span class="right faint" style="font-size:12px">${store.streak()} ${t("Day streak").toLowerCase()}</span></div>
          <div class="heat">${heatmap()}</div>
          ${exams.length ? `<div class="divider"></div><div class="card-head" style="margin-bottom:10px">${icon("exam")}<h3>${t("Upcoming exams")}</h3></div>
          <div class="row">${exams.slice(0, 3).map((e) => { const d = date.diffDays(today, e.date); return `<a class="chip" href="#/exams?s=${e.sid}"><i class="sw" style="background:${D.subject(e.sid).color}"></i>${esc(e.title)} · <b>${d === 0 ? "today" : d + "d"}</b></a>`; }).join("")}</div>` : ""}
        </div>
      </section>
      `;

      // "upload a course file" step is done once a document exists (IndexedDB is async)
      NL.docs.all().then((docs) => { if (!docs.length) return; const a = root.querySelector('[data-step="docs"]'); if (a) { a.style.opacity = ".55"; a.querySelector(".ico").innerHTML = icon("check"); } }).catch(() => {});
      root.querySelector("#today-tasks").addEventListener("click", (e) => {
        const li = e.target.closest("[data-task]"); if (!li) return;
        const task = s.planner.tasks.find((x) => x.id === li.dataset.task);
        if (store.toggleTask(task)) NL.toast("Nice work — task completed ✦", "success");
        store.commit(); NL.views.dashboard.render(root);
      });
    },
  };
})();
