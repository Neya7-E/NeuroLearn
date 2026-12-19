/* NeuroLearn — motivation layer: XP & levels, daily quests, badges, confetti, colour themes.
   Everything is earned from real activity recorded by the store (answers, flashcards, focus, exams…). */
(function () {
  const NL = window.NL;

  // ---------- colour themes (accent palettes)
  const ACCENTS = [
    { id: "violet", name: "Aurora", style: "Glass & glow", font: "Inter", a: "#8b7bff", b: "#22d3ee" },
    { id: "ocean", name: "Ocean", style: "Calm waves", font: "Lexend", a: "#3b82f6", b: "#2dd4bf" },
    { id: "sunset", name: "Sunset", style: "Retro sun", font: "Poppins", a: "#f97316", b: "#ec4899" },
    { id: "forest", name: "Forest", style: "Organic leaves", font: "Nunito", a: "#22c55e", b: "#06b6d4" },
    { id: "rose", name: "Blossom", style: "Soft petals", font: "Quicksand", a: "#f43f5e", b: "#a855f7" },
    { id: "gold", name: "Gold", style: "Classic luxury", font: "Playfair Display", a: "#f59e0b", b: "#f43f5e" },
    { id: "mint", name: "Mint", style: "Clean & minimal", font: "Manrope", a: "#10b981", b: "#a3e635" },
    { id: "night", name: "Midnight", style: "Neon stars", font: "Space Grotesk", a: "#6366f1", b: "#0ea5e9" },
  ];
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",");
  function applyAccent(id) {
    const x = ACCENTS.find((y) => y.id === id) || ACCENTS[0], r = document.documentElement.style;
    r.setProperty("--violet", x.a); r.setProperty("--cyan", x.b); r.setProperty("--acc-rgb", hexRgb(x.a)); r.setProperty("--acc2-rgb", hexRgb(x.b));
    r.setProperty("--grad", `linear-gradient(135deg, ${x.a} 0%, ${x.b} 100%)`);
    document.querySelectorAll("#gradA stop").forEach((s, i) => s.setAttribute("stop-color", i ? x.b : x.a));
    document.querySelectorAll("#gradFade stop").forEach((s) => s.setAttribute("stop-color", x.a));
    document.documentElement.dataset.accent = x.id;
    paintLogos();
  }

  // ---------- logo: the same "N" network mark, dressed for each design
  let logoN = 0;
  function logo(size = 36, id) {
    const x = ACCENTS.find((y) => y.id === (id || document.documentElement.dataset.accent)) || ACCENTS[0];
    const k = "lg" + (++logoN), a = x.a, b = x.b;
    const grad = (dir = 'x1="0" y1="0" x2="1" y2="1"') => `<linearGradient id="${k}a" ${dir}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const gloss = `<radialGradient id="${k}g" cx=".22" cy=".12" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
    const N = (stroke = "#fff", w = 6, dot = a, t = "") => `<g${t ? ` transform="${t}"` : ""}><path d="M19 45V21L45 43V19" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="19" cy="45" r="5.2"/><circle cx="45" cy="19" r="5.2"/></g><g fill="${dot}"><circle cx="19" cy="45" r="2.1"/><circle cx="45" cy="19" r="2.1"/></g></g>`;
    const D = {
      violet: () => [grad() + gloss, `<rect width="64" height="64" rx="18" fill="url(#${k}a)"/><rect width="64" height="64" rx="18" fill="url(#${k}g)"/><rect x=".75" y=".75" width="62.5" height="62.5" rx="17.3" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.5"/><g stroke="#fff" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"><path d="M19 45 11 52M45 19l8-7M19 20l-8-7M45 44l8 7"/></g><g fill="#fff"><circle cx="11" cy="52" r="2"/><circle cx="53" cy="12" r="2"/><circle cx="11" cy="13" r="1.6" opacity=".8"/><circle cx="53" cy="51" r="1.6" opacity=".8"/></g>` + N()],
      ocean: () => [grad('x1="0" y1="0" x2="0" y2="1"'), `<rect width="64" height="64" rx="22" fill="url(#${k}a)"/><g fill="none" stroke="#fff" stroke-linecap="round"><path d="M4 52c6-4 10-4 15 0s10 4 15 0 10-4 15 0 10 4 11 1" stroke-opacity=".5" stroke-width="2.4"/><path d="M6 58c6-3 9-3 13 0s9 3 13 0 9-3 13 0 9 3 13 0" stroke-opacity=".28" stroke-width="2"/></g>` + N("#fff", 6, a, "translate(0 -3)")],
      sunset: () => [grad('x1="0" y1="0" x2="0" y2="1"') + `<mask id="${k}m"><circle cx="32" cy="32" r="31" fill="#fff"/><g fill="#000"><rect x="0" y="46" width="64" height="2.2"/><rect x="0" y="51.5" width="64" height="3"/><rect x="0" y="57.5" width="64" height="4"/></g></mask>`, `<circle cx="32" cy="32" r="31" fill="url(#${k}a)" mask="url(#${k}m)"/>` + N("#fff", 6, a, "translate(4.5 3.5) scale(.86)")],
      forest: () => [grad(), `<path d="M5 59C5 24 22 5 59 5c0 35-19 54-54 54Z" fill="url(#${k}a)"/><path d="M9 55 52 12" stroke="#fff" stroke-opacity=".22" stroke-width="1.6" stroke-linecap="round"/>` + N("#fff", 6, a, "translate(5 5) scale(.84)")],
      rose: () => [grad(), `<g fill="url(#${k}a)"><circle cx="32" cy="17" r="15"/><circle cx="47" cy="32" r="15"/><circle cx="32" cy="47" r="15"/><circle cx="17" cy="32" r="15"/><circle cx="32" cy="32" r="16"/></g><g fill="#fff" opacity=".22"><circle cx="32" cy="11" r="3"/><circle cx="53" cy="32" r="3"/><circle cx="32" cy="53" r="3"/><circle cx="11" cy="32" r="3"/></g>` + N("#fff", 6.5, a, "translate(6.5 6.5) scale(.8)")],
      gold: () => [grad(), `<path d="M19 2h26l17 17v26L45 62H19L2 45V19Z" fill="url(#${k}a)"/><path d="M21 7h22l14 14v22L43 57H21L7 43V21Z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.3"/><path d="M32 3.6l1.3 2.7 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4Z" fill="#fff"/>` + N("#fff", 5, a, "translate(6.4 7.4) scale(.8)")],
      mint: () => ["", `<circle cx="32" cy="32" r="31" fill="${a}"/><circle cx="50" cy="14" r="6" fill="${b}"/>` + `<path d="M19 45V21L45 43V19" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(3.2 3.2) scale(.9)"/>`],
      night: () => [grad() + `<filter id="${k}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`, `<rect width="64" height="64" rx="16" fill="#0b1022"/><rect x="1.5" y="1.5" width="61" height="61" rx="14.5" fill="none" stroke="url(#${k}a)" stroke-width="2"/><g fill="#fff"><circle cx="12" cy="13" r="1.2"/><circle cx="52" cy="52" r="1"/><circle cx="54" cy="30" r=".9" opacity=".7"/><circle cx="10" cy="38" r=".8" opacity=".6"/><path d="M50 9l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z"/></g><g filter="url(#${k}f)"><path d="M19 45V21L45 43V19" fill="none" stroke="url(#${k}a)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19" cy="45" r="4.4" fill="${b}"/><circle cx="45" cy="19" r="4.4" fill="${a}"/></g>`],
    };
    const [defs, body] = (D[x.id] || D.violet)();
    return `<svg class="nl-logo" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="NeuroLearn"><defs>${defs}</defs>${body}</svg>`;
  }
  function paintLogos() {
    document.querySelectorAll("[data-logo]").forEach((el) => { el.innerHTML = logo(+el.dataset.logo || 36); });
    const fav = document.querySelector('link[rel="icon"]');
    if (fav) { fav.href = "data:image/svg+xml," + encodeURIComponent(logo(64).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')); }
  }
  const accentPicker = (cur) => `<div class="accent-picker">${ACCENTS.map((x) => `<button type="button" data-accent="${x.id}" class="${(cur || "violet") === x.id ? "on" : ""}" title="${x.name} — ${x.style}" style="--a:${x.a};--b:${x.b}"><i>${logo(24, x.id)}</i><span>${x.name}<em style="font-family:'${x.font}',sans-serif">Aa</em></span><small>${x.style}</small></button>`).join("")}</div>`;

  // ---------- levels
  const TITLES = ["Curious Mind", "Explorer", "Apprentice", "Scholar", "Strategist", "Expert", "Mentor", "Master", "Sage", "Legend"];
  const need = (lvl) => 100 + (lvl - 1) * 60; // XP to go from lvl to lvl+1
  function levelOf(xp) {
    let lvl = 1, left = xp;
    while (left >= need(lvl)) { left -= need(lvl); lvl++; }
    return { level: lvl, into: left, need: need(lvl), title: TITLES[Math.min(TITLES.length - 1, Math.floor((lvl - 1) / 2))] };
  }

  // ---------- daily quests (3 a day, the same all day)
  const QUESTS = [
    { id: "answers", goal: 10, xp: 40, ic: "target", text: "Answer 10 questions", go: "exams" },
    { id: "cards", goal: 15, xp: 40, ic: "cards", text: "Review 15 flashcards", go: "memory" },
    { id: "focus", goal: 25, xp: 50, ic: "focus", text: "Focus for 25 minutes", go: "focus" },
    { id: "exam", goal: 1, xp: 50, ic: "exam", text: "Finish a mock exam", go: "exams" },
    { id: "teach", goal: 1, xp: 45, ic: "reverse", text: "Teach a concept to Sami", go: "reverse" },
    { id: "tutor", goal: 3, xp: 30, ic: "chat", text: "Ask the tutor 3 questions", go: "tutor" },
    { id: "tasks", goal: 2, xp: 40, ic: "calendar", text: "Complete 2 planned tasks", go: "planner" },
    { id: "correct", goal: 8, xp: 45, ic: "check", text: "Get 8 answers right", go: "exams" },
    { id: "duel", goal: 1, xp: 60, ic: "zap", text: "Play a challenge with friends", go: "challenges" },
  ];
  const seed = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); };
  function todaysQuests() {
    const r = seed(NL.date.today() + (NL.store.state.profile.memberId || "")), pool = QUESTS.slice();
    const out = []; while (out.length < 3) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return out;
  }

  // ---------- badges
  const answers = (s) => Object.values(s.mastery).reduce((a, m) => a + (m.attempts || 0), 0);
  const BADGES = [
    { id: "first", ic: "sparkles", name: "First step", desc: "Answer your first question", test: (s) => answers(s) >= 1 },
    { id: "a100", ic: "target", name: "Centurion", desc: "Answer 100 questions", test: (s) => answers(s) >= 100 },
    { id: "a500", ic: "target", name: "Question machine", desc: "Answer 500 questions", test: (s) => answers(s) >= 500 },
    { id: "exam1", ic: "exam", name: "Exam ready", desc: "Finish your first mock exam", test: (s) => s.exams.length >= 1 },
    { id: "perfect", ic: "check", name: "Flawless", desc: "Score 100% on an exam", test: (s) => s.exams.some((e) => e.total && e.correct === e.total) },
    { id: "s3", ic: "flame", name: "On fire", desc: "3-day study streak", test: () => NL.store.streak() >= 3 },
    { id: "s7", ic: "flame", name: "Unstoppable", desc: "7-day study streak", test: () => NL.store.streak() >= 7 },
    { id: "s30", ic: "flame", name: "Habit master", desc: "30-day study streak", test: () => NL.store.streak() >= 30 },
    { id: "m5", ic: "orbit", name: "Star collector", desc: "Master 5 concepts", test: (s) => Object.values(s.mastery).filter((m) => m.score >= 0.75 && m.attempts).length >= 5 },
    { id: "m20", ic: "orbit", name: "Galaxy brain", desc: "Master 20 concepts", test: (s) => Object.values(s.mastery).filter((m) => m.score >= 0.75 && m.attempts).length >= 20 },
    { id: "cards100", ic: "cards", name: "Memory athlete", desc: "100 flashcard reviews", test: (s) => s.cards.reduce((a, c) => a + (c.reps || 0), 0) >= 100 },
    { id: "focus10", ic: "focus", name: "Deep worker", desc: "10 hours of study", test: (s) => Object.values(s.activity).reduce((a, b) => a + b, 0) >= 600 },
    { id: "group", ic: "users", name: "Team player", desc: "Join or create a study group", test: (s) => (s.groups || []).some((g) => g.status === "member" || g.status === "owner") },
    { id: "duelwin", ic: "zap", name: "Champion", desc: "Win a challenge against friends", test: (s) => (s.duels || []).some((d) => d.rank === 1 && d.players > 1) },
    { id: "night", ic: "moon", name: "Night owl", desc: "Study after 10 pm", test: (s) => !!(s.fun && s.fun.night) },
    { id: "early", ic: "sun", name: "Early bird", desc: "Study before 7 am", test: (s) => !!(s.fun && s.fun.early) },
    { id: "lvl5", ic: "stairs", name: "Rising star", desc: "Reach level 5", test: (s) => levelOf(s.fun?.xp || 0).level >= 5 },
    { id: "lvl10", ic: "stairs", name: "Legend in the making", desc: "Reach level 10", test: (s) => levelOf(s.fun?.xp || 0).level >= 10 },
  ];

  // ---------- state helpers
  function F() {
    const s = NL.store.state;
    if (!s.fun) s.fun = { xp: 0, badges: {}, day: null, counts: {}, claimed: {} };
    const t = NL.date.today();
    if (s.fun.day !== t) Object.assign(s.fun, { day: t, counts: {}, claimed: {} });
    return s.fun;
  }

  let quiet = false;
  const fun = {
    ACCENTS, applyAccent, accentPicker, logo, paintLogos, BADGES, levelOf, todaysQuests,
    state: F,
    /** count an activity, award XP, complete quests and unlock badges */
    event(type, n = 1, opts = {}) {
      if (!NL.account?.current) return;
      const f = F(), h = new Date().getHours();
      if (h >= 22 || h < 4) f.night = true; if (h >= 4 && h < 7) f.early = true;
      f.counts[type] = (f.counts[type] || 0) + n;
      const xp = { answer: 4, correct: 6, card: 2, focus: 1, exam: 25, teach: 20, tutor: 3, task: 10, duel: 20, duelwin: 30, group: 15 }[type] || 0;
      if (xp) fun.addXP(xp * n, opts.silent);
      for (const q of todaysQuests()) {
        if (q.id === type && !f.claimed[q.id] && f.counts[type] >= q.goal) {
          f.claimed[q.id] = true; fun.addXP(q.xp, true);
          NL.toast(`Quest complete: ${q.text} · +${q.xp} XP`, "success", 4200); fun.confetti(70);
        }
      }
      fun.checkBadges();
      NL.store.save(); fun.paint();
    },
    addXP(n, silent) {
      const f = F(), before = levelOf(f.xp).level;
      f.xp += n;
      const after = levelOf(f.xp);
      if (!silent && n >= 5) fun.float(`+${n} XP`);
      if (after.level > before) setTimeout(() => fun.levelUp(after), 250);
    },
    checkBadges() {
      const f = F(), s = NL.store.state;
      for (const b of BADGES) {
        if (f.badges[b.id]) continue;
        let ok = false; try { ok = b.test(s); } catch (e) { /* ignore */ }
        if (ok) {
          f.badges[b.id] = NL.date.today();
          if (!quiet) { NL.toast(`Badge unlocked: ${b.name} — ${b.desc}`, "success", 5000); fun.confetti(90); }
        }
      }
    },
    /** silently award badges already earned (e.g. imported progress) */
    sync() { quiet = true; fun.checkBadges(); quiet = false; },
    levelUp(l) {
      fun.confetti(160);
      // a celebration that never blocks what the student is doing (e.g. mid-challenge)
      document.querySelector(".lvl-banner")?.remove();
      const el = document.createElement("div"); el.className = "lvl-banner"; el.setAttribute("role", "status");
      el.innerHTML = `<div class="lvl-medal"><b>${l.level}</b></div><div><small>Level up!</small><b>Level ${l.level} · ${l.title}</b><span>Keep going — every answer counts.</span></div>`;
      el.onclick = () => el.remove();
      document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("show"));
      setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 400); }, 4500);
    },
    /** XP pill in the top bar */
    paint() {
      const el = document.getElementById("xp-pill"); if (!el || !NL.account?.current) return;
      const l = levelOf(F().xp);
      el.innerHTML = `<span class="lvl">${l.level}</span><span class="xpbar"><i style="width:${Math.round((l.into / l.need) * 100)}%"></i></span><b>${F().xp} XP</b>`;
      el.title = `Level ${l.level} · ${l.title} — ${l.need - l.into} XP to level ${l.level + 1}`;
    },
    float(text) {
      const pill = document.getElementById("xp-pill"); if (!pill) return;
      const r = pill.getBoundingClientRect(), el = document.createElement("div");
      el.className = "xp-float"; el.textContent = text; el.style.left = r.left + r.width / 2 + "px"; el.style.top = r.bottom + 4 + "px";
      document.body.appendChild(el); setTimeout(() => el.remove(), 1300);
    },
    confetti(count = 120) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const cv = document.createElement("canvas"); cv.className = "confetti"; document.body.appendChild(cv);
      const W = (cv.width = innerWidth), H = (cv.height = innerHeight), ctx = cv.getContext("2d");
      const cs = getComputedStyle(document.documentElement), cols = [cs.getPropertyValue("--violet").trim() || "#8b7bff", cs.getPropertyValue("--cyan").trim() || "#22d3ee", "#fbbf24", "#f472b6", "#34d399"];
      const ps = Array.from({ length: count }, () => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 13 - 4, r: Math.random() * 6 + 4, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3 }));
      let t = 0;
      (function frame() {
        ctx.clearRect(0, 0, W, H); t++;
        ps.forEach((p) => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 110); ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); });
        if (t < 110) requestAnimationFrame(frame); else cv.remove();
      })();
    },
  };
  NL.fun = fun;
})();
