/* NeuroLearn — UI kit: icons, i18n, document storage (IndexedDB), toasts, modals, charts. */
(function () {
  const NL = (window.NL = window.NL || {});
  NL.views = NL.views || {};

  // ---------- escaping
  NL.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /** minimal, safe markdown: code blocks, inline code, bold, italics, headings, lists, paragraphs */
  NL.md = function (src) {
    const blocks = [];
    let s = NL.esc(src).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, l, code) => { blocks.push(`<pre><code>${code.replace(/\n$/, "")}</code></pre>`); return `\u0000${blocks.length - 1}\u0000`; });
    s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    const out = []; let list = null;
    s.split("\n").forEach((line) => {
      const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
      if (li) { const tag = /^\s*\d/.test(line) ? "ol" : "ul"; if (!list || list.tag !== tag) { if (list) out.push(`</${list.tag}>`); list = { tag }; out.push(`<${tag}>`); } out.push(`<li>${li[1]}</li>`); return; }
      if (list) { out.push(`</${list.tag}>`); list = null; }
      const h = line.match(/^(#{1,4})\s+(.*)/);
      const bq = line.match(/^&gt;\s?(.*)/);
      if (h) out.push(`<h4>${h[2]}</h4>`);
      else if (bq) out.push(`<blockquote>${bq[1]}</blockquote>`);
      else if (line.trim() === "") out.push("");
      else out.push(`<p>${line}</p>`);
    });
    if (list) out.push(`</${list.tag}>`);
    return out.join("\n").replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
  };

  // ---------- icons (24px stroke set)
  const I = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>',
    orbit: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-30 12 12)"/><circle cx="19.5" cy="6.5" r="1.3"/>',
    radar: '<polygon points="12,2.5 21,9.2 17.6,19.8 6.4,19.8 3,9.2"/><polygon points="12,8 15.6,10.6 14.2,15 9.8,15 8.4,10.6"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    exam: '<rect x="5" y="3.5" width="14" height="18" rx="2"/><path d="M9 3.5h6v3H9z"/><path d="m9 13.5 2 2 4-4"/>',
    cards: '<rect x="3" y="7" width="14" height="14" rx="2"/><path d="M7 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/>',
    focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
    reverse: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13"/>',
    mistake: '<path d="M12 3 2 20.5h20z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 0 19M12 2.5a14.5 14.5 0 0 0 0 19"/>',
    sparkles: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    file: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    pause: '<path d="M8 4.5v15M16 4.5v15"/>',
    reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 3.5V8H8"/>',
    check: '<path d="m4.5 12.5 5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    flame: '<path d="M12 2.5s5.5 4.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2.5 1.5-4 1.5-4s.5 2.5 2.5 2.5c0-4 1.5-8.5 1.5-8.5z"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
    target: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>',
    zap: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    expand: '<path d="M15 3.5h5.5V9M9 20.5H3.5V15M20.5 3.5 14 10M3.5 20.5 10 14"/>',
    send: '<path d="M21.5 2.5 11 13M21.5 2.5 15 21.5l-4-8.5-8.5-4z"/>',
    bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.4 1 2.4h6c0-1 .3-1.8 1-2.4a6.5 6.5 0 0 0-4-11.6z"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20.5a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    headphones: '<path d="M3.5 18v-6a8.5 8.5 0 0 1 17 0v6"/><rect x="3" y="14" width="4.5" height="7" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="7" rx="1.5"/>',
    mindmap: '<circle cx="12" cy="12" r="2.5"/><circle cx="4.5" cy="5.5" r="2"/><circle cx="19.5" cy="5.5" r="2"/><circle cx="4.5" cy="18.5" r="2"/><circle cx="19.5" cy="18.5" r="2"/><path d="m6 7 4 3.5M18 7l-4 3.5M6 17l4-3.5M18 17l-4-3.5"/>',
    layers: '<path d="m12 2.5 9.5 5-9.5 5-9.5-5z"/><path d="m2.5 12 9.5 5 9.5-5M2.5 16.5l9.5 5 9.5-5"/>',
    wifiOff: '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.1-1.6M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5"/><path d="M12 20h.01"/>',
    lock: '<rect x="4" y="10.5" width="16" height="11" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    stairs: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  };
  NL.icon = (name, size = 18, cls = "") => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ""}</svg>`;

  // ---------- i18n (keys are the English strings; missing → English)
  const FR = {
    "Dashboard": "Tableau de bord", "AI Tutor": "Tuteur IA", "Smart Library": "Bibliothèque", "Knowledge Universe": "Univers du savoir",
    "Learning Twin": "Jumeau numérique", "Smart Planner": "Planificateur", "Exam Simulator": "Simulateur d'examen", "Memory Engine": "Moteur de mémoire",
    "Focus Room": "Salle de concentration", "Reverse Learning": "Apprentissage inversé", "Mistake Notebook": "Carnet d'erreurs", "Settings": "Paramètres",
    "Learning Center": "Centre d'apprentissage", "Organization Center": "Centre d'organisation", "Assessment Center": "Centre d'évaluation", "Collaboration Center": "Centre de collaboration",
    "Study groups": "Groupes d'étude", "Challenges": "Défis", "Coming in phase 2": "Prévu en phase 2", "Search everything…": "Tout rechercher…",
    "Good morning": "Bonjour", "Good afternoon": "Bon après-midi", "Good evening": "Bonsoir",
    "Day streak": "Jours d'affilée", "Cards due": "Cartes à revoir", "Overall mastery": "Maîtrise globale", "Focus this week": "Concentration (7 j)",
    "Today's plan": "Plan du jour", "Next best actions": "Prochaines actions", "Your Learning Twin": "Votre jumeau d'apprentissage", "Study activity": "Activité d'étude",
    "Open planner": "Ouvrir le planificateur", "Start review": "Commencer la révision", "Start": "Démarrer", "Pause": "Pause", "Reset": "Réinitialiser",
    "Ask anything…": "Posez votre question…", "Send": "Envoyer", "Learn": "Apprendre", "Revision": "Révision", "Practice": "Pratique", "Exam": "Examen", "Oral": "Oral", "Discovery": "Découverte",
    "Upload files": "Importer des fichiers", "Generate": "Générer", "Summary": "Résumé", "Flashcards": "Cartes mémoire", "Quiz": "Quiz", "Mind map": "Carte mentale",
    "Mastered": "Maîtrisé", "Learning": "En cours", "Needs revision": "À réviser", "Again": "Encore", "Hard": "Difficile", "Good": "Bien", "Easy": "Facile",
    "Show answer": "Afficher la réponse", "Start exam": "Commencer l'examen", "Submit": "Valider", "Next": "Suivant", "Previous": "Précédent",
    "Language": "Langue", "Theme": "Thème", "Dark": "Sombre", "Light": "Clair", "Save": "Enregistrer", "Cancel": "Annuler", "Delete": "Supprimer",
    "Explain": "Expliquer", "Teach it back": "Expliquez-le", "Ask the tutor": "Demander au tuteur", "Strengths": "Points forts", "Gaps": "Lacunes",
    "Generate plan": "Générer le plan", "Reschedule unfinished": "Replanifier les tâches non faites", "Upcoming exams": "Examens à venir", "Add exam": "Ajouter un examen",
    "Procrastination Assistant": "Assistant anti-procrastination", "Break it down": "Découper", "Evaluate my explanation": "Évaluer mon explication",
    "Retry": "Réessayer", "Resolved": "Résolu", "Privacy & data": "Confidentialité et données", "Export data": "Exporter les données", "Delete all data": "Supprimer toutes les données",
    "Offline mode": "Mode hors ligne", "Not started": "Pas commencé", "Get started": "Pour commencer", "My account": "Mon compte", "AI connected": "IA connectée",
  };
  const AR = {
    "Dashboard": "لوحة التحكم", "AI Tutor": "الأستاذ الذكي", "Smart Library": "المكتبة الذكية", "Knowledge Universe": "عالم المعرفة",
    "Learning Twin": "التوأم الرقمي", "Smart Planner": "المنظم الذكي", "Exam Simulator": "محاكي الامتحانات", "Memory Engine": "محرك الذاكرة",
    "Focus Room": "غرفة التركيز", "Reverse Learning": "التعلم العكسي", "Mistake Notebook": "دفتر الأخطاء", "Settings": "الإعدادات",
    "Learning Center": "مركز التعلم", "Organization Center": "مركز التنظيم", "Assessment Center": "مركز التقييم", "Collaboration Center": "مركز التعاون",
    "Study groups": "مجموعات الدراسة", "Challenges": "التحديات", "Coming in phase 2": "في المرحلة الثانية", "Search everything…": "ابحث في كل شيء…",
    "Good morning": "صباح الخير", "Good afternoon": "مساء الخير", "Good evening": "مساء الخير",
    "Day streak": "أيام متتالية", "Cards due": "بطاقات للمراجعة", "Overall mastery": "الإتقان العام", "Focus this week": "التركيز هذا الأسبوع",
    "Today's plan": "خطة اليوم", "Next best actions": "الخطوات المقترحة", "Your Learning Twin": "توأمك التعليمي", "Study activity": "نشاط الدراسة",
    "Open planner": "افتح المنظم", "Start review": "ابدأ المراجعة", "Start": "ابدأ", "Pause": "إيقاف مؤقت", "Reset": "إعادة",
    "Ask anything…": "اسأل أي سؤال…", "Send": "إرسال", "Learn": "تعلم", "Revision": "مراجعة", "Practice": "تطبيق", "Exam": "امتحان", "Oral": "شفهي", "Discovery": "اكتشاف",
    "Upload files": "رفع الملفات", "Generate": "إنشاء", "Summary": "ملخص", "Flashcards": "بطاقات الحفظ", "Quiz": "أسئلة", "Mind map": "خريطة ذهنية",
    "Mastered": "مُتقن", "Learning": "قيد التعلم", "Needs revision": "يحتاج مراجعة", "Again": "مجددًا", "Hard": "صعب", "Good": "جيد", "Easy": "سهل",
    "Show answer": "أظهر الإجابة", "Start exam": "ابدأ الامتحان", "Submit": "تسليم", "Next": "التالي", "Previous": "السابق",
    "Language": "اللغة", "Theme": "المظهر", "Dark": "داكن", "Light": "فاتح", "Save": "حفظ", "Cancel": "إلغاء", "Delete": "حذف",
    "Explain": "اشرح", "Teach it back": "اشرحه بنفسك", "Ask the tutor": "اسأل الأستاذ", "Strengths": "نقاط القوة", "Gaps": "الفجوات",
    "Generate plan": "أنشئ الخطة", "Reschedule unfinished": "أعد جدولة غير المكتمل", "Upcoming exams": "الامتحانات القادمة", "Add exam": "أضف امتحانًا",
    "Procrastination Assistant": "مساعد التغلب على التسويف", "Break it down": "قسّم المهمة", "Evaluate my explanation": "قيّم شرحي",
    "Retry": "أعد المحاولة", "Resolved": "تم الحل", "Privacy & data": "الخصوصية والبيانات", "Export data": "تصدير البيانات", "Delete all data": "حذف كل البيانات",
    "Offline mode": "وضع دون إنترنت", "Not started": "لم يبدأ بعد", "Get started": "ابدأ من هنا", "My account": "حسابي", "AI connected": "الذكاء الاصطناعي متصل",
  };
  const DICTS = { fr: FR, ar: AR };
  NL.t = (s) => { const l = NL.store?.state.profile.lang || document.documentElement.lang; return (DICTS[l] && DICTS[l][s]) || (NL.i18n ? NL.i18n.tr(s, l) : s); };
  NL.languages = [{ id: "en", label: "English" }, { id: "fr", label: "Français" }, { id: "ar", label: "العربية" }];

  // ---------- documents: IndexedDB (files can be large)
  const DB_NAME = "neurolearn-docs";
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("docs", { keyPath: "id" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function tx(mode, fn) {
    const db = await idb();
    return new Promise((res, rej) => {
      const t = db.transaction("docs", mode); const st = t.objectStore("docs");
      const out = fn(st);
      t.oncomplete = () => res(out && "result" in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  }
  let docCache = null;
  /** Library documents, scoped to the signed-in account (doc.owner). */
  NL.docs = {
    owner: null,
    /** optional sync hooks set by the cloud backend: { put(doc), remove(id) } */
    sync: null,
    async raw() { return (await tx("readonly", (s) => s.getAll())) || []; },
    async all() {
      if (!docCache) docCache = (await NL.docs.raw()).filter((d) => d.owner === NL.docs.owner);
      return docCache;
    },
    async put(doc, { silent = false } = {}) {
      doc.owner = NL.docs.owner; doc.updated = Date.now();
      await tx("readwrite", (s) => s.put(doc)); docCache = null;
      if (!silent && NL.docs.sync) NL.docs.sync.put(doc);
    },
    async remove(id, { silent = false } = {}) {
      await tx("readwrite", (s) => s.delete(id)); docCache = null;
      if (!silent && NL.docs.sync) NL.docs.sync.remove(id);
    },
    /** remove this account's documents only */
    async clear() { for (const d of await NL.docs.all()) await NL.docs.remove(d.id); docCache = null; },
    /** give documents saved before accounts existed to an account */
    async claimLegacy(owner) {
      const legacy = (await NL.docs.raw()).filter((d) => !d.owner);
      for (const d of legacy) { d.owner = owner; await tx("readwrite", (s) => s.put(d)); }
      docCache = null; return legacy.length;
    },
    async hasLegacy() { try { return (await NL.docs.raw()).some((d) => !d.owner); } catch (e) { return false; } },
    reset() { docCache = null; },
  };

  // ---------- toasts
  NL.toast = function (msg, kind = "info", ms = 3200) {
    const root = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = "toast toast-" + kind;
    el.innerHTML = NL.icon(kind === "success" ? "check" : kind === "danger" ? "mistake" : "sparkles", 16) + `<span>${NL.esc(msg)}</span>`;
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 300); }, ms);
  };

  // ---------- modal
  NL.modal = function ({ title, body, actions = [], wide = false, onMount }) {
    const root = document.getElementById("modal-root");
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${title || ""}</h3><button class="icon-btn" data-close aria-label="Close">${NL.icon("x")}</button></div>
      <div class="modal-body">${body || ""}</div>
      ${actions.length ? `<div class="modal-foot">${actions.map((a, i) => `<button class="btn ${a.kind || "ghost"}" data-act="${i}">${a.label}</button>`).join("")}</div>` : ""}
    </div>`;
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 200); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap || e.target.closest("[data-close]")) close();
      const b = e.target.closest("[data-act]");
      if (b) { const a = actions[+b.dataset.act]; if (!a.onClick || a.onClick(wrap) !== false) close(); }
    });
    document.addEventListener("keydown", onKey);
    root.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    onMount && onMount(wrap, close);
    return close;
  };
  NL.confirm = (title, text, label = "Delete") => new Promise((res) => {
    let done = false;
    NL.modal({ title, body: `<p class="muted">${text}</p>`, actions: [
      { label: NL.t("Cancel"), onClick: () => { done = true; res(false); } },
      { label, kind: "danger", onClick: () => { done = true; res(true); } },
    ] });
    // resolve false if dismissed
    const iv = setInterval(() => { if (!document.querySelector(".modal-wrap")) { clearInterval(iv); if (!done) res(false); } }, 300);
  });

  // ---------- charts (SVG)
  NL.chart = {
    ring(pct, size = 120, stroke = 10, color = "url(#gradA)", label = "") {
      const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, pct)));
      return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--track)" stroke-width="${stroke}" fill="none"/>
        <circle class="ring-val" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none" stroke-linecap="round"
          stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
        ${label ? `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" class="ring-label">${label}</text>` : ""}
      </svg>`;
    },
    radar(items, size = 300) {
      const n = items.length, cx = size / 2, cy = size / 2, R = size / 2 - 46;
      const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
      let g = "";
      [0.25, 0.5, 0.75, 1].forEach((lv) => { g += `<polygon class="radar-grid" points="${items.map((_, i) => pt(i, lv).join(",")).join(" ")}"/>`; });
      items.forEach((_, i) => { const [x, y] = pt(i, 1); g += `<line class="radar-axis" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; });
      const poly = items.map((it, i) => pt(i, it.value).join(",")).join(" ");
      g += `<polygon class="radar-area" points="${poly}"/>`;
      items.forEach((it, i) => {
        const [x, y] = pt(i, it.value); g += `<circle cx="${x}" cy="${y}" r="4.5" fill="${it.color}" stroke="var(--bg)" stroke-width="2"/>`;
        const [lx, ly] = pt(i, 1.2);
        const anchor = Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end";
        g += `<text x="${lx}" y="${ly}" text-anchor="${anchor}" dominant-baseline="central" class="radar-label">${NL.esc(it.label)}<tspan class="radar-val" dx="5">${Math.round(it.value * 100)}%</tspan></text>`;
      });
      return `<svg class="radar" viewBox="-70 -6 ${size + 140} ${size + 12}" width="100%">${g}</svg>`;
    },
    spark(values, w = 260, h = 64) {
      if (values.length < 2) return "";
      const min = Math.min(...values) - 0.02, max = Math.max(...values) + 0.02;
      const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - min) / (max - min)) * (h - 8) - 4]);
      const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="none">
        <path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#gradFade)"/><path d="${d}" fill="none" stroke="url(#gradA)" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    },
    bars(values, labels, h = 120) {
      const max = Math.max(1, ...values);
      return `<div class="bars" style="height:${h}px">${values.map((v, i) => `<div class="bar-col" title="${v}"><div class="bar" style="height:${Math.max(3, (v / max) * 100)}%"></div><span>${labels[i]}</span></div>`).join("")}</div>`;
    },
  };

  NL.pct = (v) => Math.round(v * 100) + "%";
  NL.statusLabel = (st) => ({ mastered: NL.t("Mastered"), learning: NL.t("Learning"), revise: NL.t("Needs revision"), new: NL.t("Not started") }[st]);
  NL.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
})();
