/* Memory Engine — spaced repetition (1, 2, 4, 7, 14, 30 days) with active recall. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D, date } = NL;

  NL.views.memory = {
    title: "Memory Engine", icon: "cards", desc: "Spaced repetition flashcards with active recall",
    render(root) {
      const s = store.state;
      let sub = "", queue = null, flipped = false, reviewed = 0, startCount = 0;

      function home() {
        queue = null;
        const cards = s.cards.filter((c) => !sub || D.concept(c.cid)?.s === sub);
        const due = store.dueCards().filter((c) => !sub || D.concept(c.cid)?.s === sub);
        const learned = cards.filter((c) => c.step >= 3).length;
        const today = date.today(), fc = [], lbl = [];
        for (let i = 0; i < 14; i++) { const d = date.addDays(today, i); fc.push(i === 0 ? due.length : cards.filter((c) => c.reps > 0 && c.due === d).length); lbl.push(i === 0 ? "today" : date.parseDay(d).getDate()); }
        root.innerHTML = `
        <div class="page-head"><div><div class="eyebrow">${icon("cards", 14)} ${t("Assessment Center")}</div><h1>${t("Memory Engine")}</h1>
          <p>Active recall + spaced repetition. Each card comes back just before you'd forget it — and the intervals adapt to how well you remembered.</p></div>
          <button class="btn ghost" id="add">${icon("plus", 15)} New card</button></div>
        <div class="chips" id="sub" style="margin-bottom:18px"><button class="chip ${!sub ? "on" : ""}" data-s="">All decks</button>${D.subjects.map((x) => `<button class="chip ${sub === x.id ? "on" : ""}" data-s="${x.id}"><i class="sw" style="background:${x.color}"></i>${x.name}</button>`).join("")}</div>
        <section class="grid g-3">
          <div class="card hero span-2" style="display:flex;align-items:center;gap:28px;flex-wrap:wrap">
            ${NL.chart.ring(cards.length ? learned / cards.length : 0, 150, 13, "url(#gradA)", due.length + "")}
            <div style="flex:1;min-width:220px">
              <div class="faint" style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em">${t("Cards due")}</div>
              <h2 style="font-size:26px;margin:6px 0 4px">${due.length ? `${due.length} card${due.length > 1 ? "s" : ""} ready` : "All caught up ✦"}</h2>
              <p class="muted">${cards.length} cards · ${learned} well learned · ${cards.filter((c) => c.reps === 0).length} not seen yet (up to 20 new a day) · about ${Math.max(1, Math.round(due.length * 0.25))} min</p>
              <div class="row" style="margin-top:16px"><button class="btn primary lg" id="go" ${due.length ? "" : "disabled"}>${icon("play", 16)} ${t("Start review")}</button>
                ${!due.length && cards.length ? `<button class="btn ghost" id="cram">${icon("zap", 15)} Practise ahead</button>` : ""}</div>
            </div>
          </div>
          <div class="card">
            <div class="card-head">${icon("stairs")}<h3>Review ladder</h3></div>
            <div class="ladder">${store.ladder.map((d, i) => `<span>day ${d}</span>${i < store.ladder.length - 1 ? icon("chev", 12) : ""}`).join("")}</div>
            <p class="muted" style="font-size:12.5px;margin-top:12px"><b>Good</b> climbs one step, <b>Easy</b> two, <b>Hard</b> repeats the interval, <b>Again</b> sends the card back to today.</p>
          </div>
        </section>
        <section class="card" style="margin-top:18px"><div class="card-head">${icon("calendar")}<h3>Upcoming reviews</h3><span class="sub">next 14 days</span></div>${NL.chart.bars(fc, lbl, 130)}</section>`;
        root.querySelector("#sub").onclick = (e) => { const b = e.target.closest("[data-s]"); if (b) { sub = b.dataset.s; home(); } };
        root.querySelector("#go").onclick = () => begin(due);
        root.querySelector("#cram")?.addEventListener("click", () => begin(cards.slice().sort((a, b) => a.due.localeCompare(b.due)).slice(0, 15)));
        root.querySelector("#add").onclick = addCard;
      }

      function begin(list) {
        queue = list.slice().sort(() => Math.random() - 0.5).slice(0, 40); reviewed = 0; startCount = queue.length; flipped = false; card();
      }

      function nextLabel(c, g) {
        if (g === 0) return "now";
        const step = g === 1 ? c.step : Math.min(c.step + (g === 2 ? 1 : 2), store.ladder.length - 1);
        const d = store.ladder[step]; return d + (d === 1 ? " day" : " days");
      }

      function card() {
        if (!queue.length) {
          root.innerHTML = `<div class="flash-stage" style="text-align:center;padding-top:40px"><div class="chat-empty"><div class="orb">${icon("check", 34)}</div><h2>Session complete!</h2>
            <p class="muted">${reviewed} reviews. Your Learning Twin has been updated. Come back tomorrow — spacing is what makes memories last.</p>
            <div class="row" style="justify-content:center;margin-top:18px"><button class="btn primary" id="back">${icon("cards", 15)} Back to decks</button><a class="btn ghost" href="#/dashboard">${t("Dashboard")}</a></div></div></div>`;
          root.querySelector("#back").onclick = home; return;
        }
        const c = queue[0], cpt = D.concept(c.cid);
        root.innerHTML = `
        <div class="flash-stage">
          <div class="row between" style="margin-bottom:14px"><button class="btn ghost sm" id="exit">${icon("x", 14)} End session</button>
            <span class="faint" style="font-size:12.5px">${reviewed} reviewed · ${queue.length} left</span></div>
          <div class="meter" style="margin-bottom:18px"><i style="width:${(reviewed / Math.max(1, reviewed + queue.length)) * 100}%"></i></div>
          <div class="flash ${flipped ? "flipped" : ""}" id="flash">
            <div class="face front"><span class="tag" style="color:${D.subject(cpt?.s)?.color}">${esc(cpt?.name || "Card")}</span><div>${esc(c.front)}</div><span class="flip-hint">click or press space to reveal</span></div>
            <div class="face back"><span class="tag">${t("Show answer")}</span><div class="prose">${NL.md(c.back)}</div></div>
          </div>
          <div class="grades" id="grades" style="${flipped ? "" : "visibility:hidden"}">
            ${[["Again", 0], ["Hard", 1], ["Good", 2], ["Easy", 3]].map(([l, g]) => `<button class="g${g}" data-g="${g}">${t(l)}<small>${nextLabel(c, g)} · ${g + 1}</small></button>`).join("")}
          </div>
          ${flipped ? "" : `<div class="row" style="justify-content:center;margin-top:18px"><button class="btn primary" id="show">${t("Show answer")}</button></div>`}
        </div>`;
        root.querySelector("#flash").onclick = flip;
        root.querySelector("#show")?.addEventListener("click", flip);
        root.querySelector("#exit").onclick = home;
        root.querySelector("#grades").onclick = (e) => { const b = e.target.closest("[data-g]"); if (b) grade(+b.dataset.g); };
      }
      function flip() { if (!flipped) { flipped = true; card(); } }
      function grade(g) {
        const c = queue.shift();
        store.review(c, g); reviewed++;
        if (g === 0) queue.push(c);
        store.commit(); flipped = false; card();
      }

      function addCard() {
        NL.modal({
          title: icon("plus") + " New flashcard",
          body: `<label class="field"><span>Concept</span><select class="select" id="nc-c">${D.subjects.map((x) => `<optgroup label="${x.name}">${D.conceptsOf(x.id).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</optgroup>`).join("")}</select></label>
            <label class="field"><span>Front (question)</span><textarea class="textarea" id="nc-f" style="min-height:70px"></textarea></label>
            <label class="field"><span>Back (answer)</span><textarea class="textarea" id="nc-b" style="min-height:90px"></textarea></label>`,
          actions: [{ label: t("Cancel") }, { label: t("Save"), kind: "primary", onClick: (w) => {
            const f = w.querySelector("#nc-f").value.trim(), b = w.querySelector("#nc-b").value.trim();
            if (!f || !b) { NL.toast("Fill in both sides", "danger"); return false; }
            s.cards.push({ id: NL.uid(), cid: w.querySelector("#nc-c").value, front: f, back: b, step: 0, due: date.today(), reps: 0, lapses: 0, src: "manual" });
            store.commit(); NL.toast("Card added", "success"); home();
          } }],
        });
      }

      const keys = (e) => {
        if (!queue || !queue.length || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector(".modal-wrap")) return;
        if (e.code === "Space") { e.preventDefault(); flip(); }
        if (flipped && ["1", "2", "3", "4"].includes(e.key)) grade(+e.key - 1);
      };
      document.addEventListener("keydown", keys);
      home();
      return () => document.removeEventListener("keydown", keys);
    },
  };
})();
