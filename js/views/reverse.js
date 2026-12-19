/* Reverse Learning — the student teaches; an AI "student" asks questions and finds the gaps (Feynman technique). */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  function offlineEval(c, text) {
    const tl = " " + text.toLowerCase() + " ";
    const res = c.points.map(([label, kw]) => ({ label, ok: kw.split("|").some((k) => { try { return new RegExp(k, "i").test(tl); } catch { return tl.includes(k); } }) }));
    const covered = res.filter((r) => r.ok), missing = res.filter((r) => !r.ok);
    const words = text.trim().split(/\s+/).length;
    let score = covered.length / res.length;
    if (words < 25) score *= 0.75;
    const qs = missing.slice(0, 2).map((m) => `You didn't mention **${m.label}** — how does that fit into ${c.name}?`);
    if (c.id === "udp" && !qs.length) qs.push("If UDP doesn't guarantee delivery, why would anyone choose it over TCP?");
    if (!qs.length) qs.push(`Great! Can you give me a real-world example of ${c.name}?`, "What's the most common mistake people make with this?");
    return {
      understood: covered.length ? `So, if I got it right: ${c.name} involves ${covered.map((x) => x.label).join(", ")}.` : `Hmm, I'm not sure I understood what ${c.name} is yet.`,
      questions: qs, covered: covered.map((x) => x.label), missing: missing.map((x) => x.label), score: Math.round(score * 100),
      feedback: words < 25 ? "Try a longer explanation — use your own words and one example." : missing.length ? "Good start. Cover the missing points and you'll truly own this concept." : "Excellent — you explained every key point. That's real understanding.",
    };
  }

  const SCHEMA = { type: "object", additionalProperties: false, required: ["understood", "questions", "covered", "missing", "score", "feedback"], properties: {
    understood: { type: "string" }, questions: { type: "array", items: { type: "string" } }, covered: { type: "array", items: { type: "string" } },
    missing: { type: "array", items: { type: "string" } }, score: { type: "integer" }, feedback: { type: "string" } } };

  NL.views.reverse = {
    title: "Reverse Learning", icon: "reverse", desc: "Teach the AI — it asks questions and finds the gaps",
    render(root, params) {
      let cid = params.c && D.concept(params.c) ? params.c : store.weakest(6).find((w) => w.m >= 0.4)?.c.id || D.concepts[0].id;
      let convo = [], last = null;

      function draw() {
        const c = D.concept(cid);
        root.innerHTML = `
        <div class="page-head"><div><div class="eyebrow">${icon("reverse", 14)} ${t("Learning Center")}</div><h1>${t("Reverse Learning")}</h1>
          <p>Become the teacher. Explain a concept to <b>Sami</b>, a curious AI classmate. Sami asks the questions a real student would, exposing the parts you haven't fully understood yet — the Feynman technique.</p></div></div>
        <div class="rev">
          <section class="card">
            <div class="row" style="margin-bottom:14px">
              <select class="select" id="cpt" style="flex:1">${D.subjects.map((x) => `<optgroup label="${x.name}">${D.conceptsOf(x.id).map((k) => `<option value="${k.id}" ${k.id === cid ? "selected" : ""}>${esc(k.name)} — ${NL.pct(store.mastery(k.id))}</option>`).join("")}</optgroup>`).join("")}</select>
              <button class="btn ghost" id="restart">${icon("reset", 14)} Restart</button>
            </div>
            <div class="student-bot"><span class="who">🤔</span><div><b>Sami</b><p class="muted" style="font-size:13.5px">Hi! I've never heard of <b>${esc(c.name)}</b>. Can you explain it to me like I'm your classmate? Use your own words and an example.</p></div></div>
            <div id="convo"></div>
            <textarea class="textarea" id="exp" style="margin-top:14px;min-height:150px" placeholder="${convo.length ? "Answer Sami's question…" : "Explain " + esc(c.name) + " in your own words…"}"></textarea>
            <div class="row between" style="margin-top:10px"><span class="faint" style="font-size:12px" id="wc">0 words</span>
              <button class="btn primary" id="eval">${icon("sparkles", 15)} ${convo.length ? "Answer Sami" : t("Evaluate my explanation")}</button></div>
          </section>
          <aside class="stack" style="gap:18px">
            <div class="card" id="result">${resultHtml()}</div>
            <div class="card"><div class="card-head">${icon("book")}<h3>Reference lesson</h3></div>
              ${last ? `<div class="prose" style="font-size:13.5px">${NL.md(c.lesson)}</div>` : `<p class="muted" style="font-size:13px">${icon("lock", 14)} Hidden until you've tried explaining — recalling first is what makes it stick.</p>`}</div>
          </aside>
        </div>`;
        drawConvo();
        const ta = root.querySelector("#exp");
        ta.oninput = () => (root.querySelector("#wc").textContent = (ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0) + " words");
        root.querySelector("#cpt").onchange = (e) => { cid = e.target.value; convo = []; last = null; history.replaceState(null, "", "#/reverse?c=" + cid); draw(); };
        root.querySelector("#restart").onclick = () => { convo = []; last = null; draw(); };
        root.querySelector("#eval").onclick = evaluate;
      }

      function resultHtml() {
        if (!last) return `<div class="card-head">${icon("target")}<h3>Understanding check</h3></div><p class="muted" style="font-size:13px">After you explain, you'll see which key ideas you covered, what's missing and Sami's follow-up questions.</p>`;
        return `<div class="card-head">${icon("target")}<h3>Understanding check</h3></div>
          <div class="row" style="gap:18px">${NL.chart.ring(last.score / 100, 96, 9, last.score >= 75 ? "#34d399" : last.score >= 50 ? "#fbbf24" : "#fb7185", last.score + "%")}<p class="muted" style="flex:1;font-size:13px">${esc(last.feedback)}</p></div>
          <div class="divider"></div>
          <div class="cover">${last.covered.map((x) => `<div><span class="ok">${icon("check", 15)}</span>${esc(x)}</div>`).join("")}${last.missing.map((x) => `<div><span class="no">${icon("x", 15)}</span><span class="muted">${esc(x)}</span></div>`).join("")}</div>`;
      }
      function drawConvo() {
        root.querySelector("#convo").innerHTML = convo.map((m) => m.role === "user"
          ? `<div class="msg user" style="margin-top:12px;max-width:none"><div class="who">${esc((store.state.profile.name || "Y")[0])}</div><div class="bubble" style="white-space:pre-wrap">${esc(m.text)}</div></div>`
          : `<div class="student-bot"><span class="who">🤔</span><div class="prose" style="font-size:13.5px"><p>${esc(m.r.understood)}</p>${m.r.questions.map((q) => `<p><b>❓</b> ${NL.md(q).replace(/^<p>|<\/p>$/g, "")}</p>`).join("")}</div></div>`).join("");
      }

      async function evaluate() {
        const ta = root.querySelector("#exp"), text = ta.value.trim(), c = D.concept(cid);
        if (text.split(/\s+/).length < 5) return NL.toast("Write at least a couple of sentences first", "info");
        const btn = root.querySelector("#eval"); btn.disabled = true; btn.innerHTML = `<span class="typing"><i></i><i></i><i></i></span> Sami is thinking…`;
        convo.push({ role: "user", text });
        const all = convo.filter((m) => m.role === "user").map((m) => m.text).join("\n\n");
        let r;
        if (NL.ai.online()) {
          try {
            r = await NL.ai.json({
              effort: "medium",
              system: `You are Sami, a curious, friendly classmate who knows nothing about "${c.name}". The student is teaching you (Feynman technique). Never lecture or give the answer. ${NL.ai.langInstruction()}\nRubric (hidden key points): ${c.points.map((p) => p[0]).join("; ")}.\nReference lesson (for your judgement only): ${c.lesson}`,
              prompt: `The student's explanation so far (including answers to your earlier questions):\n"""${all}"""\n\nReturn: 'understood' = one sentence restating what you understood, in a student's voice; 'questions' = 1-2 probing follow-up questions targeting the weakest or missing parts (like a real curious student, e.g. "why would we use X if Y?"); 'covered' and 'missing' = rubric point labels; 'score' 0-100 for completeness and correctness; 'feedback' = one encouraging, specific sentence for the teacher.`,
              schema: SCHEMA,
            });
          } catch (e) { NL.toast(e.message + " — using offline check", "danger"); }
        }
        if (!r) r = offlineEval(c, all);
        r.score = Math.max(0, Math.min(100, r.score));
        convo.push({ role: "sami", r }); last = r;
        store.record(cid, r.score / 100, 0.2); store.logMinutes(3); store.commit();
        draw();
      }

      draw();
    },
  };
})();
