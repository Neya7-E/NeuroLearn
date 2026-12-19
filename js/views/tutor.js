/* AI Personal Tutor — chat with learning modes, grounded in the Twin + Smart Library (RAG). */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  const MODES = [
    ["learn", "Learn", "Understand a new topic from scratch"],
    ["revision", "Revision", "Recap what you've studied before"],
    ["practice", "Practice", "Exercises with corrections"],
    ["exam", "Exam", "Independent assessment, no hints"],
    ["oral", "Oral", "Language & presentation practice"],
    ["discovery", "Discovery", "Solve it yourself with progressive hints"],
  ];

  NL.views.tutor = {
    title: "AI Tutor", icon: "chat", desc: "Explanations at your level, in Arabic, French or English",
    render(root, params) {
      const s = store.state;
      s.settings.tutorMode = s.settings.tutorMode || "learn";
      let busy = false;

      root.innerHTML = `
      <div class="tutor">
        <section class="card chat">
          <div class="chat-top">
            <div class="seg" id="modes">${MODES.map((m) => `<button data-m="${m[0]}" title="${m[2]}" class="${s.settings.tutorMode === m[0] ? "on" : ""}">${t(m[1])}</button>`).join("")}</div>
            <div class="row" style="margin-inline-start:auto">
              <select class="select" id="tlang" style="width:auto;padding-block:7px" title="Answer language">
                ${[["auto", "Auto language"], ["en", "English"], ["fr", "Français"], ["ar", "العربية"]].map(([v, l]) => `<option value="${v}" ${s.settings.tutorLang === v ? "selected" : ""}>${l}</option>`).join("")}
              </select>
              <button class="icon-btn" id="clear" title="New conversation">${icon("reset", 16)}</button>
            </div>
          </div>
          <div class="msgs" id="msgs"></div>
          <form class="composer" id="form">
            <textarea class="textarea" id="q" rows="1" placeholder="${t("Ask anything…")}"></textarea>
            <button class="btn primary" id="send" type="submit" style="height:46px">${icon("send", 16)}</button>
          </form>
        </section>
        <aside class="card side" style="overflow-y:auto">
          <div class="card-head">${icon("radar")}<h3>What the tutor knows</h3></div>
          <p class="muted" style="font-size:13px;margin-bottom:12px">Answers adapt to your Digital Learning Twin and are grounded in your lessons and uploaded files.</p>
          <div class="faint" style="font-size:12px;font-weight:600;margin-bottom:6px">Focus areas</div>
          ${store.assessedCount() ? "" : `<p class="muted" style="font-size:13px">Nothing assessed yet. Your first answers (exams, practice, flashcards) teach the tutor your level. <a href="#/exams?diag=1" style="text-decoration:underline">Take a 5-question diagnostic</a>.</p>`}
          ${store.weakest(4).map((w) => `<div class="subj-row" style="grid-template-columns:1fr 70px 38px"><span>${esc(w.c.name)}</span><div class="meter ${w.m >= .5 ? "warn" : "bad"}"><i style="width:${w.m * 100}%"></i></div><b>${NL.pct(w.m)}</b></div>`).join("")}
          <div class="divider"></div>
          <div id="mode-desc"></div>
          <div class="divider"></div>
          <div class="li" style="cursor:pointer" onclick="NL.go('library')"><span class="ico">${icon("book")}</span><div class="grow"><b id="doc-count">Library</b><small>Searched for every question</small></div></div>
          ${NL.ai.backend() === "gemini" ? `<div class="callout" style="margin-top:14px">${icon("lock")}<div><b>Free AI by Google Gemini.</b> Don't share personal information with the tutor. For Claude, add your own key in <a href="#/settings" style="text-decoration:underline">Settings</a>.</div></div>` : ""}
          ${NL.ai.online() ? "" : `<div class="callout warn" style="margin-top:14px">${icon("wifiOff")}<div><b>Offline mode.</b> Answers come from your lessons and library. Add a Claude API key in <a href="#/settings" style="text-decoration:underline">Settings</a> for full explanations, examples and follow-ups.</div></div>`}
        </aside>
      </div>`;

      const msgs = root.querySelector("#msgs"), q = root.querySelector("#q"), form = root.querySelector("#form");
      NL.docs.all().then((d) => (root.querySelector("#doc-count").textContent = `${d.length} document${d.length === 1 ? "" : "s"} in your library`)).catch(() => {});

      const modeDesc = () => {
        const m = MODES.find((x) => x[0] === s.settings.tutorMode);
        root.querySelector("#mode-desc").innerHTML = `<div class="eyebrow" style="margin:0 0 4px">${icon("layers", 13)} ${t(m[1] + " mode")}</div><p class="muted" style="font-size:13px">${m[2]}.</p>`;
      };
      modeDesc();

      function bubble(m) {
        const who = m.role === "user" ? esc((s.profile.name || "S")[0].toUpperCase()) : icon("sparkles", 16);
        const src = m.sources && m.sources.length ? `<div class="src">${m.sources.map((x) => `<span class="tag">${icon(x.startsWith("Lesson") ? "orbit" : "file", 11)} ${esc(x)}</span>`).join("")}</div>` : "";
        return `<div class="msg ${m.role}"><div class="who">${who}</div><div class="bubble">${m.role === "user" ? `<div style="white-space:pre-wrap">${esc(m.content)}</div>` : `<div class="prose">${NL.md(m.content)}</div>`}${src}</div></div>`;
      }

      function renderMsgs() {
        if (!s.chats.length) {
          const weak = store.weakest(2), w0 = weak[0]?.c.name || "recursion in Java", w1 = weak[1]?.c.name || "SQL joins";
          const sugg = [
            `Explain ${w0} with a simple example`,
            "Why is UDP useful if it doesn't guarantee delivery?",
            `Give me a practice exercise on ${w1}`,
            "How should I organise my revision for exam week?",
          ];
          msgs.innerHTML = `<div class="chat-empty"><div class="orb">${icon("sparkles", 34)}</div>
            <h2>What do you want to understand today?</h2>
            <p class="muted">I explain at your level, give examples, exercises and progressive hints — in Arabic, French or English.</p>
            <div class="suggest">${sugg.map((x) => `<button data-s="${esc(x)}">${esc(x)}</button>`).join("")}</div></div>`;
          return;
        }
        msgs.innerHTML = s.chats.map(bubble).join("");
        msgs.scrollTop = msgs.scrollHeight;
      }

      async function send(text) {
        text = text.trim(); if (!text || busy) return;
        busy = true; root.querySelector("#send").disabled = true;
        s.chats.push({ role: "user", content: text });
        NL.fun.event("tutor");
        renderMsgs();
        const el = document.createElement("div");
        el.className = "msg assistant";
        el.innerHTML = `<div class="who">${icon("sparkles", 16)}</div><div class="bubble"><div class="prose"><span class="typing"><i></i><i></i><i></i></span></div></div>`;
        msgs.appendChild(el); msgs.scrollTop = msgs.scrollHeight;
        const prose = el.querySelector(".prose");
        const hits = await NL.ai.retrieve(text, 4);
        const sources = [...new Set(hits.map((h) => h.src))];
        let answer = "";
        if (NL.ai.online()) {
          const context = hits.map((h) => `[${h.src}]\n${h.text}`).join("\n\n");
          const history = s.chats.slice(-14).map((m) => ({ role: m.role, content: m.content }));
          while (history.length && history[0].role !== "user") history.shift();
          let raf = 0;
          try {
            answer = await NL.ai.stream({
              system: NL.ai.tutorSystem(s.settings.tutorMode, context), messages: history,
              onText: (_, full) => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; prose.innerHTML = NL.md(full); msgs.scrollTop = msgs.scrollHeight; }); },
            });
          } catch (e) {
            answer = `> ⚠ ${e.message}\n\n` + (await NL.ai.offlineAnswer(text, s.settings.tutorMode));
          }
          cancelAnimationFrame(raf);
        } else {
          answer = await NL.ai.offlineAnswer(text, s.settings.tutorMode);
          await new Promise((r) => setTimeout(r, 450));
        }
        s.chats.push({ role: "assistant", content: answer, sources });
        if (s.chats.length > 80) s.chats.splice(0, s.chats.length - 80);
        store.logMinutes(1);
        store.commit();
        busy = false; const sb = root.querySelector("#send"); if (sb) sb.disabled = false;
        renderMsgs();
      }

      renderMsgs();
      form.addEventListener("submit", (e) => { e.preventDefault(); const v = q.value; q.value = ""; q.style.height = ""; send(v); });
      q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
      q.addEventListener("input", () => { q.style.height = "auto"; q.style.height = Math.min(180, q.scrollHeight) + "px"; });
      msgs.addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (b) send(b.dataset.s); });
      root.querySelector("#modes").addEventListener("click", (e) => {
        const b = e.target.closest("[data-m]"); if (!b) return;
        s.settings.tutorMode = b.dataset.m; store.commit();
        root.querySelectorAll("#modes button").forEach((x) => x.classList.toggle("on", x === b)); modeDesc();
      });
      root.querySelector("#tlang").addEventListener("change", (e) => { s.settings.tutorLang = e.target.value; store.commit(); });
      root.querySelector("#clear").addEventListener("click", () => { s.chats = []; store.commit(); renderMsgs(); });

      if (params.c && D.concept(params.c)) send(`Explain “${D.concept(params.c).name}” to me at my level, with an example and a quick exercise.`);
      else if (params.q) send(params.q);
      else setTimeout(() => q.focus(), 100);
    },
  };
})();
