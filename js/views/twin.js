/* Digital Learning Twin — the central model of the student's evolving knowledge. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  NL.views.twin = {
    title: "Learning Twin", icon: "radar", desc: "Your Digital Learning Twin: strengths, gaps and recommendations",
    render(root) {
      const s = store.state;
      const subs = D.subjects.map((x) => ({ ...x, v: store.subjectMastery(x.id) }));
      const ranked = D.concepts.filter((c) => store.assessed(c.id)).map((c) => ({ c, m: store.mastery(c.id) })).sort((a, b) => b.m - a.m);
      const strong = ranked.filter((x) => x.m >= 0.6).slice(0, 4), weak = ranked.filter((x) => x.m < 0.75 && !strong.includes(x)).slice(-4).reverse();
      const untested = subs.filter((x) => !store.assessedCount(x.id));
      const weakSub = untested[0] || subs.slice().sort((a, b) => a.v - b.v)[0];
      const none = (txt) => `<div class="empty small" style="padding:14px">${txt}</div>`;
      const startWith = store.nextToLearn(weakSub.id);
      const evidence = Object.values(s.mastery).reduce((a, m) => a + m.attempts, 0);
      const hist = s.history.map((h) => h.overall);

      root.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${icon("radar", 14)} ${t("Assessment Center")}</div><h1>Digital <span class="grad-text">Learning Twin</span></h1>
        <p>A living model of what you know, estimated from your exams, practice, flashcards and explanations. It's the central intelligence every module reads from and writes to.</p></div>
        <div class="row"><a class="btn ghost" href="#/universe">${icon("orbit", 16)} View as universe</a><a class="btn primary" href="#/exams?${untested.length ? "diag=1&" : ""}s=${weakSub.id}">${icon("exam", 16)} Assess ${weakSub.name}</a></div></div>

      <section class="card hero">
        <div class="twin-hero">
          <div>${NL.chart.radar(subs.map((x) => ({ label: x.name, value: x.v, color: x.color })), 340)}</div>
          <div>
            <div class="grid g-2" style="gap:14px">
              <div><div class="eyebrow" style="color:var(--ok)">${icon("check", 14)} ${t("Strengths")}</div>
                <div class="list">${strong.map((x) => `<a class="li" href="#/universe?c=${x.c.id}"><div class="grow"><b>${esc(x.c.name)}</b><small>${D.subject(x.c.s).name}</small></div><span class="tag ${store.status(x.m)}">${NL.pct(x.m)}</span></a>`).join("") || none(ranked.length ? "Keep practising — strengths appear at 60%+" : "Appear after your first answers")}</div></div>
              <div><div class="eyebrow" style="color:var(--bad)">${icon("target", 14)} ${t("Gaps")}</div>
                <div class="list">${weak.map((x) => `<a class="li" href="#/universe?c=${x.c.id}"><div class="grow"><b>${esc(x.c.name)}</b><small>${D.subject(x.c.s).name}</small></div><span class="tag ${store.status(x.m)}">${NL.pct(x.m)}</span></a>`).join("") || none(ranked.length ? "No gaps found so far ✦" : "Appear after your first answers")}</div></div>
            </div>
            <div class="callout" style="margin-top:16px">${icon("bulb")}<div>${untested.length ? `<b>Your twin has no evidence yet for ${untested.map((x) => x.name).join(", ")}.</b> A <a href="#/exams?diag=1&s=${weakSub.id}" style="text-decoration:underline">5-question diagnostic in ${weakSub.name}</a> takes about 5 minutes and gives it a real starting point.` : `<b>Recommendation:</b> review the foundations of <b>${weakSub.name}</b> (${NL.pct(weakSub.v)}). Start with <a href="#/universe?c=${startWith.id}" style="text-decoration:underline">${esc(startWith.name)}</a> — its prerequisites are in place, so it's the most efficient next step.`}</div></div>
          </div>
        </div>
      </section>

      <section class="grid g-3" style="margin-top:18px">
        <div class="card span-2">
          <div class="card-head">${icon("layers")}<h3>Concept map</h3><span class="sub">click a concept to open it</span></div>
          ${D.subjects.map((sub) => `<div style="margin-bottom:14px"><div class="row" style="margin-bottom:8px"><i class="sw" style="background:${sub.color}"></i><b style="font-size:13px">${sub.name}</b><span class="faint" style="font-size:12px">${store.assessedCount(sub.id) ? NL.pct(store.subjectMastery(sub.id)) : t("Not started")}</span></div>
            <div class="heatgrid">${D.conceptsOf(sub.id).map((c) => { const m = store.mastery(c.id); return `<a class="hcell ${store.status(m)}" href="#/universe?c=${c.id}"><span>${esc(c.name)}</span><b>${m ? NL.pct(m) : "—"}</b></a>`; }).join("")}</div></div>`).join("")}
        </div>
        <div class="stack" style="gap:18px">
          <div class="card">
            <div class="card-head">${icon("zap")}<h3>Progress trend</h3></div>
            ${hist.length > 1 ? NL.chart.spark(hist, 300, 90) : `<p class="muted" style="font-size:13px">Your trend line appears after you've practised on two different days.</p>`}
            <div class="row between" style="margin-top:10px"><span class="faint" style="font-size:12px">${t("Overall mastery")}</span><b>${NL.pct(store.overall())}</b></div>
            <div class="row between"><span class="faint" style="font-size:12px">Evidence recorded</span><b>${evidence} answers</b></div>
          </div>
          <div class="card">
            <div class="card-head">${icon("lock")}<h3>About these estimates</h3></div>
            <p class="muted" style="font-size:13px">Each answer nudges a concept's estimate toward the evidence (exam questions count most, flashcards least). They're <b>estimates, not judgments of ability</b> — they exist to decide what to study next. Everything stays on this device.</p>
          </div>
        </div>
      </section>

      <section class="card" style="margin-top:18px">
        <div class="card-head">${icon("orbit")}<h3>How the twin connects everything</h3></div>
        <div class="flow">
          <div>${icon("exam", 22)}<b>Exams & practice</b><br/>answers update concept estimates</div>
          <div>${icon("cards", 22)}<b>Memory Engine</b><br/>recall quality refines them</div>
          <div>${icon("reverse", 22)}<b>Reverse learning</b><br/>explanation coverage adds evidence</div>
          <div>${icon("calendar", 22)}<b>Smart Planner</b><br/>schedules more time for gaps</div>
          <div>${icon("chat", 22)}<b>AI Tutor</b><br/>adapts its level to your profile</div>
        </div>
      </section>`;
    },
  };
})();
