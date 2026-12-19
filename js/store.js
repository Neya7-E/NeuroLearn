/* NeuroLearn — state, persistence and the Digital Learning Twin model. */
(function () {
  const NL = (window.NL = window.NL || {});
  /** progress saved before accounts existed (kept, and offered for import into an account) */
  const LEGACY_KEYS = ["neurolearn.v2", "neurolearn.v1"];
  const D = NL.data;

  // ---------- date helpers (local time)
  const z = (n) => String(n).padStart(2, "0");
  const dayStr = (d = new Date()) => d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  const parseDay = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return dayStr(d); };
  const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
  NL.date = { dayStr, parseDay, addDays, diffDays, today: () => dayStr() };

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  NL.uid = uid;

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // Memory Engine ladder (days) — adjusted by recall performance
  const LADDER = [1, 2, 4, 7, 14, 30];
  const NEW_PER_DAY = 20;

  /** A brand-new student: no invented scores, exams or activity. The twin fills in from real answers. */
  function seedState() {
    const today = dayStr();
    const mastery = {};
    D.concepts.forEach((c) => (mastery[c.id] = { score: 0, attempts: 0, correct: 0, last: null }));
    const cards = [];
    D.concepts.forEach((c) => cards.push({ id: uid(), cid: c.id, front: "Explain in your own words: " + c.name, back: c.lesson, step: 0, due: today, reps: 0, lapses: 0, src: "concept" }));
    D.questions.forEach((q) => cards.push({ id: uid(), cid: q.c, front: q.q, back: q.o[q.a] + " — " + q.e, step: 0, due: today, reps: 0, lapses: 0, src: "bank" }));
    return {
      v: 2,
      profile: { name: "", lang: "en", theme: "dark", onboarded: false },
      settings: { apiKey: "", model: "claude-opus-5-5", tutorLang: "auto" },
      mastery, history: [], cards, exams: [], mistakes: [], chats: [], groups: [],
      newSeen: { date: today, n: 0 },
      planner: { hoursPerDay: 3, exams: [], tasks: [] },
      focus: { work: 25, brk: 5, sessions: [] },
      activity: {},
    };
  }

  /** Fill in anything an older or partial state is missing, so every view can rely on the shape. */
  function normalize(st) {
    const base = seedState();
    if (!st || typeof st !== "object") return base;
    const out = Object.assign({}, base, st);
    ["profile", "settings", "planner", "focus"].forEach((k) => (out[k] = Object.assign({}, base[k], st[k] || {})));
    if (!out.fun || typeof out.fun !== "object") out.fun = { xp: 0, badges: {}, day: null, counts: {}, claimed: {} };
    if (!Array.isArray(out.duels)) out.duels = [];
    ["history", "cards", "exams", "mistakes", "chats"].forEach((k) => { if (!Array.isArray(out[k])) out[k] = base[k]; });
    ["planner"].forEach(() => { if (!Array.isArray(out.planner.exams)) out.planner.exams = []; if (!Array.isArray(out.planner.tasks)) out.planner.tasks = []; });
    if (!Array.isArray(out.focus.sessions)) out.focus.sessions = [];
    if (!out.activity || typeof out.activity !== "object") out.activity = {};
    out.mastery = Object.assign({}, base.mastery, st.mastery || {});
    if (!out.cards.length) out.cards = base.cards;
    if (!Array.isArray(out.groups)) out.groups = [];
    delete out.demo;
    out.v = 2;
    return out;
  }

  function readLegacy() {
    for (const k of LEGACY_KEYS) {
      try { const raw = localStorage.getItem(k); if (raw) { const st = JSON.parse(raw); if (st && st.mastery) return { key: k, state: st }; } } catch (e) { /* ignore */ }
    }
    return null;
  }

  const listeners = new Set();
  let saveTimer = null;

  const store = {
    /** placeholder until an account is opened (see account.js) */
    state: seedState(),
    /** where the signed-in account's state is saved: { save(state), flush?() } */
    backend: null,
    normalize, seedState, readLegacy, LEGACY_KEYS,
    /** switch to an account's state */
    open(state, backend) { clearTimeout(saveTimer); store.state = normalize(state); store.backend = backend; },
    close() { store.flush(); store.backend = null; store.state = seedState(); },
    save() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => store.flush(), 150);
    },
    flush() {
      clearTimeout(saveTimer);
      if (!store.backend) return;
      try { store.backend.save(store.state); }
      catch (e) { NL.toast && NL.toast("Couldn't save — storage may be full. Export your data from Settings.", "danger"); }
    },
    commit() { store.save(); listeners.forEach((fn) => { try { fn(store.state); } catch (e) { console.error(e); } }); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** clear learning progress; the account (profile, settings, groups) is kept */
    reset() { const keep = { profile: store.state.profile, settings: store.state.settings, groups: store.state.groups, fun: store.state.fun, duels: store.state.duels }; store.state = Object.assign(seedState(), keep); store.commit(); },

    // ---------- Digital Learning Twin
    mastery(cid) { return (store.state.mastery[cid] || { score: 0 }).score; },
    subjectMastery(sid) {
      const cs = D.conceptsOf(sid);
      return cs.reduce((a, c) => a + store.mastery(c.id), 0) / cs.length;
    },
    overall() { return D.subjects.reduce((a, s) => a + store.subjectMastery(s.id), 0) / D.subjects.length; },
    /** "new" = no evidence yet (score exactly 0 is only possible before the first answer) */
    status(score) { return score === 0 ? "new" : score >= 0.75 ? "mastered" : score >= 0.5 ? "learning" : "revise"; },
    assessed(cid) { return (store.state.mastery[cid]?.attempts || 0) > 0; },
    assessedCount(sid) { return D.concepts.filter((c) => (!sid || c.s === sid) && store.assessed(c.id)).length; },
    /** Update a concept estimate from evidence. weight: exam 0.35, practice 0.25, flashcard 0.12 */
    record(cid, correct, weight = 0.25) {
      const m = store.state.mastery[cid] || (store.state.mastery[cid] = { score: 0.3, attempts: 0, correct: 0, last: null });
      const target = correct === true ? 1 : correct === false ? 0 : clamp(correct);
      // the first answers move the estimate a lot; later ones refine it
      const a = Math.max(weight, 1 / (m.attempts + 2));
      m.score = clamp(m.score + a * (target - m.score), 0.02, 0.99);
      m.attempts++; if (correct === true || target >= 0.6) m.correct++;
      m.last = dayStr();
      store.snapshot();
      if (NL.fun) {
        if (weight === 0.2) NL.fun.event("teach");
        else if (weight !== 0.12) { NL.fun.event("answer"); if (correct === true || target >= 0.6) NL.fun.event("correct"); }
      }
    },
    snapshot() {
      const t = dayStr(), h = store.state.history, o = store.overall();
      if (h.length && h[h.length - 1].date === t) h[h.length - 1].overall = o; else h.push({ date: t, overall: o });
      if (h.length > 120) h.shift();
    },
    /** weakest assessed concepts; all=true also includes not-yet-assessed ones (as 0) */
    weakest(n = 5, sid, all = false) {
      return D.concepts.filter((c) => (!sid || c.s === sid) && (all || store.assessed(c.id)))
        .map((c) => ({ c, m: store.mastery(c.id) }))
        .sort((a, b) => a.m - b.m).slice(0, n);
    },
    /** first concept in a subject whose prerequisites are reasonably mastered but itself is not */
    nextToLearn(sid) {
      const cs = D.conceptsOf(sid);
      return cs.find((c) => store.mastery(c.id) < 0.75 && c.req.every((r) => store.mastery(r) >= 0.5)) || cs.slice().sort((a, b) => store.mastery(a.id) - store.mastery(b.id))[0];
    },
    twinSummary() {
      const lines = D.subjects.map((s) => `${s.name}: ${Math.round(store.subjectMastery(s.id) * 100)}%`);
      if (!store.assessedCount()) return "No evidence yet: the student hasn't answered any questions, so their level is unknown. Ask a quick question to gauge their level before going deep.";
      const weak = store.weakest(5).map((w) => `${w.c.name} (${Math.round(w.m * 100)}%)`);
      const untested = D.subjects.filter((x) => !store.assessedCount(x.id)).map((x) => x.name);
      return `Estimated mastery by subject (concepts never practised count as 0) — ${lines.join(", ")}. Weakest practised concepts: ${weak.join(", ")}.${untested.length ? " Not assessed yet: " + untested.join(", ") + "." : ""}`;
    },

    // ---------- Memory Engine
    ladder: LADDER,
    /** reviews due + today's allowance of new cards (so 100+ cards don't land on day one) */
    dueCards(day = dayStr()) {
      const st = store.state, ns = st.newSeen && st.newSeen.date === dayStr() ? st.newSeen.n : 0;
      const reviews = st.cards.filter((c) => c.reps > 0 && c.due <= day);
      const fresh = st.cards.filter((c) => c.reps === 0 && c.due <= day).slice(0, Math.max(0, NEW_PER_DAY - ns));
      return reviews.concat(fresh);
    },
    /** grade: 0 again, 1 hard, 2 good, 3 easy */
    review(card, grade) {
      const t = dayStr();
      if (grade === 0) { card.step = 0; card.lapses++; card.due = t; }
      else {
        if (grade === 2) card.step = Math.min(card.step + 1, LADDER.length - 1);
        if (grade === 3) card.step = Math.min(card.step + 2, LADDER.length - 1);
        card.due = addDays(t, LADDER[card.step]);
      }
      if (card.reps === 0) {
        const t0 = dayStr(), st = store.state;
        if (!st.newSeen || st.newSeen.date !== t0) st.newSeen = { date: t0, n: 0 };
        st.newSeen.n++;
      }
      card.reps++;
      store.record(card.cid, [0, 0.55, 0.85, 1][grade], 0.12);
      NL.fun && NL.fun.event("card");
    },

    // ---------- activity + streak
    logMinutes(min) {
      const t = dayStr();
      store.state.activity[t] = (store.state.activity[t] || 0) + min;
      if (NL.fun && min > 0) NL.fun.event("focus", min, { silent: true });
    },
    toggleTask(task) {
      task.done = !task.done;
      const t = dayStr(), a = store.state.activity;
      if (task.done) { store.logMinutes(task.minutes); NL.fun && NL.fun.event("task"); }
      else { a[t] = Math.max(0, (a[t] || 0) - task.minutes); if (!a[t]) delete a[t]; }
      return task.done;
    },
    streak() {
      let n = 0, d = dayStr();
      if (!store.state.activity[d]) d = addDays(d, -1);
      while (store.state.activity[d]) { n++; d = addDays(d, -1); }
      return n;
    },
    weekMinutes() {
      let s = 0; const t = dayStr();
      for (let i = 0; i < 7; i++) s += store.state.activity[addDays(t, -i)] || 0;
      return s;
    },
  };

  NL.store = store;

  /** Mistake Notebook entry (deduplicated per question) */
  NL.addMistake = function (q, picked, source) {
    const list = store.state.mistakes;
    const yours = picked >= 0 && q.o[picked] != null ? q.o[picked] : "(no answer)";
    const ex = list.find((m) => m.qid === q.id && q.id);
    if (ex) { ex.count++; ex.date = dayStr(); ex.resolved = false; ex.yours = yours; return; }
    list.unshift({ id: uid(), qid: q.id || null, c: q.c, q: q.q, o: q.o, a: q.a, e: q.e, yours, correct: q.o[q.a], source, date: dayStr(), count: 1, resolved: false });
    if (list.length > 300) list.pop();
  };
})();
