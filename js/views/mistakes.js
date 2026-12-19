/* Mistake Notebook — every wrong answer, collected so it can become a strength. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  NL.views.mistakes = {
    title: "Mistake Notebook", icon: "mistake", desc: "Learn from previous mistakes",
    render(root) {
      const s = store.state;
      let show = "open", sub = "";

      function draw() {
        if (!root.classList.contains("view-mistakes")) return; // navigated away
        const all = store.state.mistakes;
        const list = all.filter((m) => (show === "all" || (show === "open" ? !m.resolved : m.resolved)) && (!sub || D.concept(m.c)?.s === sub));
        const freq = {}; all.filter((m) => !m.resolved).forEach((m) => (freq[m.c] = (freq[m.c] || 0) + m.count));
        const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
        root.innerHTML = `
        <div class="page-head"><div><div class="eyebrow">${icon("mistake", 14)} ${t("Assessment Center")}</div><h1>${t("Mistake Notebook")}</h1>
          <p>Every wrong answer from exams and practice lands here. Retry them until they're right — mistakes are the fastest route to mastery.</p></div></div>
        <section class="grid g-3" style="margin-bottom:18px">
          <div class="card stat"><div class="ico c4">${icon("mistake", 22)}</div><div><b>${all.filter((m) => !m.resolved).length}</b><small>Open mistakes</small></div></div>
          <div class="card stat"><div class="ico" style="color:var(--ok)">${icon("check", 22)}</div><div><b>${all.filter((m) => m.resolved).length}</b><small>${t("Resolved")}</small></div></div>
          <div class="card stat"><div class="ico c3">${icon("target", 22)}</div><div><b style="font-size:17px">${top ? esc(D.concept(top[0]).name) : "—"}</b><small>Most frequent trap</small></div></div>
        </section>
        <div class="row between" style="margin-bottom:14px">
          <div class="seg" id="show">${[["open", "Open"], ["resolved", t("Resolved")], ["all", "All"]].map(([v, l]) => `<button data-v="${v}" class="${show === v ? "on" : ""}">${l}</button>`).join("")}</div>
          <div class="chips" id="sub"><button class="chip ${!sub ? "on" : ""}" data-s="">All</button>${D.subjects.map((x) => `<button class="chip ${sub === x.id ? "on" : ""}" data-s="${x.id}"><i class="sw" style="background:${x.color}"></i>${x.name}</button>`).join("")}</div>
        </div>
        <div class="stack" id="list">${list.length ? list.map(item).join("") : `<div class="card empty">${icon("check", 34)}<div>${all.length ? "Nothing here." : "No mistakes yet — take an exam in the Exam Simulator and they'll appear here."}</div>${all.length ? "" : `<a class="btn primary" href="#/exams" style="margin-top:14px">${t("Start exam")}</a>`}</div>`}</div>`;
      }
      function item(m) {
        const c = D.concept(m.c);
        return `<div class="card" data-id="${m.id}" style="padding:18px">
          <div class="row between"><div class="row"><span class="tag" style="color:${D.subject(c?.s)?.color}">${esc(c?.name || "")}</span><span class="faint" style="font-size:12px">${m.source} · ${m.date}${m.count > 1 ? ` · <b style="color:var(--bad)">×${m.count}</b>` : ""}</span></div>
            ${m.resolved ? `<span class="tag mastered">${icon("check", 11)} ${t("Resolved")}</span>` : ""}</div>
          <h3 style="font-size:16px;margin:10px 0">${esc(m.q)}</h3>
          <div class="retry"></div>
          <div class="ans" style="font-size:13.5px"><div style="color:var(--bad)">${icon("x", 14)} You answered: ${esc(m.yours)}</div><div style="color:var(--ok);margin-top:4px">${icon("check", 14)} Correct: <b>${esc(m.correct)}</b></div>
            <p class="muted" style="font-size:13px;margin-top:6px">${esc(m.e || "")}</p></div>
          <div class="row" style="margin-top:12px">
            ${m.o ? `<button class="btn sm primary" data-act="retry">${icon("reset", 13)} ${t("Retry")}</button>` : ""}
            <a class="btn sm ghost" href="#/tutor?q=${encodeURIComponent(`I answered “${m.yours}” to: “${m.q}”. The correct answer is “${m.correct}”. Explain my misconception and how to avoid it.`)}">${icon("chat", 13)} Why was I wrong?</a>
            <a class="btn sm ghost" href="#/universe?c=${m.c}">${icon("orbit", 13)} Lesson</a>
            <button class="btn sm ghost" data-act="toggle">${m.resolved ? "Reopen" : icon("check", 13) + " Mark resolved"}</button>
            <button class="icon-btn" data-act="del" style="width:30px;height:30px;margin-inline-start:auto">${icon("trash", 14)}</button></div></div>`;
      }

      const onClick = (e) => {
        const sb = e.target.closest("#show [data-v]"); if (sb) { show = sb.dataset.v; draw(); return; }
        const sc = e.target.closest("#sub [data-s]"); if (sc) { sub = sc.dataset.s; draw(); return; }
        const b = e.target.closest("[data-act]"); if (!b) return;
        const card = b.closest("[data-id]"), m = s.mistakes.find((x) => x.id === card.dataset.id);
        if (b.dataset.act === "toggle") { m.resolved = !m.resolved; store.commit(); draw(); }
        if (b.dataset.act === "del") { s.mistakes = s.mistakes.filter((x) => x !== m); store.commit(); draw(); }
        if (b.dataset.act === "retry") {
          card.querySelector(".ans").style.display = "none"; b.remove();
          const order = m.o.map((o, i) => i).sort(() => Math.random() - 0.5);
          const box = card.querySelector(".retry");
          box.innerHTML = order.map((i) => `<button class="opt" data-o="${i}">${esc(m.o[i])}</button>`).join("");
          box.onclick = (ev) => {
            const ob = ev.target.closest("[data-o]"); if (!ob || box.dataset.done) return; box.dataset.done = 1;
            const ok = +ob.dataset.o === m.a;
            box.querySelectorAll(".opt").forEach((x) => { if (+x.dataset.o === m.a) x.classList.add("right"); else if (x === ob) x.classList.add("wrong"); });
            store.record(m.c, ok, 0.25);
            if (ok) { m.resolved = true; NL.toast("Fixed! Marked as resolved ✦", "success"); } else { m.count++; NL.toast("Not yet — read the explanation and try again later", "info"); }
            store.commit(); setTimeout(draw, 1300);
          };
        }
      };
      root.addEventListener("click", onClick);
      draw();
      return () => root.removeEventListener("click", onClick);
    },
  };
})();
